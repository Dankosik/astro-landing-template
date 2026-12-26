interface Locale {
  language: string;
  name: string;
}

/** Describe equivalent pages once. Route generation and visible navigation remain with the product. */
export function translations<L extends string, Message extends string, Page extends string>(options: {
  locales: Record<L, Locale>;
  required: readonly Message[];
  messages: Record<NoInfer<L>, Record<NoInfer<Message>, string>>;
  paths: Record<Page, Record<NoInfer<L>, string>>;
  fallback: NoInfer<L>;
  isIndexable: (path: string) => boolean;
}) {
  const { locales, required, messages, paths, fallback, isIndexable } = options;
  const languages = new Set<string>();
  const keys = Object.keys(locales) as L[];
  for (const key of keys) {
    const { language, name } = locales[key];
    if (!name.trim()) throw new Error(`Missing locale name for ${key}`);
    let canonical: string;
    try {
      canonical = new Intl.Locale(language).toString();
    } catch (cause) {
      throw new Error(`Invalid language tag for ${key}: ${language}`, { cause });
    }
    if (canonical !== language) {
      throw new Error(`Non-canonical language tag for ${key}: use ${canonical} instead of ${language}`);
    }
    if (languages.has(language)) throw new Error(`Duplicate language tag for ${key}: ${language}`);
    languages.add(language);
    for (const field of required) {
      if (!messages[key]?.[field]?.trim()) throw new Error(`Missing message for ${key}: ${field}`);
    }
  }
  if (!keys.includes(fallback)) throw new Error(`Unknown fallback locale: ${fallback}`);

  const seen = new Set<string>();
  return (Object.keys(paths) as Page[]).flatMap(page => {
    const variants = keys.map(locale => {
      const path = paths[page][locale];
      if (!path) throw new Error(`Missing path for ${locale}: ${page}`);
      const url = URL.parse(path, 'https://example.org');
      if (url?.pathname !== path || !path.endsWith('/') || path.startsWith('//')) {
        throw new Error(
          `Invalid path for ${locale}: ${page} (${path}). Use a canonical root-relative path ending with "/".`,
        );
      }
      if (seen.has(path)) {
        throw new Error(`Duplicate path for ${locale}: ${page} (${path})`);
      }
      seen.add(path);
      return { locale, path, ...locales[locale] };
    });
    const published = variants.filter(({ path }) => isIndexable(path));
    const alternates: Record<string, string> = {};
    if (published.length > 1) {
      for (const { language, path } of published) alternates[language] = path;
      const target = published.find(({ locale }) => locale === fallback);
      if (target) alternates['x-default'] = target.path;
    }
    return variants.map(variant => ({ ...variant, page, variants, alternates }));
  });
}
