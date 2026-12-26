export const modes = ['preview', 'production'] as const;
export const fixtureTime = '2098-12-31T23:59:59Z';
type Mode = (typeof modes)[number];

function testForm(port: number) {
  return {
    path: '/contact/',
    enhanced: true,
    preview: `http://127.0.0.1:${port}/s/test`,
    production: `http://127.0.0.1:${port + 1}/s/test`,
  };
}

// Product and fixture specs can run in separate Playwright workers.
export const contact = testForm(4412);
export const fixtureForm = testForm(4410);

interface Product {
  name: string;
  source: string;
  root: string;
  form?: ReturnType<typeof testForm> & { additionalPaths?: string[] };
  dialogs?: string[];
  consent?: string[];
  referrerPolicy?: 'no-referrer';
  collector?: number;
  receiver?: number;
}

export const products: Product[] = [
  { name: 'site', source: 'src', root: '.checks' },
  { name: 'text', source: 'tests/fixtures/text', root: '.checks/text' },
  { name: 'media', source: 'tests/fixtures/media', root: '.checks/media' },
  { name: 'forms', source: 'tests/fixtures/forms', root: '.checks/forms', form: fixtureForm },
  { name: 'editorial', source: 'tests/fixtures/editorial', root: '.checks/editorial' },
  { name: 'portfolio', source: 'tests/fixtures/portfolio', root: '.checks/portfolio' },
];

export function formPaths({ form }: Product) {
  return form ? [form.path, ...(form.additionalPaths ?? [])] : [];
}

export function expectations(product: Product, mode: Mode, path: string) {
  const action = formPaths(product).includes(path) ? product.form?.[mode] : undefined;
  const dialog = product.dialogs?.includes(path) ?? false;
  const controls = product.consent?.includes(path) ?? false;
  const entries = [];
  if (action && product.form?.enhanced) entries.push('form');
  if (dialog) entries.push('dialog');
  if (controls) entries.push('consent', 'privacy');
  const imports = controls ? ['decisions', 'permissions'] : [];
  const lazy = controls && product.collector ? ['event'] : [];
  return { action, dialog, controls, entries, imports, lazy };
}

// The reference host grants local scripts and connect-src on every active POST page,
// even for a native form. SCRIPT_PATHS covers independent script permissions.
function scriptPaths(product: Product) {
  const forms = formPaths(product);
  return [
    ...new Set([
      ...(product.dialogs ?? []),
      ...(product.consent ?? []).filter(path => !forms.includes(path)),
    ]),
  ];
}

export function hostEnv(product: Product, mode: Mode, origin: string) {
  const { form, collector, receiver } = product;
  const scripts = scriptPaths(product);
  const paths = (routes: string[]) => routes.flatMap(path => [path, `${path}index.html`]).join(' ');
  const production = mode === 'production';
  return {
    FORM_PATH: form?.path ?? '/contact/',
    EXTRA_FORM_PATHS: paths(form?.additionalPaths ?? []),
    FORM_ACTION: production ? (form?.production ?? '') : '',
    PREVIEW_FORM_ACTION: production ? '' : (form?.preview ?? ''),
    ...(scripts.length && { SCRIPT_PATHS: paths(scripts) }),
    REFERRER_POLICY: product.referrerPolicy ?? 'strict-origin-when-cross-origin',
    EVENT_ACTION: production && collector ? `${origin}/api/event` : '',
    EVENT_UPSTREAM: production && collector ? `127.0.0.1:${collector}` : '',
    RECEIVER_UPSTREAM: production && receiver ? `127.0.0.1:${receiver}` : '',
  };
}

// Each browser suite owns its recipients. Keep the public HTTPS canonical separate
// from the loopback origin where a test browser can exercise production behavior.
interface Options extends Pick<Product, 'collector' | 'receiver' | 'dialogs'> {
  attribution?: 'page' | 'tab';
}

interface Example extends Options, Omit<Product, 'name'> {
  name: 'dialog' | 'consultancy' | 'campaign' | 'local' | 'analytics' | 'integrated';
}

const consultancyPages = ['/', '/de/'];

function consultancy(name: Example['name'], port: number, options: Options = {}): Example {
  const form = { ...testForm(port), additionalPaths: ['/de/anfrage/'] };
  return {
    name,
    source: 'tests/fixtures/consultancy',
    root: `.checks/${name}`,
    form,
    referrerPolicy: 'no-referrer',
    consent:
      options.attribution || options.collector
        ? [...consultancyPages, '/notes/', form.path, ...form.additionalPaths]
        : [],
    ...options,
  };
}

const dialogPages = ['/', '/other/'];
const variants: Example[] = [
  {
    name: 'dialog',
    source: 'tests/fixtures/dialog',
    root: '.checks/dialog',
    dialogs: dialogPages,
  },
  consultancy('consultancy', 4420),
  consultancy('campaign', 4422, { attribution: 'tab' }),
  consultancy('local', 4424, { attribution: 'page' }),
  consultancy('analytics', 4426, { collector: 4470 }),
  consultancy('integrated', 4428, {
    attribution: 'tab',
    collector: 4471,
    receiver: 4480,
    dialogs: consultancyPages,
  }),
];

export const examples = variants.map((example, index) => {
  const port = 4430 + index * modes.length;
  const origin = `http://127.0.0.1:${port + 1}`;
  if (example.receiver && example.form) example.form.production = `${origin}/enquiries`;
  return { ...example, port, origin };
});
