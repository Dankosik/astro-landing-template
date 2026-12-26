import { currentConsent, observeConsent } from '../consent/decisions.ts';
import type { EventName, Site } from './plausible-event.ts';

export function measure(site: Site) {
  let activation: AbortController | undefined;
  let send: typeof import('./plausible-event.ts').postEvent | undefined;

  if (site.origin === location.origin) {
    observeConsent(({ analytics }) => {
      if (!analytics) {
        activation?.abort();
        activation = undefined;
        send = undefined;
      } else if (!activation) {
        activation = new AbortController();
        const { signal } = activation;
        void import('./plausible-event.ts')
          .then(adapter => {
            if (!signal.aborted && currentConsent().analytics) send = adapter.postEvent;
          })
          .catch(() => {
            // Blocking the optional module leaves the form and links intact.
          });
      }
    });
  }

  return (event: EventName) => {
    if (!send || !activation || !currentConsent().analytics) return;
    void send(site, event, activation.signal).catch(() => {
      // Best effort only. Never retry a submission because reporting failed.
    });
  };
}
