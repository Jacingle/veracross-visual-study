import { useRouter } from "@tanstack/react-router";
import type { AnchorHTMLAttributes } from "react";

/**
 * A link to another screen of this app that never reloads the page. A plain <a href> would restart the whole app
 * (a blank screen, loading the records again, losing changes that have not finished saving), so every in-app address
 * goes through here. Ctrl/Cmd/Shift-click and middle-click still open a new tab, as people expect from a link.
 */
export function AppLink({ href, onClick, children, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string }) {
  const router = useRouter();
  return (
    <a {...rest} href={href} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === "_blank") return;
      e.preventDefault();
      router.history.push(href);
    }}>{children}</a>
  );
}
