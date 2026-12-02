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

  const input = "mt-1.5 block h-[42px] w-full border border-[#cfcfcf] bg-background px-3 text-[16px] outline-none focus:border-vc-link focus:ring-2 focus:ring-vc-link/30";
  const btn = "mt-5 h-[40px] border border-vc-line bg-vc-panel px-5 text-[16px] font-semibold text-muted-foreground enabled:border-[#cfcfcf] enabled:bg-[#f4f4f4] enabled:text-[#555] enabled:hover:bg-[#e9e9e9]";
  const label = "text-[14px] uppercase tracking-wide text-[#8c8e90]";
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-vc-sky px-4 py-10">
      {src && <img src={src} alt="" width={1920} height={1088} className="fixed inset-0 h-full w-full object-cover" />}
      <div className="relative w-full max-w-[520px] rounded-[3px] bg-background px-[26px] pb-5 pt-3 text-[15px] shadow-2xl">
        <div className="flex justify-center">
          <img src={SCHOOL.logo || crest} alt={`${SCHOOL.name} ${SCHOOL.logo ? "logo" : "crest"}`} width={816} height={816} className="size-[110px] object-contain" />
        </div>
        <h1 className="mb-7 mt-1 text-center text-[30px] font-semibold leading-tight text-vc-topbar">{SCHOOL.name}</h1>
        {error && <div role="alert" className="-mt-2 mb-5 bg-[#fcf3df] px-4 py-4 text-[16px] text-[#b8860b] shadow-sm">{error}</div>}
        {step === 1 ? (
          <form onSubmit={next}>
            <label htmlFor="username" className={label}>Username</label>
            <input id="username" autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={120} className={input} />
            <button type="button" onClick={() => next()} disabled={!username.trim()} className={btn}>Next</button>
          </form>
        ) : (
          <form onSubmit={submit}>
            <div className={label}>Username</div>
            <div className="mt-1.5 flex h-[42px] items-center justify-between border border-[#cfcfcf] bg-[#f4f4f4] px-3 text-[#777]"><span className="truncate">{username}</span>
              <button type="button" onClick={() => { setStep(1); setPassword(""); setError(""); }} className="ml-3 text-[16px] text-vc-link underline">change</button></div>
            <label htmlFor="password" className={`${label} mt-3 block`}>Password</label>
            <input id="password" type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={120} className={input} />
            <button type="button" onClick={() => submit()} disabled={!password} className={btn}>Log In</button>
          </form>
        )}
        <button type="button" onClick={() => toast.info("Contact the school office", { description: "Your administrator can reset your password from Axiom → Users & Security." })} className="mt-6 block text-[17px] text-vc-link hover:underline">Can't access your account?</button>
        <p className="mt-4 text-center text-[13px] text-[#9a9ba1]">Veracross © {new Date().getFullYear()} · Privacy Policy</p>
      </div>
    </div>
  );
}
