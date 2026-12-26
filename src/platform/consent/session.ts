// A failed replacement must not leave the previous grant in a full store.
export function saveInTab(key: string, value?: unknown) {
  try {
    sessionStorage.removeItem(key);
    if (value !== undefined) sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readFromTab(key: string): unknown {
  try {
    const raw = sessionStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    saveInTab(key);
    return undefined;
  }
}
