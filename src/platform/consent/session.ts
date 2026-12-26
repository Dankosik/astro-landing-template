export function removeFromTab(key: string) {
  try {
    sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

// A failed replacement must not leave the previous grant in a full store.
export function saveInTab(key: string, value: object) {
  if (!removeFromTab(key)) return false;
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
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
    removeFromTab(key);
    return undefined;
  }
}
