import { submitForm } from './formcarry';

interface Messages {
  fields: Record<string, string>;
  pending: string;
  accepted: string;
  rejected: string;
  rateLimited: string;
  uncertain: string;
}

export function enhanceForm(form: HTMLFormElement, messages: Messages) {
  const status = form.querySelector<HTMLElement>('[role="status"]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!status || !button || !AbortSignal.timeout) return;

  // Only the product's named text fields belong in the request.
  const fields = Object.entries(messages.fields).map(([name, message]) => {
    const input = form.elements.namedItem(name);
    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) {
      throw new Error(`Missing text field: ${name}`);
    }
    const error = document.getElementById(`${input.id}-error`);
    if (!error) throw new Error(`Missing error message for ${name}`);
    const clearError = () => {
      input.removeAttribute('aria-invalid');
      error.textContent = '';
    };
    input.addEventListener('input', () => {
      const correcting = input.hasAttribute('aria-invalid');
      clearError();
      if (status.dataset.state === 'accepted' || (correcting && !form.querySelector('[aria-invalid]'))) {
        delete status.dataset.state;
        status.textContent = '';
      }
    });
    return { name, input, error, message, clearError };
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (status.dataset.state === 'pending') return;

    status.dataset.state = 'pending';
    status.textContent = messages.pending;
    button.setAttribute('aria-disabled', 'true');
    for (const { input, clearError } of fields) {
      clearError();
      input.readOnly = true;
    }

    const values = Object.fromEntries(fields.map(({ name, input }) => [name, input.value]));
    const result = await submitForm(form.action, values, AbortSignal.timeout(10_000));

    button.removeAttribute('aria-disabled');
    for (const { input } of fields) input.readOnly = false;
    status.dataset.state = result.status;
    if (result.status === 'rejected' && result.fields.length) {
      status.textContent = messages.rejected;
      const invalid = fields.filter(({ name }) => result.fields.includes(name));
      for (const { input, error, message } of invalid) {
        input.setAttribute('aria-invalid', 'true');
        error.textContent = message;
      }
      invalid[0]?.input.focus();
      return;
    }
    if (result.status === 'accepted') form.reset();
    status.textContent = result.status === 'rejected' ? messages.rateLimited : messages[result.status];
    if (document.activeElement === button) status.scrollIntoView({ block: 'nearest' });
  });
}
