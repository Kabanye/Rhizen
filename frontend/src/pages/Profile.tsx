import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  User as UserIcon,
  Mail,
  AtSign,
  Pencil,
  Check,
  X,
  History as HistoryIcon,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ScanLine,
  Clock,
} from "lucide-react";
import api from "../lib/api";

type Me = {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
};

type AuditEntry = {
  id: number;
  action: string;
  description: string;
  ip_address: string | null;
  created_at: string;
  metadata?: Record<string, unknown>;
};

/* Colored dot per action — matches timeline style */
const ACTION_DOT: Record<string, string> = {
  login: "bg-primary",
  register: "bg-primary",
  profile_update: "bg-primary",
  password_change: "bg-warning",
  analysis_create: "bg-success",
  analysis_delete: "bg-error",
};

function dotFor(action: string): string {
  return ACTION_DOT[action] ?? "bg-text-muted";
}

/* Human sentence for each action */
function sentenceFor(a: AuditEntry): string {
  switch (a.action) {
    case "login":
      return "Signed in";
    case "register":
      return "Account created";
    case "profile_update":
      return "Updated profile details";
    case "password_change":
      return "Changed password";
    case "analysis_create": {
      const label =
        (a.metadata as { predicted_label?: string } | undefined)?.predicted_label ||
        a.description ||
        "analysis";
      return `Ran analysis — ${label}`;
    }
    case "analysis_delete":
      return "Deleted an analysis";
    default:
      return a.description || a.action.replace(/_/g, " ");
  }
}

function contextFor(a: AuditEntry): string {
  if (a.action === "login") return a.ip_address ? `Signed in from ${a.ip_address}` : "New session";
  if (a.action === "register") return a.description || "Welcome to RHIZEN";
  if (a.action === "profile_update") return "Name and profile details updated";
  if (a.action === "password_change") return "Account password changed";
  if (a.action === "analysis_create") {
    const meta = (a.metadata || {}) as { analysis_id?: number; status?: string };
    const parts = [];
    if (meta.analysis_id) parts.push(`Analysis #${meta.analysis_id}`);
    if (meta.status) parts.push(meta.status);
    return parts.join(" · ") || a.description;
  }
  if (a.action === "analysis_delete") {
    const meta = (a.metadata || {}) as { analysis_id?: number };
    return meta.analysis_id ? `Analysis #${meta.analysis_id} removed` : a.description;
  }
  return a.description;
}

