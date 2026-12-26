// Preserve progress from pre-rename installations on the same origin.
export const previousHistory = "looply.history";
for (const [oldKey, newKey] of [
  ["looply-v2", "loopi-settings"],
  ["looply-guide-home", "loopi-guide-home"],
  ["looply-guide-practice", "loopi-guide-practice"],
]) {
  try {
    const previous = localStorage.getItem(oldKey);
    if (previous !== null && localStorage.getItem(newKey) === null)
      localStorage.setItem(newKey, previous);
  } catch {
    break;
  }
}
