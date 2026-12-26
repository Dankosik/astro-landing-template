import { attribution } from '../platform/attribution/campaign';
import { measure } from '../platform/measurement/plausible';

const configuredOrigin: unknown = import.meta.env.PUBLIC_ORIGIN;
const origin = typeof configuredOrigin === 'string' ? configuredOrigin : undefined;
const mode: unknown = import.meta.env.PUBLIC_ATTRIBUTION;
const recipient: unknown = import.meta.env.PUBLIC_ACTION;

export const extraFields =
  (mode === 'page' || mode === 'tab') && typeof recipient === 'string'
    ? attribution({
        origin,
        recipient,
        mode,
        // The long-lived example stays in memory and ends on navigation.
        lifetimeMs: mode === 'page' ? 30 * 86_400_000 : 30 * 60_000,
        fields: { utm_source: ['newsletter'], utm_medium: ['email'], utm_campaign: ['spring', 'summer'] },
      })
    : undefined;

function analytics() {
  const cta = document.querySelector('[data-cta="enquiry"]');
  const track = measure({
    origin,
    domain: 'consultancy.example',
    locale: document.documentElement.lang === 'de-DE' ? 'de' : 'en',
    page: cta ? 'home' : 'contact',
    cta: 'enquiry',
  });
  cta?.addEventListener('click', () => track('CTA Click'));
  return () => track('Lead Accepted');
}
export const onAccepted = import.meta.env.PUBLIC_MEASURE ? analytics() : undefined;
