export const contact = {
  path: '/contact/',
  preview: 'http://127.0.0.1:4410/s/test',
  production: 'http://127.0.0.1:4411/s/test',
};

export const products = [
  { name: 'site', source: 'src', root: '.checks' },
  { name: 'text', source: 'tests/fixtures/text', root: '.checks/text' },
  { name: 'media', source: 'tests/fixtures/media', root: '.checks/media' },
  { name: 'forms', source: 'tests/fixtures/forms', root: '.checks/forms', form: contact },
];

export function formEnv(form, mode) {
  return {
    FORM_PATH: form?.path ?? '/contact/',
    FORM_ACTION: mode === 'production' ? (form?.production ?? '') : '',
    PREVIEW_FORM_ACTION: mode === 'preview' ? (form?.preview ?? '') : '',
  };
}
