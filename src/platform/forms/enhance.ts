import type { Outcome, Submit } from './transport.ts';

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
  onAccepted?: (() => void | Promise<void>) | undefined;
}

/**
 * Without a submit adapter, AbortSignal.timeout, [role="status"] or button[type="submit"],
 * the form keeps its native behavior. Otherwise only controls listed in messages.fields
 * supply visitor data. Each key must name one input or textarea with an id and a matching
 * #<id>-error element. Invalid field wiring throws during setup.
 */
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
      throw new Error(`Expected one input or textarea for field "${name}"`);
    }
    // namedItem also matches an id, but native submission uses only the name.
    if (input.name !== name) throw new Error(`Expected field name "${name}", found "${input.name}"`);
    if (!input.id) throw new Error(`Missing id for field "${name}"`);
    const errorId = `${input.id}-error`;
    const error = document.getElementById(errorId);
    if (!error) throw new Error(`Missing error element #${errorId} for field "${name}"`);
    const clearError = () => {
      input.removeAttribute('aria-invalid');
      error.textContent = '';
    };
    return { name, input, error, message, clearError };
  });

  for (const { input, clearError } of fields) {
    input.addEventListener('input', () => {
      const correcting = input.hasAttribute('aria-invalid');
      clearError();
      if (status.dataset.state === 'accepted' || (correcting && !form.querySelector('[aria-invalid]'))) {
        delete status.dataset.state;
        status.textContent = '';
      }
    });
  }

  const send = async () => {
    // :disabled also covers controls inside a disabled fieldset.
    const enabled = fields.filter(({ input }) => !input.matches(':disabled'));
    const editable = enabled.filter(({ input }) => !input.readOnly);
    for (const { input } of editable) input.readOnly = true;
    try {
      const action = form.action;
      const values = Object.fromEntries(enabled.map(({ name, input }) => [name, input.value]));
      return await submit(action, values, AbortSignal.timeout(10_000), extraFields?.(action));
    } finally {
      for (const { input } of editable) input.readOnly = false;
    }
  };

  const showRejection = (result: Extract<Outcome, { status: 'rejected' }>) => {
    status.textContent = result.reason === 'rate-limited' ? messages.rateLimited : messages.rejected;
    if (result.reason !== 'fields') return;
    const invalid = fields.filter(({ name }) => result.fields.includes(name));
    for (const { input, error, message } of invalid) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = message;
    }
    return invalid[0]?.input;
  };

  const finish = (result: Outcome) => {
    button.removeAttribute('aria-disabled');
    status.dataset.state = result.status;
    let correction: HTMLInputElement | HTMLTextAreaElement | undefined;
    switch (result.status) {
      case 'rejected':
        correction = showRejection(result);
        break;
      case 'uncertain':
        status.textContent = messages.uncertain;
        break;
      case 'accepted':
        form.reset();
        status.textContent = messages.accepted;
        if (result.reference && messages.reference) {
          status.textContent += ` ${messages.reference} ${result.reference}`;
        }
        break;
    }
    // Enter can submit from a text field. Leave visitors who moved on in place.
    if (form.contains(document.activeElement)) {
      if (correction) correction.focus();
      else status.scrollIntoView({ block: 'nearest' });
    }
    if (result.status === 'accepted' && !result.replayed) return onAccepted?.();
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (status.dataset.state === 'pending') return;

    status.dataset.state = 'pending';
    status.textContent = messages.pending;
    button.setAttribute('aria-disabled', 'true');
    for (const { clearError } of fields) clearError();
    // Only submission failures are uncertain. An observer cannot undo a confirmed acceptance.
    send()
      .then(finish, () => finish({ status: 'uncertain' }))
      .catch(reportError);
  });
}
