export function isIndexable(pathname: string): boolean {
  // Astro renders the error page at /404/ and writes it to /404.html.
  return pathname !== '/404/' && pathname !== '/404.html' && pathname !== '/topics/binding/';
}
