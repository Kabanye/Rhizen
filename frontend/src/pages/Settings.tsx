import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Bell,
  BellOff,
  ArrowLeft,
  Info,
} from "lucide-react";
import api from "../lib/api";

type ApiError = { response?: { status?: number; data?: Record<string, unknown> } };

function pickError(e: ApiError, fallback: string): string {
  const status = e?.response?.status;
  if (status === undefined) return "Can't reach the server. Check your connection.";
  const body = e?.response?.data;
  if (body && typeof body === "object") {
    const key = Object.keys(body)[0];
    const v = (body as Record<string, unknown>)[key];
    return Array.isArray(v) ? String(v[0]) : `${key}: ${String(v)}`;
  }
  return fallback;
}

export default function Settings() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(false);

    if (next !== confirm) {
      setErr("New password and confirmation do not match.");
      return;
    }
    if (next.length < 8) {
      setErr("Password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      await api.post("/auth/change-password/", {
        current_password: current,
        new_password: next,
        confirm_password: confirm,
      });
      setOk(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (e: unknown) {
      setErr(pickError(e as ApiError, "Could not update password."));
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full pl-10 pr-10 py-2.5 rounded-xl border border-border bg-bg text-text text-sm " +
    "placeholder:text-text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all";

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted font-medium mb-2">
            <KeyRound className="w-3.5 h-3.5 text-primary" />
            Settings
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Account settings</h1>
          <p className="text-sm text-text-muted mt-1">
            Manage your password and notification preferences.
          </p>
        </div>
        <Link
          to="/profile"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border hover:border-primary bg-surface text-text text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to profile
        </Link>
      </div>

      {/* Reset password card */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Change password</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Use at least 8 characters. You'll stay signed in.
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-text-muted px-2 py-1 rounded-full border border-border">
            <ShieldCheck className="w-3 h-3" />
            Encrypted in transit
          </span>
        </header>

        <form onSubmit={submitPassword} className="p-6 space-y-4">
          {ok && (
            <div
              role="status"
              className="flex items-start gap-2.5 text-sm text-success bg-success/10 border border-success/30 rounded-xl px-3.5 py-2.5"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>Password updated successfully.</span>
            </div>
          )}

          {err && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-sm text-error bg-error/10 border border-error/30 rounded-xl px-3.5 py-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          <div>
            <label htmlFor="current" className="block text-xs font-medium text-text-muted mb-1.5">
              Current password
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
              <input
                id="current"
                type={show ? "text" : "password"}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                placeholder="Your current password"
                autoComplete="current-password"
                required
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="next" className="block text-xs font-medium text-text-muted mb-1.5">
                New password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                <input
                  id="next"
                  type={show ? "text" : "password"}
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label htmlFor="confirm" className="block text-xs font-medium text-text-muted mb-1.5">
                Confirm new password
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                <input
                  id="confirm"
                  type={show ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat new password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors"
              aria-pressed={show}
            >
              {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {show ? "Hide passwords" : "Show passwords"}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {busy ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </section>

      {/* Notifications — placeholder */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-surface-2 text-text-muted grid place-items-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Notifications</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Scan results, account alerts, and reminders.
              </p>
            </div>
          </div>
          <span className="text-[11px] uppercase tracking-wider text-text-muted px-2 py-1 rounded-full border border-border">
            Coming soon
          </span>
        </header>
        <div className="p-6 flex items-start gap-3 text-sm text-text-muted">
          <BellOff className="w-4 h-4 mt-0.5 shrink-0" />
          <p>
            Notifications aren't wired yet. Once the notification system is in
            place, you'll be able to choose which events to be alerted about —
            completed analyses, failed scans, password changes, and more.
          </p>
        </div>
      </section>

      {/* Footer note */}
      <div className="flex items-start gap-2 text-xs text-text-muted">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>
          Looking for your name, email, or activity history?{" "}
          <Link to="/profile" className="text-primary underline hover:no-underline">
            Go to Profile
          </Link>
          .
        </span>
      </div>
    </div>
  );
}