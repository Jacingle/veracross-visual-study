import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import crest from "@/assets/crest.png";
import { homeFor, userExists } from "@/lib/auth-rules";
import { SCHOOL } from "@/lib/sis-data";
import { bgSrc, useSchool } from "@/lib/school-store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  head: () => pageHead("Log In", "Sign in to the Cedar Ridge Academy student, faculty and administration portals."),
  component: Login,
});

function Login() {
  const { ready, user, login, users, settings } = useSchool();
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (ready && user) nav({ to: homeFor(user.role), replace: true }); }, [ready, user, nav]);
  const src = bgSrc(settings.login.bg);

  const next = (e?: React.SyntheticEvent) => { e?.preventDefault(); if (!username.trim()) return; setError(""); setStep(2); };
  const submit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const { user: u, exists, blocked } = await login(username, password);
    if (!u) { setError(blocked ? "Portal logins are currently disabled for this account. Please contact the school office." : exists ? "The password you entered is incorrect." : "We couldn't find an account with that username."); setPassword(""); return; }
  };

  // Sized in em from the Veracross login screenshot: school name 1.728em, card 41.6em wide, so it scales as one unit.
  const input = "mt-[0.65em] block h-[2.7em] w-full border border-[#c9c9c9] bg-background px-[0.7em] text-[1.2em] leading-none text-[#555] outline-none focus:border-vc-link";
  const btn = "mt-[1.2em] h-[2.5em] min-w-[5.3em] border border-[#c9c9c9] bg-[#f4f4f4] px-[1em] text-[1.2em] font-semibold leading-none text-[#555] hover:bg-[#e9e9e9] disabled:border-[#e3e3e3] disabled:bg-[#f7f7f7] disabled:text-[#c4c4c4] disabled:hover:bg-[#f7f7f7]";
  const label = "block text-[1em] uppercase leading-[1.2] tracking-[0.02em] text-[#8c8e90]";
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-vc-sky px-4 pb-[4.5em] text-[16px]">
      {src && <img src={src} alt="" width={1920} height={1088} className="fixed inset-0 h-full w-full object-cover" />}
      <div className="relative w-full max-w-[41.6em] bg-background px-[2em] pb-[1.5em] pt-[0.75em] shadow-[0_0.4em_2.4em_rgba(0,0,0,0.25)]">
        <img src={SCHOOL.logo || crest} alt={`${SCHOOL.name} ${SCHOOL.logo ? "logo" : "crest"}`} width={816} height={816} className="mx-auto block h-[9em] w-[9em] object-contain" />
        <h1 className="mt-[0.8em] text-center text-[1.728em] font-normal leading-[1.2] text-vc-topbar">{SCHOOL.name}</h1>
        {error ? <div role="alert" className="mt-[1.9em] bg-[#fdf6e3] px-[0.8em] py-[1.1em] text-[1.1em] leading-[1.3] text-[#c9a227] shadow-sm">{error}</div> : <div className="h-[2.5em]" />}
        {step === 1 ? (
          <form onSubmit={next} className={error ? "mt-[0.6em]" : ""}>
            <label htmlFor="username" className={label}>Username</label>
            <input id="username" autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={120} className={input} />
            <button type="button" onClick={() => next()} disabled={!username.trim()} className={btn}>Next</button>
          </form>
        ) : (
          <form onSubmit={submit} className={error ? "mt-[0.6em]" : ""}>
            <div className={label}>Username</div>
            <div className="mt-[0.65em] flex h-[2.7em] items-center justify-between border border-[#c9c9c9] bg-[#f5f5f5] px-[0.7em] text-[1.2em] leading-none text-[#777]"><span className="truncate">{username}</span>
              <button type="button" onClick={() => { setStep(1); setPassword(""); setError(""); }} className="ml-[0.6em] text-[1em] text-vc-link underline">change</button></div>
            <label htmlFor="password" className={`${label} mt-[0.7em]`}>Password</label>
            <input id="password" type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={120} className={input} />
            <button type="button" onClick={() => submit()} disabled={!password} className={btn}>Log In</button>
          </form>
        )}
        <button type="button" onClick={() => toast.info("Contact the school office", { description: "Your administrator can reset your password from Axiom → Users & Security." })} className="mt-[1.15em] block text-[1.1em] leading-[1.3] text-vc-link hover:underline">Can't access your account?</button>
        <p className="mt-[0.75em] text-center text-[0.9em] leading-[1.4] text-[#8c8e90]">Veracross © {new Date().getFullYear()} <span className="mx-[0.5em]">•</span> Privacy Policy</p>
      </div>
    </div>
  );
}
