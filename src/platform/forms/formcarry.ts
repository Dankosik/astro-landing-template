import { isRecord, type Outcome, postForm, type Submit } from './transport.ts';

function classify(status: number, reply: unknown, sent: Record<string, string>): Outcome {
  if (!isRecord(reply) || reply.code !== status || typeof reply.message !== 'string') {
    return { status: 'uncertain' };
  }
  if (status === 200 && reply.status === 'success' && !('errors' in reply)) {
    return { status: 'accepted' };
  }

  // A rate limit refuses the submission without identifying any invalid fields.
  if (status === 429 && (reply.status === undefined || reply.status === 'error')) {
    return { status: 'rejected', reason: 'rate-limited' };
  }
  if (status !== 422 || reply.status !== 'error' || !isRecord(reply.errors)) {
    return { status: 'uncertain' };
  }

  const fields: string[] = [];
  for (const [field, error] of Object.entries(reply.errors)) {
    if (!Object.hasOwn(sent, field) || !isRecord(error) || typeof error.message !== 'string') {
      return { status: 'uncertain' };
    }
    fields.push(field);
  }
  return fields.length ? { status: 'rejected', reason: 'fields', fields } : { status: 'uncertain' };
}

export const submitForm: Submit = (action, fields, signal, attribution) =>
  postForm(action, { ...attribution, ...fields }, signal, classify);
