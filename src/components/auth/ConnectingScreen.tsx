import { useSchool } from "@/lib/school-store";

/**
 * What shows while the school's records load: a plain screen with a ring, never a blank page. If the connection is slow or
 * lost, say so and offer to retry; nobody is signed out because of it.
 */
export function ConnectingScreen() {
  const { connecting, retryConnection, logout } = useSchool();
  return (
    <div role="status" aria-label={connecting ? "Reconnecting" : "Loading"} className="grid min-h-screen place-items-center bg-vc-panel px-4 text-center">
      <div>
        <svg viewBox="0 0 50 50" className="mx-auto size-[46px] animate-spin [animation-duration:0.9s]" aria-hidden><circle cx="25" cy="25" r="21" fill="none" stroke="#e4e4e4" strokeWidth="4" /><path d="M25 4 A21 21 0 0 1 46 25" fill="none" stroke="#b9b9b9" strokeWidth="4" strokeLinecap="round" /></svg>
        {connecting && (
          <div className="mt-5 max-w-[360px] text-[15px] text-muted-foreground">
            <p>We can't reach the school's records right now. You are still signed in, and we'll keep trying.</p>
            <div className="mt-3 flex justify-center gap-3">
              <button type="button" onClick={retryConnection} className="h-[32px] border border-vc-gray-light/80 bg-background px-4 hover:bg-vc-panel">Try again</button>
              <button type="button" onClick={logout} className="h-[32px] px-2 text-vc-link-strong hover:underline">Sign out</button>
            </div>
          </div>)}
      </div>
    </div>
  );
}
