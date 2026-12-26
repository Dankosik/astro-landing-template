export function isIndexable(pathname: string): boolean {
  return pathname !== '/services/binding/' && pathname !== '/404.html';
}
