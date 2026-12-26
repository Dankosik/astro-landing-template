import { readFromTab, saveInTab } from './session.ts';

type Choice = Readonly<{ analytics: boolean; marketing: boolean }>;
const denied: Choice = { analytics: false, marketing: false };
const changes = new EventTarget();
let active = false;

export function currentConsent(): Choice {
  if (!active) return denied;
  const choice = readFromTab('consent');
  if (
    choice &&
    typeof choice === 'object' &&
    Object.keys(choice).length === 2 &&
    'analytics' in choice &&
    typeof choice.analytics === 'boolean' &&
    'marketing' in choice &&
    typeof choice.marketing === 'boolean'
  ) {
    return { analytics: choice.analytics, marketing: choice.marketing };
  }
  return denied;
}

// Keep dependent scripts inert until the visitor has working withdrawal controls.
export function observeConsent(update: (choice: Choice) => void) {
  changes.addEventListener('change', () => update(currentConsent()));
  if (active) update(currentConsent());
}

export function startConsent() {
  const notify = () => changes.dispatchEvent(new Event('change'));
  window.addEventListener('pageshow', event => {
    if (event.persisted) notify();
  });
  active = true;
  notify();

  return (choice: Choice) => {
    active = saveInTab('consent', choice);
    notify();
    return active;
  };
}
