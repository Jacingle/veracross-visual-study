import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { identityFor, noteAddress, toInternalPath, toPublicPath } from "./lib/portal-url";
import { routeTree } from "./routeTree.gen";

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

  return router;
};
