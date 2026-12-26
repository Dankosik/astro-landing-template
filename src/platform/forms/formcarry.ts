type Outcome = { status: 'accepted' } | { status: 'rejected'; fields: string[] } | { status: 'uncertain' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function classify(status: number, reply: unknown, sent: Record<string, string>): Outcome {
  if (isRecord(reply) && reply.code === status && typeof reply.message === 'string') {
    if (status === 200 && reply.status === 'success' && !('errors' in reply)) {
      return { status: 'accepted' };
    }

    // A rate limit refuses the submission without identifying any invalid fields.
    if (status === 429 && (reply.status === undefined || reply.status === 'error')) {
      return { status: 'rejected', fields: [] };
    }

    if (status === 422 && reply.status === 'error' && isRecord(reply.errors)) {
      const fields: string[] = [];
      for (const [field, error] of Object.entries(reply.errors)) {
        if (!Object.hasOwn(sent, field) || !isRecord(error) || typeof error.message !== 'string') {
          return { status: 'uncertain' };
        }
        fields.push(field);
      }
      if (fields.length) return { status: 'rejected', fields };
    }
  }
  return { status: 'uncertain' };
}

export async function submitForm(
  action: string,
  fields: Record<string, string>,
  signal: AbortSignal,
): Promise<Outcome> {
  try {
    const response = await fetch(action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams(fields),
      credentials: 'omit',
      redirect: 'error',
      signal,
    });
    const type = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (type !== 'application/json') return { status: 'uncertain' };
    return classify(response.status, await response.json(), fields);
  } catch {
    // Losing the reply or aborting the wait cannot rule out an accepted write.
    return { status: 'uncertain' };
  }
}
