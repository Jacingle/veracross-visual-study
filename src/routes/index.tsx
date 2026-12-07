import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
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
  const [error, setError] = useState("");
  useEffect(() => { if (ready && user) nav({ to: homeFor(user.role), replace: true }); }, [ready, user, nav]);
  const src = bgSrc(settings.login.bg);

  const [busy, setBusy] = useState(false);
  const pwRef = useRef<HTMLInputElement>(null);
  const userRef = useRef<HTMLInputElement>(null);
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (step !== 1) return;
    // Autofill does not send an input event, so look at the box again shortly after the page opens.
    const look = () => setFilled(!!userRef.current?.value.trim());
    look();
    const timers = [100, 400, 1200].map((ms) => setTimeout(look, ms));
    return () => timers.forEach(clearTimeout);
  }, [step]);
  // Values are read from the form itself, not from React state: browser autofill and password managers fill the
  // fields without a change event, which used to leave the button disabled or the password empty.
  const next = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const u = String(new FormData(e.currentTarget).get("username") ?? "").trim();
    if (!u) return;
    setUsername(u); setError(""); setStep(2);
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const pw = String(new FormData(e.currentTarget).get("password") ?? "");
    if (!pw) { setError("Please enter your password."); return; }
    setBusy(true);
    try {
      const { user: u, exists, blocked } = await login(username, pw);
      if (!u) { setError(blocked ? "Portal logins are currently disabled for this account. Please contact the school office." : exists ? "The password you entered is incorrect." : "We couldn't find an account with that username."); if (pwRef.current) pwRef.current.value = ""; }
    } catch { setError("Sign in could not finish. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  // Pixel-matched to Veracross DevTools: the card is 520 x 481.08, school name 1.728em (base 16px), fields 37px tall.
  const field = "block h-[33px] w-full border border-[#c4c4c4] bg-white px-2 text-[16px] leading-none text-[#555] outline-none focus:border-vc-link";
  const sans = { fontFamily: "Helvetica, Arial, sans-serif" };
  const btn = "mt-[15px] h-[31px] rounded-[2px] border border-[#c4c4c4] bg-gradient-to-b from-[#fafafa] to-[#ececec] px-3 text-[15.5px] font-semibold leading-none text-[#555] hover:to-[#e2e2e2] disabled:from-[#f7f7f7] disabled:to-[#f7f7f7] disabled:text-[#c4c4c4]";
  const label = "block h-[17px] text-[14.5px] uppercase leading-[17px] tracking-[0.02em] text-[#8c8e90]";
  const gap = error ? "mt-[5px]" : "mt-[27px]";
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-vc-sky px-4 pb-24 text-[16px]">
      {src && <img src={src} alt="" width={1920} height={1088} className="fixed inset-0 h-full w-full object-cover" />}
      <div className="relative w-[520px] max-w-full bg-white px-[28px] pb-[17px] pt-[9px] shadow-[0_4px_24px_rgba(0,0,0,0.25)]">
        <img src={SCHOOL.logo || crest} alt={`${SCHOOL.name} ${SCHOOL.logo ? "logo" : "crest"}`} width={816} height={816} className="mx-auto block h-[112px] w-[112px] object-contain" />
        <h1 className="mt-[6px] h-[33px] text-center text-[1.728em] font-normal leading-[33px] text-vc-topbar">{SCHOOL.name}</h1>
        {error && <div role="alert" className="mt-[5px] flex h-[48px] items-center bg-[#fdf6e3] px-[10px] text-[16px] text-[#c9a227]">{error}</div>}
        {step === 1 ? (
          <form onSubmit={next} className={gap}>
            <label htmlFor="username" className={label}>Username</label>
            <input id="username" name="username" ref={userRef} onInput={(e) => setFilled(!!e.currentTarget.value.trim())} autoFocus autoComplete="username" defaultValue={username} maxLength={120} className={`${field} mt-2`} style={sans} />
            <button type="submit" className={`${btn} ${filled ? "" : "!from-[#f7f7f7] !to-[#f7f7f7] !text-[#c4c4c4]"}`}>Next</button>
          </form>
        ) : (
          <form onSubmit={submit} className={gap}>
            <div className={label}>Username</div>
            <div className={`${field} mt-2 flex items-center justify-between bg-[#f5f5f5] text-[#777]`} style={sans}><span className="truncate">{username}</span>
              <button type="button" onClick={() => { setStep(1); setError(""); }} className="ml-2 pr-0.5 text-[17px] text-vc-link underline">change</button></div>
            <label htmlFor="password" className={`${label} mt-[7px]`}>Password</label>
            <input id="password" name="password" ref={pwRef} type="password" autoFocus autoComplete="current-password" maxLength={120} className={`${field} mt-2`} style={sans} />
            <button type="submit" disabled={busy} className={btn}>Log In</button>
          </form>
        )}
        <button type="button" onClick={() => toast.info("Contact the school office", { description: "Your administrator can reset your password from Axiom → Users & Security." })} className="mt-[13px] block h-[21px] text-[16px] leading-[21px] text-vc-link hover:underline">Can't access your account?</button>
        <p className="mt-[7px] h-[18px] text-center text-[12.8px] leading-[18px] text-[#8c8e90]">Veracross © {new Date().getFullYear()} <span className="mx-1.5">•</span> Privacy Policy</p>
      </div>
    </div>
  );
}
