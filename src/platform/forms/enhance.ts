import { enhanceForm as enhance, type Messages } from './form';
import { submitForm } from './formcarry';

export function enhanceForm(form: HTMLFormElement, messages: Messages) {
  enhance(form, messages, { submit: submitForm });
}
