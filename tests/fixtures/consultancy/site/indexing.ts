export const paths = {
  home: { en: '/', de: '/de/' },
  enquiry: { en: '/contact/', de: '/de/anfrage/' },
};

export function isIndexable(pathname: string): boolean {
  return pathname === '/notes/' || Object.values(paths).some(page => Object.values(page).includes(pathname));
}
