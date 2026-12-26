export const paths = {
  home: { en: '/', de: '/de/' },
  enquiry: { en: '/contact/', de: '/de/anfrage/' },
};

const published = new Set([
  '/notes/',
  ...Object.values(paths).flatMap(page =>
    Object.values(page).map(path => new URL(path, 'https://example.org').pathname),
  ),
]);

export function isIndexable(pathname: string): boolean {
  return published.has(pathname);
}
