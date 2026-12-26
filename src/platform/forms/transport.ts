export type Outcome =
  | { status: 'accepted'; reference?: string; replayed?: boolean }
  | { status: 'rejected'; reason: 'fields'; fields: string[] }
  | { status: 'rejected'; reason: 'generic' }
  | { status: 'rejected'; reason: 'rate-limited' }
  | { status: 'uncertain' };

export type Submit = (
  action: string,
  fields: Record<string, string>,
  signal: AbortSignal,
  extraFields?: Record<string, string>,
) => Promise<Outcome>;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function postForm(
  action: string,
  fields: Record<string, string>,
  signal: AbortSignal,
  classify: (status: number, reply: unknown, sent: Record<string, string>) => Outcome,
  options?: { mode: RequestMode; headers: Record<string, string> },
): Promise<Outcome> {
  try {
    const response = await fetch(action, {
      method: 'POST',
      headers: { Accept: 'application/json', ...options?.headers },
      ...(options && { mode: options.mode }),
      referrerPolicy: 'no-referrer',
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