function relativeTime(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Profile() {
  const [me, setMe] = useState<Me | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [auditLoading, setAuditLoading] = useState(true);

  // Editing state
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api
      .get("/auth/me/")
      .then((r) => {
        setMe(r.data);
        setFirstName(r.data.first_name || "");
        setLastName(r.data.last_name || "");
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    api
      .get("/audit/me/")
      .then((r) => setAudit(r.data.results ?? r.data))
      .catch(() => setAudit([]))
      .finally(() => setAuditLoading(false));
  }, []);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaved(false);
    setSaving(true);
    try {
      const { data } = await api.patch("/auth/me/", {
        first_name: firstName,
        last_name: lastName,
      });
      setMe(data);
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      api.get("/audit/me/").then((r) => setAudit(r.data.results ?? r.data)).catch(() => {});
    } catch (e: any) {
      const body = e?.response?.data;
      if (body && typeof body === "object") {
        const k = Object.keys(body)[0];
        setErr(`${k}: ${Array.isArray(body[k]) ? body[k][0] : body[k]}`);
      } else {
        setErr("Could not save changes.");
      }
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setEditing(false);
    setErr(null);
    setFirstName(me?.first_name || "");
    setLastName(me?.last_name || "");
  }

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-border bg-bg text-text text-sm " +
    "focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all";

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted font-medium mb-2">
            <UserIcon className="w-3.5 h-3.5 text-primary" />
            Profile
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Your account</h1>
          <p className="text-sm text-text-muted mt-1">
            Manage your details and review your activity.
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm"
        >
          <KeyRound className="w-4 h-4" />
          Settings
        </Link>
      </div>

      {/* Profile card */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary text-white grid place-items-center text-lg font-semibold">
              {(me?.first_name?.[0] || me?.username?.[0] || "R").toUpperCase()}
            </div>
            <div>
              <div className="text-sm font-semibold">
                {loading
                  ? "Loading…"
                  : `${me?.first_name || ""} ${me?.last_name || ""}`.trim() || "—"}
              </div>
              <div className="text-xs text-text-muted">{me?.email || ""}</div>
            </div>
          </div>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-primary text-sm text-text transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
          )}
        </header>

        <div className="p-6">
          {saved && (
            <div
              role="status"
              className="flex items-start gap-2.5 text-sm text-success bg-success/10 border border-success/30 rounded-xl px-3.5 py-2.5 mb-4"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>Profile updated.</span>
            </div>
          )}
          {err && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-sm text-error bg-error/10 border border-error/30 rounded-xl px-3.5 py-2.5 mb-4"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          {!editing ? (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <dt className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  First name
                </dt>
                <dd className="text-sm text-text">{me?.first_name || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  Last name
                </dt>
                <dd className="text-sm text-text">{me?.last_name || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  Email
                </dt>
                <dd className="text-sm text-text flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-text-muted" />
                  {me?.email || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  Username
                </dt>
                <dd className="text-sm text-text flex items-center gap-2">
                  <AtSign className="w-3.5 h-3.5 text-text-muted" />
                  {me?.username || "—"}
                </dd>
              </div>
            </dl>
          ) : (
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="first_name"
                    className="block text-xs font-medium text-text-muted mb-1.5"
                  >
                    First name
                  </label>
                  <input
                    id="first_name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    className={inputCls}
                  />
                </div>
                <div>
                  <label
                    htmlFor="last_name"
                    className="block text-xs font-medium text-text-muted mb-1.5"
                  >
                    Last name
                  </label>
                  <input
                    id="last_name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="text-xs text-text-muted">
                Email and username can't be changed here.
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:border-primary text-sm text-text-muted hover:text-text transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-60 transition-colors shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Activity log card — screenshot timeline style */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <HistoryIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Recent activity</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Your sign-ins, profile changes, and analyses.
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-text-muted px-2 py-1 rounded-full border border-border">
            <ShieldCheck className="w-3 h-3" />
            Your own log
          </span>
        </header>

        {auditLoading ? (
          <div className="p-6 space-y-4 animate-pulse">
            <div className="flex gap-3">
              <div className="w-2 h-2 rounded-full bg-surface-2 mt-1.5" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-surface-2 rounded w-2/3" />
                <div className="h-3 bg-surface-2 rounded w-1/3" />
              </div>
            </div>
            <div className="flex gap-3">
              <div className="w-2 h-2 rounded-full bg-surface-2 mt-1.5" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-surface-2 rounded w-1/2" />
                <div className="h-3 bg-surface-2 rounded w-1/4" />
              </div>
            </div>
          </div>
        ) : audit.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Clock className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-50" />
            <p className="text-sm text-text-muted">
              No activity yet. Sign-ins and analyses will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border max-h-[520px] overflow-y-auto">
            {audit.map((a) => (
              <li key={a.id} className="px-6 py-3.5 flex items-start gap-3.5">
                {/* Colored dot */}
                <span className="pt-1.5 shrink-0">
                  <span className={`block w-2 h-2 rounded-full ${dotFor(a.action)}`} />
                </span>

                {/* Text block */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text leading-snug">
                    {sentenceFor(a)}
                  </p>
                  <p className="text-xs text-text-muted mt-0.5 truncate">
                    {contextFor(a)}
                    <span className="text-border mx-1.5">·</span>
                    <span>{relativeTime(a.created_at)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quick link */}
      <div className="flex items-center gap-2 text-xs text-text-muted">
        <ScanLine className="w-3.5 h-3.5" />
        <span>
          Want your full analysis history?{" "}
          <Link to="/history" className="text-primary underline hover:no-underline">
            Go to History
          </Link>
          .
        </span>
      </div>
    </div>
  );
}