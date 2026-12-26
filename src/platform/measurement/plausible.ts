import { currentConsent, observeConsent } from '../consent/decisions.ts';
import type { EventContext, EventName, postEvent } from './plausible-event.ts';

interface Activation {
  controller: AbortController;
  send?: typeof postEvent;
}

export function measure(context: EventContext): (event: EventName) => void {
  if (context.origin !== location.origin) return () => {};

  let active: Activation | undefined;

  observeConsent(({ analytics }) => {
    if (!analytics) {
      active?.controller.abort();
      active = undefined;
    } else if (!active) {
      const current: Activation = { controller: new AbortController() };
      active = current;
      void import('./plausible-event.ts')
        .then(adapter => {
          if (active === current && currentConsent().analytics) current.send = adapter.postEvent;
        })
        .catch(() => {
          // Blocking the optional module leaves the form and links intact.
        });
    }
  });

  return event => {
    if (!active?.send || !currentConsent().analytics) return;
    void active.send(context, event, active.controller.signal).catch(() => {
      // Best effort only. Never retry a submission because reporting failed.
    });
  };
}
