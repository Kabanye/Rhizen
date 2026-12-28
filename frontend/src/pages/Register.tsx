import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  User as UserIcon,
  Mail,
  AtSign,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Sprout,
  Activity,
  UserPlus,
  Info,
} from "lucide-react";
import api from "../lib/api";
import { ThemeToggle } from "../theme/ThemeProvider";
import { useToast } from "../components/ui/Toast";

const ROOTS = [
  { d: "M -10 690 C 80 640, 120 560, 200 520 S 330 430, 410 300", w: 2.4, delay: 0 },
  { d: "M 120 585 C 90 540, 100 480, 60 430", w: 1.8, delay: 0.5 },
  { d: "M 200 520 C 190 460, 230 420, 220 350", w: 1.8, delay: 0.7 },
  { d: "M 270 480 C 300 520, 350 520, 410 500", w: 1.5, delay: 0.9 },
  { d: "M 150 560 C 190 600, 240 610, 300 600", w: 1.5, delay: 1.0 },
  { d: "M 330 430 C 340 380, 310 340, 330 290", w: 1.5, delay: 1.2 },
  { d: "M 60 430 C 40 400, 50 360, 30 320", w: 1.2, delay: 1.4 },
  { d: "M 220 350 C 210 310, 240 280, 235 230", w: 1.2, delay: 1.6 },
];

function flattenError(error: any): string {
  const status = error?.response?.status;
  if (status === undefined) {
    return "Can't reach the server. Check your connection and try again.";
  }
  const body = error?.response?.data;
  if (body && typeof body === "object") {
    const firstField = Object.keys(body)[0];
    const msg = Array.isArray(body[firstField])
      ? body[firstField][0]
      : String(body[firstField]);
    return `${firstField}: ${msg}`;
  }
  return "Registration failed. Please try again.";
}

