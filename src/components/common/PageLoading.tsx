import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";

const LOAD_MS = 350;
const listeners = new Set<(busy: boolean) => void>();

/**
 * Veracross keeps its header in place and blanks only the page area (white with a spinner) while the next page
 * loads. The app switches pages in place; this adds that short blank-and-spinner beat to the page area.
 * Mount once (root); each layout drops <PageLoading /> inside its page area.
 */
export function PageLoadingWatcher() {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = router.subscribe("onBeforeLoad", (e) => {
      if (!e.fromLocation || !e.hrefChanged || (e.hashChanged && !e.pathChanged && e.fromLocation.searchStr === e.toLocation.searchStr)) return;
      // Typing in a filter box rewrites the query string on every keystroke: that is not a page change.
      const el = document.activeElement;
      if (!e.pathChanged && el && /^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
      listeners.forEach((l) => l(true));
      clearTimeout(timer);
      timer = setTimeout(() => listeners.forEach((l) => l(false)), LOAD_MS);
    });
    return () => { off(); clearTimeout(timer); };
  }, [router]);
  return null;
}

/** White page area with a centered spinner. Place inside a `relative` page-area container. */
export function PageLoading() {
  const [busy, setBusy] = useState(false);
  useEffect(() => { listeners.add(setBusy); return () => { listeners.delete(setBusy); }; }, []);
  if (!busy) return null;
  return (
    <div role="status" aria-label="Loading" className="absolute inset-x-0 top-0 bottom-0 z-30 flex min-h-[260px] items-start justify-center bg-background pt-24">
      <span className="size-9 animate-spin rounded-full border-[3px] border-vc-line border-t-vc-link" />
    </div>
  );
}
