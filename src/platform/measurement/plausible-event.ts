export type EventName = 'CTA Click' | 'Lead Accepted';
export interface Site {
  origin: string | undefined;
  domain: string;
  locale: string;
  page: string;
  cta: string;
}

// https://plausible.io/docs/events-api. Only project configured identifiers.
export async function postEvent(
  { origin, domain, locale, page, cta }: Site,
  name: EventName,
  signal: AbortSignal,
) {
  if (!origin || (name !== 'CTA Click' && name !== 'Lead Accepted')) return;
  await fetch(`${origin}/api/event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      domain,
      url: `https://${domain}/${encodeURIComponent(page)}`,
      props: name === 'CTA Click' ? { page, locale, cta } : { page, locale },
    }),
    mode: 'same-origin',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    keepalive: true,
    signal,
  });
}
