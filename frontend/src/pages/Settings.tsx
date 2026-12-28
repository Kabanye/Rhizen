import { useState, useEffect, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Bell,
  ArrowLeft,
  Info,
  Lock,
  Trash2,
  Sparkles,
  X,
  Loader2,
} from "lucide-react";
import api from "../lib/api";
import ErrorBanner from "../components/ui/ErrorBanner";
import { useToast } from "../components/ui/Toast";
import { useResource } from "../lib/useResource";

type ApiError = { response?: { status?: number; data?: Record<string, unknown> } };

type NotificationPrefs = {
  analysis_complete: boolean;
  analysis_failed: boolean;
  analysis_inconclusive: boolean;
  password_changed: boolean;
  profile_updated: boolean;
};

function pickError(e: ApiError, fallback: string): string {
  const status = e?.response?.status;
  if (status === undefined) return "Can't reach the server. Check your connection.";
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  const body = e?.response?.data;
  if (body && typeof body === "object") {
    const key = Object.keys(body)[0];
    const v = (body as Record<string, unknown>)[key];
    return Array.isArray(v) ? String(v[0]) : `${key}: ${String(v)}`;
  }
  return fallback;
}

function passwordScore(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  score = Math.min(score, 4);
  const map = [
    { label: "Too short", color: "bg-error" },
    { label: "Weak", color: "bg-error" },
    { label: "Fair", color: "bg-warning" },
    { label: "Good", color: "bg-accent" },
    { label: "Strong", color: "bg-success" },
  ];
  return { score, ...map[score] };
}

const PREF_LABELS: Record<keyof NotificationPrefs, { title: string; hint: string }> = {
  analysis_complete: {
    title: "Analysis complete",
    hint: "When a scan finishes successfully.",
  },
  analysis_failed: {
    title: "Analysis failed",
    hint: "When a scan could not be completed.",
  },
  analysis_inconclusive: {
    title: "Analysis inconclusive",
    hint: "When the scan can't be confidently classified.",
  },
  password_changed: {
    title: "Password changed",
    hint: "Security alert when your password is updated.",
  },
  profile_updated: {
    title: "Profile updated",
    hint: "When your email, username, or name changes.",
  },
};

