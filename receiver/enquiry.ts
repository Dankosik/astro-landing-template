// Product policy. Keep the form's named controls and the permitted campaign values in sync.
const campaign = {
  utm_source: ['newsletter'],
  utm_medium: ['email'],
  utm_campaign: ['spring', 'summer'],
};

export type Enquiry = { email: string; message: string } & Partial<Record<keyof typeof campaign, string>>;
export type Field = 'email' | 'message';
export type Acceptance = { status: 'accepted'; reference: string; replayed: boolean };
export type Outcome = Acceptance | { status: 'rejected'; fields: Field[] } | { status: 'uncertain' };

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value)
  );
}

// HTML's single email address syntax.
const emailAddress =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

function validControls(data: URLSearchParams) {
  const names = new Set(['email', 'message', 'lang', ...Object.keys(campaign)]);
  for (const [name, value] of data) {
    if (!names.delete(name) || value.includes('\0') || value.includes('\ufffd')) return false;
  }
  const lang = data.get('lang');
  return lang === null || lang === 'en' || lang === 'de';
}

export function validate(data: URLSearchParams): { fields: Field[] } | { payload: Enquiry } {
  if (!validControls(data)) return { fields: [] };
  const email = data.get('email') ?? '';
  const message = (data.get('message') ?? '').replaceAll('\r\n', '\n');
  const fields: Field[] = [];
  if (email.length > 254 || !emailAddress.test(email)) fields.push('email');
  if (!message.trim() || message.length > 2000) fields.push('message');
  if (fields.length) return { fields };

  const attribution: Record<string, string> = {};
  for (const [name, values] of Object.entries(campaign)) {
    const value = data.get(name);
    if (value === null) continue;
    if (!values.includes(value)) return { fields: [] };
    attribution[name] = value;
  }
  return { payload: { email, message, ...attribution } };
}

export function sameEnquiry(saved: Enquiry, incoming: Enquiry) {
  return saved.email === incoming.email && saved.message === incoming.message;
}

const copy = {
  en: {
    accepted: ['Enquiry saved', 'Keep this reference for your records.'],
    rejected: [
      'Check your enquiry',
      'Go back, check your email address and enter a message of up to 2,000 characters.',
    ],
    uncertain: [
      'Save unconfirmed',
      'Go back and contact us before sending again. We may already have your enquiry.',
    ],
  },
  de: {
    accepted: ['Anfrage gespeichert', 'Bitte bewahren Sie diese Referenznummer auf.'],
    rejected: [
      'Anfrage prüfen',
      'Gehen Sie zurück, prüfen Sie Ihre E-Mail-Adresse und geben Sie eine Nachricht mit bis zu 2.000 Zeichen ein.',
    ],
    uncertain: [
      'Speicherung unklar',
      'Gehen Sie zurück und fragen Sie vor dem erneuten Senden bei uns nach. Ihre Anfrage könnte bereits vorliegen.',
    ],
  },
} as const;

export function confirmation(lang: keyof typeof copy, outcome: Outcome) {
  const [title, detail] = copy[lang][outcome.status];
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title></head><body><main><h1>${title}</h1><p>${detail}</p>
    ${outcome.status === 'accepted' ? `<p>${outcome.reference}</p>` : ''}
    </main></body></html>`;
}
