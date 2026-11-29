/**
 * A full page load that replaces the current history entry, so nothing held in memory survives it
 * and Back does not return to the page left behind. Kept here so tests can observe it.
 */
export function replaceLocation(path: string): void {
  window.location.replace(path);
}
