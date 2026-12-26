function testForm(port) {
  return {
    path: '/contact/',
    preview: `http://127.0.0.1:${port}/s/test`,
    production: `http://127.0.0.1:${port + 1}/s/test`,
  };
}

// Product and fixture specs can run in separate Playwright workers.
export const contact = testForm(4412);
export const fixtureForm = testForm(4410);

export const products = [
  { name: 'site', source: 'src', root: '.checks' },
  { name: 'text', source: 'tests/fixtures/text', root: '.checks/text' },
  { name: 'media', source: 'tests/fixtures/media', root: '.checks/media' },
  { name: 'forms', source: 'tests/fixtures/forms', root: '.checks/forms', form: fixtureForm },
];

export function formEnv(form, mode) {
  return {
    FORM_PATH: form?.path ?? '/contact/',
    FORM_ACTION: mode === 'production' ? (form?.production ?? '') : '',
    PREVIEW_FORM_ACTION: mode === 'preview' ? (form?.preview ?? '') : '',
  };
}
