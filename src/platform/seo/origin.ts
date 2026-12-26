export function productionOrigin(environment?: string, value?: string): string | undefined {
  if (!environment || environment === 'preview' || environment === 'development') return;
  if (environment !== 'production') throw new Error(`Unknown SITE_ENV: ${JSON.stringify(environment)}`);
  if (!value) throw new Error('Production requires SITE_ORIGIN');

  const url = URL.parse(value);
  if (url?.protocol !== 'https:' || url.origin + '/' !== url.href) {
    // The rejected value may contain credentials. Keep it out of build logs.
    throw new Error('SITE_ORIGIN must be an HTTPS origin without a path, query, fragment or credentials');
  }
  return url.origin;
}
