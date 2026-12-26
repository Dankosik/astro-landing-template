export function isIndexable(pathname: string): boolean {
  return pathname !== '/404.html' && pathname !== '/topics/binding/';
}
