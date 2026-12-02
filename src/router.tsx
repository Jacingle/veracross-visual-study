import { QueryClient } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { savesSettled } from "./lib/browser-save";
import { identityFor, noteAddress, toInternalPath, toPublicPath } from "./lib/portal-url";
import { routeTree } from "./routeTree.gen";

/**
 * Like Veracross, going to another page is a real page load: the old page stays up, the tab shows loading,
 * then the new page appears. Every in-app navigation (links, buttons, date arrows, tabs, pickers, redirects)
 * ends in router.history.push/replace, so handing those to the browser covers the whole app in one place.
 * Replaces that only change the query string (filter-as-you-type, clearing a one-shot param) stay in-page.
 */
function loadPagesLikeVeracross(router: { history: RouterHistory }) {
  if (typeof window === "undefined") return;
  const history = router.history;
  const push = history.push.bind(history);
  const replace = history.replace.bind(history);
  const go = (path: string, replaceEntry: boolean) => {
    const url = new URL(path, window.location.href);
    // Let React flush the state change that came with the click (log out, mark read) and finish saving it first.
    void new Promise((r) => setTimeout(r, 50))
      .then(() => savesSettled())
      .then(() => (replaceEntry ? window.location.replace(url.href) : window.location.assign(url.href)));
  };
  history.push = (path, state, opts) => {
    const url = new URL(path, window.location.href);
    if (url.origin !== window.location.origin || url.href === window.location.href) return push(path, state, opts);
    go(path, false);
  };
  history.replace = (path, state, opts) => {
    const url = new URL(path, window.location.href);
    if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return replace(path, state, opts);
    go(path, true);
  };
}

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // Public addresses look like /ulls/student/student/daily-schedule; the app's own routes stay short (/schedule).
    rewrite: {
      input: ({ url }) => {
        const hit = toInternalPath(url.pathname);
        if (!hit) return url;
        noteAddress(hit.path, hit.identity);
        url.pathname = hit.path;
        return url;
      },
      output: ({ url }) => {
        const pub = toPublicPath(url.pathname, identityFor(url.pathname));
        if (pub) url.pathname = pub;
        return url;
      },
    },
  });

  loadPagesLikeVeracross(router);

  return router;
};
