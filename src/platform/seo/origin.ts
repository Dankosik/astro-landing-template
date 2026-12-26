export function productionOrigin(environment?: string, value?: string): string | undefined {
  if (!environment || environment === 'preview' || environment === 'development') return;
  if (environment !== 'production') throw new Error('Unknown SITE_ENV');
  if (!value || !URL.canParse(value)) throw new Error('Production requires SITE_ORIGIN');

  const url = new URL(value);
  if (url.protocol !== 'https:' || url.origin + '/' !== url.href) {
    throw new Error('SITE_ORIGIN must be an HTTPS origin without a path, query or credentials');
  }
  return url.origin;
}
