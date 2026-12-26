// Product policy. Keep the form's named controls and the permitted campaign values in sync.
const campaign = {
  utm_source: ['newsletter'],
  utm_medium: ['email'],
  utm_campaign: ['spring', 'summer'],
};

// HTML's single email address syntax.
const emailAddress =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

function validControls(data) {
  const names = new Set(['email', 'message', 'lang', ...Object.keys(campaign)]);
  for (const [name, value] of data) {
    if (!names.delete(name) || value.includes('\0') || value.includes('\ufffd')) return false;
  }
  return !data.has('lang') || ['en', 'de'].includes(data.get('lang'));
}

export function validate(data) {
  if (!validControls(data)) return { fields: [] };
  const email = data.get('email') ?? '';
  const message = (data.get('message') ?? '').replaceAll('\r\n', '\n');
  const fields = [];
  if (email.length > 254 || !emailAddress.test(email)) fields.push('email');
  if (!message.trim() || message.length > 2000) fields.push('message');
  if (fields.length) return { fields };

  const payload = { email, message };
  for (const [name, values] of Object.entries(campaign)) {
    if (!data.has(name)) continue;
    const value = data.get(name);
    if (!values.includes(value)) return { fields: [] };
    payload[name] = value;
  }
  return { payload };
}

export function sameEnquiry(saved, incoming) {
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
};

export function confirmation(lang, outcome) {
  const [title, detail] = copy[lang][outcome.status];
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title></head><body><main><h1>${title}</h1><p>${detail}</p>
    ${outcome.reference ? `<p>${outcome.reference}</p>` : ''}
    </main></body></html>`;
}
