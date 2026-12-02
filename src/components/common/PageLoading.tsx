import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";

const LOAD_MS = 180;
const listeners = new Set<(busy: boolean) => void>();

/**
 * Veracross keeps its header and background in place and reloads only the page area while the next page
 * loads. The app switches pages in place; this adds a short skeleton beat to the page area so it feels like a reload.
 * Mount once (root); each layout drops <PageLoading /> inside its page area.
 */
export function PageLoadingWatcher() {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = router.subscribe("onBeforeNavigate", (e) => {
      // Only a different page reloads: tab, filter and query-string changes inside a page stay instant, no skeleton.
      if (!e.fromLocation || !e.pathChanged) return;
      listeners.forEach((l) => l(true));
      clearTimeout(timer);
      timer = setTimeout(() => listeners.forEach((l) => l(false)), LOAD_MS);
    });
    return () => { off(); clearTimeout(timer); };
  }, [router]);
  return null;
}

/** Page area replaced by a gray skeleton while the next page loads. Place inside a `relative` page-area container. */
export function PageLoading() {
  const [busy, setBusy] = useState(false);
  useEffect(() => { listeners.add(setBusy); return () => { listeners.delete(setBusy); }; }, []);
  if (!busy) return null;
  return (
    <div role="status" aria-label="Loading" aria-busy="true" className="absolute inset-0 z-30 min-h-[420px] overflow-hidden bg-background">
      <div className="flex h-full animate-pulse">
        <div className="hidden w-[210px] shrink-0 space-y-4 bg-[#f3f6f7] p-4 sm:block">
          <div className="h-5 w-3/4 rounded bg-vc-line" />
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-8 rounded bg-vc-line/70" />)}
        </div>
        <div className="min-w-0 flex-1 space-y-4 p-6">
          <div className="h-7 w-1/3 rounded bg-vc-line" />
          <div className="h-24 rounded bg-vc-line/60" />
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-5 rounded bg-vc-line/50" style={{ width: `${95 - i * 7}%` }} />)}
        </div>
      </div>
    </div>
  );
}
