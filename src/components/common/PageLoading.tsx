/**
 * Page changes are instant: the top bar, background and content box stay mounted and only the content inside the
 * box swaps. These stay as no-ops so existing imports keep working; there is no spinner or skeleton.
 */
export function PageLoadingWatcher() { return null; }
export function PageLoading() { return null; }
