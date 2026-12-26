// Product policy for regular pages. Error documents opt out at the page boundary.
export function isIndexable(pathname: string): boolean {
  return pathname !== '/privacy/';
}
