import { isRecord, type Outcome, postForm, type Submit } from './transport.ts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function classify(status: number, reply: unknown, sent: Record<string, string>): Outcome {
  if (!isRecord(reply)) return { status: 'uncertain' };
  const { reference, replayed, fields } = reply;
  if (
    status === 200 &&
    reply.status === 'accepted' &&
    Object.keys(reply).length === 3 &&
    typeof reference === 'string' &&
    uuid.test(reference) &&
    typeof replayed === 'boolean'
  ) {
    return { status: 'accepted', reference, replayed };
  }
  if (reply.status === 'rejected' && Array.isArray(fields) && Object.keys(reply).length === 2) {
    if (!fields.length && [409, 413, 422].includes(status)) {
      return { status: 'rejected', reason: 'generic' };
    }
    if (
      status === 422 &&
      fields.length &&
      fields.every(
        (field: unknown): field is string => typeof field === 'string' && Object.hasOwn(sent, field),
      )
    ) {
      return { status: 'rejected', reason: 'fields', fields };
    }
  }
  return { status: 'uncertain' };
}

// Instantiate once per form. Keep only the current unresolved intent, in this document.
export function firstParty(): Submit | undefined {
  if (!crypto.randomUUID) return;
  let intent: { action: string; payload: string; key: string } | undefined;
  return async (action, fields, signal, extraFields) => {
    // Campaign consent can change between retries of the same enquiry.
    const body = new URLSearchParams(fields);
    body.sort();
    const payload = body.toString();
    if (action !== intent?.action || payload !== intent.payload) {
      intent = { action, payload, key: crypto.randomUUID() };
    }
    const { key } = intent;
    const result = await postForm(action, { ...extraFields, ...fields }, signal, classify, {
      mode: 'same-origin',
      headers: { 'Idempotency-Key': key },
    });
    if (intent?.key === key && result.status !== 'uncertain') intent = undefined;
    return result;
  };
}
