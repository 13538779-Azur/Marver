export function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.error("Storage failed", e);
  }
}

export function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error("Storage failed", e);
  }
}
