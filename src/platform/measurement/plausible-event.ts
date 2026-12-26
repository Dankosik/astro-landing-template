export interface EventContext {
  origin: string | undefined;
  domain: string;
  locale: string;
  page: string;
  cta: string;
}

const eventProps = {
  'CTA Click': ({ page, locale, cta }: EventContext) => ({ page, locale, cta }),
  'Lead Accepted': ({ page, locale }: EventContext) => ({ page, locale }),
};

export type EventName = keyof typeof eventProps;

// https://plausible.io/docs/events-api. Only project configured identifiers.
export async function postEvent(context: EventContext, name: EventName, signal: AbortSignal) {
  const { origin, domain, page } = context;
  if (!origin || typeof name !== 'string' || !Object.hasOwn(eventProps, name)) return;
  await fetch(`${origin}/api/event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      domain,
      url: `https://${domain}/${encodeURIComponent(page)}`,
      props: eventProps[name](context),
    }),
    mode: 'same-origin',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    keepalive: true,
    signal,
  });
}
