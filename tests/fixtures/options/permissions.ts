import { attribution } from '../platform/attribution/campaign';
import { measure } from '../platform/measurement/plausible';

const origin = import.meta.env.PUBLIC_ORIGIN;
const cta = document.querySelector('[data-cta="enquiry"]');
const mode = import.meta.env.PUBLIC_ATTRIBUTION;

export const extraFields = mode
  ? attribution({
      origin,
      recipient: import.meta.env.PUBLIC_ACTION,
      mode,
      lifetime: 30 * 60_000,
      fields: { utm_source: ['newsletter'], utm_medium: ['email'], utm_campaign: ['spring', 'summer'] },
    })
  : undefined;

const track = import.meta.env.PUBLIC_MEASURE
  ? measure({
      origin,
      domain: 'consultancy.example',
      locale: document.documentElement.lang === 'de-DE' ? 'de' : 'en',
      page: cta ? 'home' : 'contact',
      cta: 'enquiry',
    })
  : undefined;

if (track) cta?.addEventListener('click', () => track('CTA Click'));
export const onAccepted = track && (() => track('Lead Accepted'));
