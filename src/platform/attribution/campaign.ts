import { currentConsent, observeConsent } from '../consent/decisions.ts';
import { readFromTab, removeFromTab, saveInTab } from '../consent/session.ts';

type Policy = Record<string, readonly string[]>;
type Fields = Record<string, string>;
interface Options {
  origin: string | undefined;
  recipient: string;
  mode: 'page' | 'tab';
  lifetimeMs: number;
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

function approvedFields(value: unknown, policy: Policy): value is Fields {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries: [string, unknown][] = Object.entries(value);
  return (
    entries.length === Object.keys(policy).length &&
    entries.every(
      ([key, item]) => typeof item === 'string' && Object.hasOwn(policy, key) && policy[key]?.includes(item),
    )
  );
}

export function attribution({ origin, recipient, mode, lifetimeMs, fields }: Options) {
  if (origin !== location.origin) return () => ({});

  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  // Reload and history can restore a URL long after its consent or first touch expired.
  let canCapture = navigation?.type === 'navigate';
  let local: { fields: Fields; expires: number } | undefined;
  let timer: number | undefined;

  function clear() {
    window.clearTimeout(timer);
    local = undefined;
    if (mode === 'tab') removeFromTab('campaign');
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
      approvedFields(touch.fields, fields)
    ) {
      const remaining = touch.expires - Date.now();
      if (remaining > 0 && remaining <= lifetimeMs) {
        window.clearTimeout(timer);
        timer = window.setTimeout(clear, remaining);
        return { ...touch.fields };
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
    const touch = { fields: approved, expires: Date.now() + lifetimeMs };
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