export default function Settings() {
  // ── Password change ──
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<{ next?: string; confirm?: string }>({});
  const [ok, setOk] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!ok) return;
    const t = setTimeout(() => setOk(false), 4000);
    return () => clearTimeout(t);
  }, [ok]);

  const strength = passwordScore(next);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(false);
    setFieldErr({});

    const errs: { next?: string; confirm?: string } = {};
    if (next.length < 8) errs.next = "Password must be at least 8 characters.";
    if (next !== confirm) errs.confirm = "Passwords do not match.";
    if (Object.keys(errs).length > 0) {
      setFieldErr(errs);
      const firstMsg = errs.next ?? errs.confirm ?? "Check the password fields";
      toast.warning(firstMsg, "Check your password");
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
      toast.success("Password updated", "You'll stay signed in");
    } catch (e: unknown) {
      const msg = pickError(e as ApiError, "Could not update password.");
      setErr(msg);
      toast.error(msg, "Password change failed");
    } finally {
      setBusy(false);
    }
  }

  // ── Notification preferences (in-app only) ──
  const {
    data: prefsRaw,
    loading: prefsLoading,
    error: prefsError,
    retry: prefsRetry,
  } = useResource<NotificationPrefs>(
    () => api.get("/auth/notification-prefs/").then((r) => r.data),
    []
  );

  // Local mirror — updates immediately on toggle, synced from GET when loaded
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  useEffect(() => {
    if (prefsRaw) setPrefs(prefsRaw);
  }, [prefsRaw]);

  const [savingPref, setSavingPref] = useState<keyof NotificationPrefs | null>(null);

  async function togglePref(key: keyof NotificationPrefs) {
    if (!prefs || savingPref) return;
    const prevVal = prefs[key];
    const nextVal = !prevVal;

    setSavingPref(key);
    setPrefs((p) => (p ? { ...p, [key]: nextVal } : p));

    try {
      const { data } = await api.patch<NotificationPrefs>(
        "/auth/notification-prefs/",
        { [key]: nextVal }
      );
      if (data && typeof data === "object" && key in data) {
        setPrefs(data);
      }
      toast.success(
        `${PREF_LABELS[key].title} ${nextVal ? "enabled" : "disabled"}`,
        "Notifications"
      );
    } catch (e: unknown) {
      setPrefs((p) => (p ? { ...p, [key]: prevVal } : p));
      toast.error(
        pickError(e as ApiError, "Could not save preference"),
        "Notifications"
      );
    } finally {
      setSavingPref(null);
    }
  }

  // ── Delete account ──
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  function closeDelete() {
    if (deleteBusy) return;
    setDeleteOpen(false);
    setDeleteConfirm("");
    setDeleteErr(null);
  }

  async function submitDelete(e: FormEvent) {
    e.preventDefault();
    setDeleteErr(null);
    if (!deleteConfirm.trim()) {
      setDeleteErr("Type your username or email to confirm.");
      return;
    }
    setDeleteBusy(true);
    try {
      await api.delete("/auth/account/", {
        data: { confirm: deleteConfirm.trim() },
      });
      localStorage.removeItem("rhizen_access");
      localStorage.removeItem("rhizen_refresh");
      toast.success("Account deactivated", "You've been signed out");
      window.location.assign("/login");
    } catch (e: unknown) {
      const msg = pickError(e as ApiError, "Could not delete account.");
      setDeleteErr(msg);
      toast.error(msg, "Delete failed");
    } finally {
      setDeleteBusy(false);
    }
  }

  // Esc closes the delete modal
  useEffect(() => {
    if (!deleteOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeDelete();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteOpen, deleteBusy]);

  const inputCls =
    "w-full pl-10 pr-10 py-2.5 rounded-xl border border-border bg-bg text-text text-sm " +
    "placeholder:text-text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all " +
    "aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/20";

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
            Manage your password, in-app notifications, and account.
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

      {/* ── Security section ── */}
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted font-medium mb-2">
          <ShieldCheck className="w-3.5 h-3.5 text-primary" />
          Security
        </div>

        <section className="rounded-2xl border border-border bg-surface overflow-hidden">
          <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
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

          <form onSubmit={submitPassword} className="p-6 space-y-5">
            {ok && (
              <div
                role="status"
                className="flex items-start gap-2.5 text-sm text-success bg-success/10 border border-success/30 rounded-xl px-3.5 py-2.5"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Password updated successfully.</span>
              </div>
            )}

            {err && <ErrorBanner title="Password change failed" message={err} />}

            <div>
              <label
                htmlFor="current"
                className="block text-xs font-medium text-text-muted mb-1.5"
              >
                Current password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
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
                <label
                  htmlFor="next"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  New password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                  <input
                    id="next"
                    type={show ? "text" : "password"}
                    value={next}
                    onChange={(e) => {
                      setNext(e.target.value);
                      if (fieldErr.next)
                        setFieldErr((f) => ({ ...f, next: undefined }));
                    }}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    aria-invalid={!!fieldErr.next}
                    className={inputCls}
                  />
                </div>

                {next.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            i < strength.score ? strength.color : "bg-surface-2"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-[11px] text-text-muted flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>
                        Strength:{" "}
                        <span className="text-text font-medium">
                          {strength.label}
                        </span>
                      </span>
                    </div>
                  </div>
                )}

                {fieldErr.next && (
                  <p className="text-xs text-error mt-1.5">{fieldErr.next}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirm"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                  <input
                    id="confirm"
                    type={show ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      if (fieldErr.confirm)
                        setFieldErr((f) => ({ ...f, confirm: undefined }));
                    }}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    aria-invalid={!!fieldErr.confirm}
                    className={inputCls}
                  />
                </div>
                {fieldErr.confirm && (
                  <p className="text-xs text-error mt-1.5">{fieldErr.confirm}</p>
                )}
                {!fieldErr.confirm && confirm.length > 0 && next === confirm && (
                  <p className="text-xs text-success mt-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Passwords match
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-pressed={show}
                className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-md px-1.5 py-1"
              >
                {show ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                {show ? "Hide passwords" : "Show passwords"}
              </button>

              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                {busy ? "Updating…" : "Update password"}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* ── In-app notifications ── */}
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted font-medium mb-2">
          <Bell className="w-3.5 h-3.5 text-primary" />
          In-app notifications
        </div>

        <section className="rounded-2xl border border-border bg-surface overflow-hidden">
          <header className="px-6 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary grid place-items-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold">What appears in your bell</h2>
                <p className="text-xs text-text-muted mt-0.5">
                  In-app only — nothing is sent by email.
                </p>
              </div>
            </div>
          </header>

          {prefsError && (
            <div className="p-4">
              <ErrorBanner
                title="Couldn't load notification preferences"
                message={prefsError}
                onRetry={prefsRetry}
              />
            </div>
          )}

          {prefsLoading && !prefsError && !prefs && (
            <div className="p-6 space-y-3 animate-pulse">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 bg-surface-2 rounded w-1/3" />
                    <div className="h-3 bg-surface-2 rounded w-1/2" />
                  </div>
                  <div className="w-10 h-6 rounded-full bg-surface-2" />
                </div>
              ))}
            </div>
          )}

          {!prefsError && prefs && (
            <ul className="divide-y divide-border">
              {(Object.keys(PREF_LABELS) as (keyof NotificationPrefs)[]).map((key) => {
                const value = prefs[key];
                const saving = savingPref === key;
                return (
                  <li
                    key={key}
                    className="px-6 py-4 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text">
                        {PREF_LABELS[key].title}
                      </div>
                      <div className="text-xs text-text-muted mt-0.5">
                        {PREF_LABELS[key].hint}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={value}
                      aria-label={PREF_LABELS[key].title}
                      disabled={saving}
                      onClick={() => togglePref(key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                        value ? "bg-primary" : "bg-surface-2 border border-border"
                      } ${saving ? "opacity-60 cursor-wait" : ""}`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          value ? "translate-x-5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ── Danger zone ── */}
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted font-medium mb-2">
          <AlertCircle className="w-3.5 h-3.5 text-error" />
          Danger zone
        </div>

        <section className="rounded-2xl border border-error/30 bg-surface overflow-hidden">
          <header className="px-6 py-4 border-b border-error/20">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-error/10 text-error grid place-items-center">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-error">Delete account</h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Deactivate your account and sign out immediately.
                </p>
              </div>
            </div>
          </header>
          <div className="p-6 flex items-start justify-between gap-3 flex-wrap">
            <p className="text-sm text-text-muted max-w-md leading-relaxed">
              Your account will be deactivated immediately and you'll be signed out.
              Your analyses remain in the database and can be recovered by an
              administrator if needed.
            </p>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="px-4 py-2 rounded-lg border border-error/40 text-error text-sm font-medium hover:bg-error/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/40"
            >
              Delete account
            </button>
          </div>
        </section>
      </div>

      {/* Footer note */}
      <div className="flex items-start gap-2 text-xs text-text-muted">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>
          Looking for your name, email, or avatar?{" "}
          <Link to="/profile" className="text-primary underline hover:no-underline">
            Go to Profile
          </Link>
          .
        </span>
      </div>

      {/* ── Delete confirmation modal ── */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <button
            type="button"
            aria-label="Close"
            onClick={closeDelete}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <form
            onSubmit={submitDelete}
            className="relative w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-border flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-error/10 text-error grid place-items-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="delete-modal-title" className="text-sm font-semibold text-text">
                  Delete your account?
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  This can't be undone from your side. To confirm, type your
                  username or email below.
                </p>
              </div>
              <button
                type="button"
                onClick={closeDelete}
                disabled={deleteBusy}
                aria-label="Close"
                className="w-8 h-8 rounded-lg grid place-items-center text-text-muted hover:text-text hover:bg-surface-2 transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {deleteErr && (
                <ErrorBanner title="Delete failed" message={deleteErr} />
              )}

              <div>
                <label
                  htmlFor="delete-confirm"
                  className="block text-xs font-medium text-text-muted mb-1.5"
                >
                  Username or email
                </label>
                <input
                  id="delete-confirm"
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  disabled={deleteBusy}
                  placeholder="Type your username or email"
                  autoComplete="off"
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-bg text-text text-sm placeholder:text-text-muted/60 focus:border-error focus:ring-2 focus:ring-error/20 outline-none transition-all disabled:opacity-60"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-border flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeDelete}
                disabled={deleteBusy}
                className="px-4 py-2 rounded-lg border border-border text-text text-sm font-medium hover:bg-surface-2 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleteBusy || !deleteConfirm.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-error hover:bg-error/90 text-white text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {deleteBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete account
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}