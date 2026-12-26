export const modes = ['preview', 'production'] as const;
type Mode = (typeof modes)[number];

function testForm(port: number) {
  return {
    path: '/contact/',
    preview: `http://127.0.0.1:${port}/s/test`,
    production: `http://127.0.0.1:${port + 1}/s/test`,
  };
}

// Product and fixture specs can run in separate Playwright workers.
export const contact = testForm(4412);
export const fixtureForm = testForm(4410);

interface Product {
  name: 'site' | 'text' | 'media' | 'forms' | 'editorial' | 'portfolio';
  source: string;
  root: string;
  form?: ReturnType<typeof testForm>;
  dialogs?: string[];
}

export const products: Product[] = [
  { name: 'site', source: 'src', root: '.checks' },
  { name: 'text', source: 'tests/fixtures/text', root: '.checks/text' },
  { name: 'media', source: 'tests/fixtures/media', root: '.checks/media' },
  { name: 'forms', source: 'tests/fixtures/forms', root: '.checks/forms', form: fixtureForm },
  { name: 'editorial', source: 'tests/fixtures/editorial', root: '.checks/editorial' },
  { name: 'portfolio', source: 'tests/fixtures/portfolio', root: '.checks/portfolio' },
];

export function formEnv(form: Product['form'], mode: Mode) {
  return {
    FORM_PATH: form?.path ?? '/contact/',
    FORM_ACTION: mode === 'production' ? (form?.production ?? '') : '',
    PREVIEW_FORM_ACTION: mode === 'preview' ? (form?.preview ?? '') : '',
  };
}

// Product routes are directories. Caddy also serves each explicit index.
export function scriptEnv(paths: string[] = []): Record<string, string> {
  if (!paths.length) return {};
  return { SCRIPT_PATHS: paths.flatMap(path => [path, `${path}index.html`]).join(' ') };
}

// Each browser suite owns its recipients. Keep the public HTTPS canonical separate
// from the loopback origin where a test browser can exercise production behavior.
interface Options {
  attribution?: 'page' | 'tab';
  collector?: number;
  receiver?: number;
}

interface Example extends Options, Omit<Product, 'name'> {
  name: 'dialog' | 'consultancy' | 'campaign' | 'local' | 'analytics' | 'integrated';
  scripts: string[];
}

const consultancyPages = ['/', '/de/'];

function consultancy(name: Example['name'], port: number, options: Options = {}): Example {
  return {
    name,
    source: 'tests/fixtures/consultancy',
    root: `.checks/${name}`,
    form: testForm(port),
    scripts: name === 'consultancy' ? [] : [...consultancyPages, '/notes/'],
    dialogs: name === 'integrated' ? consultancyPages : [],
    ...options,
  };
}

const dialogPages = ['/', '/other/'];
const variants: Example[] = [
  {
    name: 'dialog',
    source: 'tests/fixtures/dialog',
    root: '.checks/dialog',
    scripts: dialogPages,
    dialogs: dialogPages,
  },
  consultancy('consultancy', 4420),
  consultancy('campaign', 4422, { attribution: 'tab' }),
  consultancy('local', 4424, { attribution: 'page' }),
  consultancy('analytics', 4426, { collector: 4470 }),
  consultancy('integrated', 4428, { attribution: 'tab', collector: 4471, receiver: 4480 }),
];

export const examples = variants.map((example, index) => {
  const port = 4430 + index * modes.length;
  const origin = `http://127.0.0.1:${port + 1}`;
  if (example.receiver && example.form) example.form.production = `${origin}/enquiries`;
  return { ...example, port, origin };
});
