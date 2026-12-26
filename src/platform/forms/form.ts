import type { Submit } from './transport';

export interface Messages {
  fields: Record<string, string>;
  pending: string;
  accepted: string;
  reference?: string;
  rejected: string;
  rateLimited: string;
  uncertain: string;
}

interface Options {
  submit: Submit | undefined;
  extraFields?: ((action: string) => Record<string, string>) | undefined;
  onAccepted?: (() => void) | undefined;
}

export function enhanceForm(
  form: HTMLFormElement,
  messages: Messages,
  { submit, extraFields, onAccepted }: Options,
) {
  const status = form.querySelector<HTMLElement>('[role="status"]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!submit || !status || !button || !AbortSignal.timeout) return;

  // Only named controls have visitor-correctable errors.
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

    const action = form.action;
    const values = Object.fromEntries(fields.map(({ name, input }) => [name, input.value]));
    const result = await submit(action, { ...extraFields?.(action), ...values }, AbortSignal.timeout(10_000));

    button.removeAttribute('aria-disabled');
    for (const { input } of fields) input.readOnly = false;
    status.dataset.state = result.status;
    if (result.status === 'rejected') {
      status.textContent = result.fields.length || result.generic ? messages.rejected : messages.rateLimited;
      const invalid = fields.filter(({ name }) => result.fields.includes(name));
      for (const { input, error, message } of invalid) {
        input.setAttribute('aria-invalid', 'true');
        error.textContent = message;
      }
      invalid[0]?.input.focus();
    } else {
      status.textContent = messages[result.status];
      if (result.status === 'accepted') {
        form.reset();
        if (result.reference && messages.reference) {
          status.textContent += ` ${messages.reference} ${result.reference}`;
        }
      }
    }
    if (document.activeElement === button) status.scrollIntoView({ block: 'nearest' });
    // Keep observers outside the submission and never report a recovered acceptance twice.
    if (result.status === 'accepted' && !result.replayed) onAccepted?.();
  });
}