export default function Register() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);

    if (password !== password2) {
      const msg = "Passwords do not match";
      setErr(msg);
      toast.warning(msg, "Check your password");
      return;
    }
    if (password.length < 8) {
      const msg = "Password must be at least 8 characters";
      setErr(msg);
      toast.warning(msg, "Password too short");
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/register/", {
        email,
        username: username || undefined,
        first_name: firstName,
        last_name: lastName,
        password,
      });
      const { data } = await api.post("/auth/login/", {
        identifier: email,
        password,
      });
      localStorage.setItem("rhizen_access", data.access);
      localStorage.setItem("rhizen_refresh", data.refresh);
      sessionStorage.removeItem("rhizen_welcomed");
      toast.success("Account created — welcome to RHIZEN", "Registration complete");
      navigate("/dashboard", { replace: true });
    } catch (e: any) {
      const msg = flattenError(e);
      setErr(msg);
      toast.error(msg, "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  function trackCapsLock(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(e.getModifierState("CapsLock"));
  }

  const inputBase =
    "w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-bg text-text text-sm " +
    "placeholder:text-text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20 " +
    "outline-none transition-all aria-[invalid=true]:border-error";

  return (
    <div className="min-h-screen bg-bg text-text relative overflow-hidden flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <style>{`
        @keyframes rhizen-grow { to { stroke-dashoffset: 0; } }
        .rhizen-root { stroke-dasharray: 1; stroke-dashoffset: 1; animation: rhizen-grow 2.4s cubic-bezier(0.4, 0, 0.2, 1) forwards; }
        @keyframes rhizen-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .rhizen-rise { animation: rhizen-rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .rhizen-rise-1 { animation-delay: 0.06s; }
        .rhizen-rise-2 { animation-delay: 0.14s; }
        .rhizen-rise-3 { animation-delay: 0.22s; }
        .rhizen-rise-4 { animation-delay: 0.30s; }
        input:-webkit-autofill, input:-webkit-autofill:hover, input:-webkit-autofill:focus {
          -webkit-text-fill-color: var(--text);
          -webkit-box-shadow: 0 0 0px 1000px var(--bg) inset;
          transition: background-color 9999s ease-in-out 0s;
          caret-color: var(--text);
        }
        @media (prefers-reduced-motion: reduce) { .rhizen-root, .rhizen-rise { animation: none; } .rhizen-root { stroke-dashoffset: 0; } }
      `}</style>

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 55% 45% at 12% 15%, rgba(47,107,79,0.10) 0%, transparent 60%), " +
            "radial-gradient(ellipse 45% 55% at 88% 85%, rgba(47,107,79,0.08) 0%, transparent 60%)",
        }}
      />

      <div className="relative z-10 w-full max-w-5xl rounded-[32px] overflow-hidden border border-border bg-surface shadow-[0_30px_80px_-30px_rgba(0,0,0,0.25)] dark:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] min-h-[700px]">
        {/* LEFT: Brand pane */}
        <section className="relative overflow-hidden hidden lg:flex flex-col justify-between p-10 text-sidebar-text">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/login-bg.jpg')" }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(155deg, rgba(6,14,10,0.94) 0%, rgba(12,28,20,0.86) 48%, rgba(18,36,26,0.80) 100%)",
            }}
            aria-hidden="true"
          />
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 400 700"
            preserveAspectRatio="xMidYMax slice"
            fill="none"
            strokeLinecap="round"
          >
            {ROOTS.map((r, i) => (
              <path
                key={i}
                d={r.d}
                pathLength={1}
                strokeWidth={r.w}
                stroke="#2F6B4F"
                strokeOpacity={i === 0 ? 0.85 : 0.55}
                className="rhizen-root"
                style={{ animationDelay: `${r.delay}s` }}
              />
            ))}
          </svg>

          <div className="relative z-10 flex flex-col justify-between h-full">
            <div className="flex items-center gap-3.5 rhizen-rise rhizen-rise-1">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.06] border border-white/10 grid place-items-center backdrop-blur-sm shrink-0">
                <img src="/logo-dark.svg" alt="" aria-hidden="true" className="h-10 w-auto" />
              </div>
              <div>
                <div className="text-[26px] font-extrabold tracking-[0.14em] text-white leading-none">
                  RHIZEN
                </div>
                <div className="text-xs text-sidebar-muted mt-1.5 tracking-wide">
                  Intelligence for Growing Better
                </div>
              </div>
            </div>

            <div className="space-y-4 max-w-[420px] rhizen-rise rhizen-rise-2">
              <h2 className="text-[40px] xl:text-[44px] font-semibold leading-[1.05] tracking-tight text-white">
                Grow with <br /> confidence.
              </h2>
              <p className="text-sm xl:text-[15px] text-sidebar-muted leading-relaxed">
                Create your account and start identifying crops, detecting
                diseases, and tracking your field history.
              </p>
            </div>

            <div className="space-y-6 rhizen-rise rhizen-rise-3">
              <div className="grid grid-cols-3 gap-2">
                <FeaturePill icon={<Sprout className="w-4 h-4" />} title="Identify crops" />
                <FeaturePill icon={<ShieldCheck className="w-4 h-4" />} title="Spot diseases" />
                <FeaturePill icon={<Activity className="w-4 h-4" />} title="Track history" />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/10 text-[11px] text-sidebar-muted">
                <span className="w-4 h-4 rounded-full bg-success/20 text-success grid place-items-center shrink-0">
                  <ShieldCheck className="w-2.5 h-2.5" />
                </span>
                Trusted · Simple · For a Greener Kenya
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: Register form pane */}
        <section className="relative flex flex-col justify-center p-6 sm:p-8 lg:p-10">
          <div className="absolute top-5 right-5 z-20">
            <ThemeToggle />
          </div>

          <form onSubmit={submit} className="w-full max-w-sm mx-auto space-y-5" aria-busy={loading}>
            {/* Mobile brand */}
            <div className="lg:hidden flex items-center gap-3 rhizen-rise rhizen-rise-1 pr-16">
              <div className="w-11 h-11 rounded-xl bg-bg border border-border grid place-items-center shrink-0">
                <img
                  src="/logo-light.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-7 w-auto dark:hidden"
                />
                <img
                  src="/logo-dark.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-7 w-auto hidden dark:block"
                />
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-[0.14em] text-text leading-none">
                  RHIZEN
                </div>
                <div className="text-[11px] text-text-muted mt-1">
                  Intelligence for Growing Better
                </div>
              </div>
            </div>

            {/* Welcome pill */}
            <div className="rhizen-rise rhizen-rise-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/25 text-xs text-primary font-medium">
                <UserPlus className="w-3 h-3" />
                Create account
              </div>
            </div>

            {/* Header */}
            <div className="rhizen-rise rhizen-rise-1">
              <h1 className="text-[30px] sm:text-[32px] font-semibold tracking-tight leading-tight">
                Join RHIZEN.
              </h1>
              <p className="text-sm text-text-muted mt-2">
                First and last name are required. Username is optional.
              </p>
            </div>

            {/* Error banner */}
            <div aria-live="polite">
              {err && (
                <div
                  role="alert"
                  className="text-sm text-error bg-error/10 border border-error/30 rounded-xl px-3.5 py-2.5 rhizen-rise"
                >
                  {err}
                </div>
              )}
            </div>

            {/* Fields */}
            <div className="space-y-3 rhizen-rise rhizen-rise-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="firstName"
                    className="block text-xs font-medium text-text-muted mb-1.5"
                  >
                    First name
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                    <input
                      id="firstName"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Jane"
                      required
                      autoComplete="given-name"
                      className={inputBase}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="lastName"
                    className="block text-xs font-medium text-text-muted mb-1.5"
                  >
                    Last name
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                    <input
                      id="lastName"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Doe"
                      required
                      autoComplete="family-name"
                      className={inputBase}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={inputBase}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  Username <span className="text-text-muted/60">(optional)</span>
                </label>
                <div className="relative">
                  <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                  <input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Defaults to your email"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={inputBase}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={trackCapsLock}
                    onKeyDown={trackCapsLock}
                    onBlur={() => setCapsLock(false)}
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className={`${inputBase} pr-20`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-1 text-xs text-text-muted hover:text-text rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {capsLock && (
                  <p className="text-xs text-warning mt-1.5">Caps Lock is on.</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password2"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                  <input
                    id="password2"
                    type={showPassword ? "text" : "password"}
                    value={password2}
                    onChange={(e) => setPassword2(e.target.value)}
                    placeholder="Repeat your password"
                    required
                    autoComplete="new-password"
                    className={inputBase}
                  />
                </div>
              </div>
            </div>

            {/* Submit */}
            <div className="rhizen-rise rhizen-rise-3 pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                {loading ? (
                  "Creating account…"
                ) : (
                  <>
                    <span>Create account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {/* Sign in link */}
            <div className="rhizen-rise rhizen-rise-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs text-text-muted whitespace-nowrap">
                Already have an account?{" "}
                <Link to="/login" className="text-primary font-medium hover:underline">
                  Sign in
                </Link>
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            {/* Legal */}
            <div className="rhizen-rise rhizen-rise-4 flex items-start justify-center gap-2 text-xs text-text-muted leading-relaxed">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                By continuing you agree to our{" "}
                <Link to="/terms" className="text-primary underline hover:no-underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link to="/privacy" className="text-primary underline hover:no-underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

function FeaturePill({
  icon,
  title,
}: {
  icon: ReactNode;
  title: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="w-9 h-9 rounded-full bg-success/15 border border-success/25 text-success grid place-items-center">
        {icon}
      </div>
      <div className="text-[11px] font-medium text-white/85 leading-tight">
        {title}
      </div>
    </div>
  );
}