export function isIndexable(pathname: string): boolean {
  return ['/', '/faq/', '/notes/', '/other/'].includes(pathname);
}
