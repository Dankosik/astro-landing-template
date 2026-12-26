import { currentConsent, observeConsent } from '../consent/decisions.ts';
import { readFromTab, saveInTab } from '../consent/session.ts';

type Policy = Record<string, readonly string[]>;
type Fields = Record<string, string>;
interface Options {
  origin: string | undefined;
  recipient: string;
  mode: 'page' | 'tab';
  lifetime: number;
  fields: Policy;
}

// Require one complete set. Never mix fields from different visits.
export function campaignFields(search: string, policy: Policy): Fields | undefined {
  if (search.length > 2048) return;
  const query = new URLSearchParams(search);
  const result: Fields = {};
  for (const [key, values] of Object.entries(policy)) {
    const [value, duplicate] = query.getAll(key);
    if (value === undefined || duplicate !== undefined || !values.includes(value)) return;
    result[key] = value;
  }
  return result;
}

export function attribution({ origin, recipient, mode, lifetime, fields }: Options) {
  if (origin !== location.origin) return () => ({});

  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  // Reload and history can restore a URL long after its consent or first touch expired.
  let canCapture = navigation?.type === 'navigate';
  let local: { fields: Fields; expires: number } | undefined;
  let timer: number | undefined;

  function clear() {
    window.clearTimeout(timer);
    local = undefined;
    if (mode === 'tab') saveInTab('campaign');
  }

  function read(): Fields | undefined {
    const touch = mode === 'page' ? local : readFromTab('campaign');
    if (touch === undefined) return;
    if (
      touch &&
      typeof touch === 'object' &&
      'expires' in touch &&
      typeof touch.expires === 'number' &&
      'fields' in touch &&
      touch.fields &&
      typeof touch.fields === 'object'
    ) {
      const remaining = touch.expires - Date.now();
      const values = Object.entries(touch.fields);
      if (
        remaining > 0 &&
        remaining <= lifetime &&
        values.length === Object.keys(fields).length &&
        values.every(([key, value]) => Object.hasOwn(fields, key) && fields[key]?.includes(value))
      ) {
        window.clearTimeout(timer);
        timer = window.setTimeout(clear, remaining);
        return Object.fromEntries(values);
      }
    }
    clear();
    return undefined;
  }

  window.addEventListener('pagehide', () => {
    window.clearTimeout(timer);
    local = undefined;
    canCapture = false;
  });
  observeConsent(({ marketing }) => {
    if (!marketing) {
      clear();
      return;
    }
    const capture = canCapture;
    canCapture = false;
    if (read() || !capture) return;
    const approved = campaignFields(location.search, fields);
    if (!approved) return;
    const touch = { fields: approved, expires: Date.now() + lifetime };
    if (mode === 'page') local = touch;
    else saveInTab('campaign', touch);
    read();
  });

  return (action: string): Fields => {
    if (!currentConsent().marketing) {
      clear();
      return {};
    }
    return action === recipient ? (read() ?? {}) : {};
  };
}
