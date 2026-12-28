import { useEffect, useRef, useState, type FormEvent } from "react";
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
  CheckCircle2,
  ScanLine,
  Clock,
  Camera,
  Trash2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import api from "../lib/api";
import { useResource } from "../lib/useResource";
import ErrorBanner from "../components/ui/ErrorBanner";
import { useToast } from "../components/ui/Toast";

type Me = {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  avatar?: string | null;
  avatar_url?: string | null;
};

type AuditEntry = {
  id: number;
  action: string;
  description: string;
  ip_address: string | null;
  created_at: string;
  metadata?: Record<string, unknown>;
};

type Availability = {
  email_taken?: boolean;
  username_taken?: boolean;
};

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
  if (a.action === "login")
    return a.ip_address ? `Signed in from ${a.ip_address}` : "New session";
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

type ApiError = {
  name?: string;
  code?: string;
  message?: string;
  response?: { status?: number; data?: Record<string, unknown> };
};

function pickError(e: unknown, fallback: string): string {
  const anyE = e as ApiError;

  if (anyE?.name === "CanceledError" || anyE?.code === "ERR_CANCELED") {
    return "";
  }

  const status = anyE?.response?.status;
  if (status === undefined) {
    const msg = (anyE?.message || "").toLowerCase();
    if (msg.includes("network")) {
      return "Can't reach the server. Check your connection.";
    }
    return fallback;
  }

  if (status === 429) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  const body = anyE?.response?.data;
  if (body && typeof body === "object") {
    const key = Object.keys(body)[0];
    const v = (body as Record<string, unknown>)[key];
    return Array.isArray(v) ? String(v[0]) : `${key}: ${String(v)}`;
  }
  return fallback;
}

function initialsOf(me: Me | null): string {
  if (!me) return "R";
  const source = me.full_name || me.first_name || me.username || me.email || "R";
  const words = source.trim().split(/\s+/).slice(0, 2);
  return words.map((w) => w[0]?.toUpperCase() ?? "").join("") || "R";
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

const USERNAME_RE = /^[A-Za-z0-9_.-]{3,}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AvailabilityState = "idle" | "checking" | "available" | "taken" | "error";

function AvailabilityHint({
  state,
  kind,
}: {
  state: AvailabilityState;
  kind: "email" | "username";
}) {
  if (state === "idle") return null;
  if (state === "checking") {
    return (
      <p className="text-xs text-text-muted mt-1.5 flex items-center gap-1">
        <Loader2 className="w-3 h-3 animate-spin" />
        Checking {kind}…
      </p>
    );
  }
  if (state === "available") {
    return (
      <p className="text-xs text-success mt-1.5 flex items-center gap-1">
        <CheckCircle2 className="w-3 h-3" />
        {kind === "email" ? "Email is available" : "Username is available"}
      </p>
    );
  }
  if (state === "taken") {
    return (
      <p className="text-xs text-error mt-1.5 flex items-center gap-1">
        <AlertCircle className="w-3 h-3" />
        {kind === "email" ? "That email is already in use" : "That username is already taken"}
      </p>
    );
  }
  return (
    <p className="text-xs text-warning mt-1.5 flex items-center gap-1">
      <AlertCircle className="w-3 h-3" />
      Couldn't check — will validate on save
    </p>
  );
}

export default function Profile() {
  const toast = useToast();

  // ── GET profile ──
  const {
    data: me,
    loading: profileLoading,
    error: profileError,
    retry: reloadProfile,
    setData: setMe,
  } = useResource<Me>(
    () => api.get("/auth/me/").then((r) => r.data),
    []
  );

  // ── GET audit ──
  const {
    data: auditRaw,
    loading: auditLoading,
    error: auditError,
    retry: reloadAudit,
  } = useResource<AuditEntry[]>(
    () => api.get("/audit/me/").then((r) => r.data.results ?? r.data),
    []
  );

  const audit = auditRaw ?? [];

  // ── Edit state ──
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // ── Availability state ──
  const [emailAvail, setEmailAvail] = useState<AvailabilityState>("idle");
  const [usernameAvail, setUsernameAvail] = useState<AvailabilityState>("idle");

  // ── Avatar state ──
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarRemove, setAvatarRemove] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarErr, setAvatarErr] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Seed edit fields from the fetched profile when not editing
  useEffect(() => {
    if (!me) return;
    if (editing) return;
    setFirstName(me.first_name || "");
    setLastName(me.last_name || "");
    setEmail(me.email || "");
    setUsername(me.username || "");
  }, [me, editing]);

  // Cleanup object URL on unmount / replace
  useEffect(() => {
    return () => {
      if (avatarPreview && avatarPreview.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  // ── Debounced availability check ──
  useEffect(() => {
    if (!editing || !me) return;

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedUsername = username.trim();

    const emailChanged = trimmedEmail !== (me.email || "").toLowerCase();
    const usernameChanged = trimmedUsername !== (me.username || "");

    if (emailChanged && !EMAIL_RE.test(trimmedEmail)) {
      setEmailAvail("idle");
    } else if (emailChanged && trimmedEmail) {
      setEmailAvail("checking");
    } else {
      setEmailAvail("idle");
    }

    if (usernameChanged && !USERNAME_RE.test(trimmedUsername)) {
      setUsernameAvail("idle");
    } else if (usernameChanged && trimmedUsername) {
      setUsernameAvail("checking");
    } else {
      setUsernameAvail("idle");
    }

    if (!emailChanged && !usernameChanged) return;

    const controller = new AbortController();
    let cancelled = false;

    const t = setTimeout(async () => {
      const params = new URLSearchParams();
      if (emailChanged && EMAIL_RE.test(trimmedEmail)) {
        params.set("email", trimmedEmail);
      }
      if (usernameChanged && USERNAME_RE.test(trimmedUsername)) {
        params.set("username", trimmedUsername);
      }
      if (!params.toString()) return;

      try {
        const { data } = await api.get<Availability>(
          `/auth/check-availability/?${params.toString()}`,
          { signal: controller.signal }
        );
        if (cancelled) return;
        if (emailChanged) {
          setEmailAvail(data.email_taken ? "taken" : "available");
        }
        if (usernameChanged) {
          setUsernameAvail(data.username_taken ? "taken" : "available");
        }
      } catch (e: unknown) {
        if (cancelled) return;
        const anyE = e as ApiError;
        if (anyE?.name === "CanceledError" || anyE?.code === "ERR_CANCELED") return;
        if (emailChanged) setEmailAvail("error");
        if (usernameChanged) setUsernameAvail("error");
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(t);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, username, editing, me]);

  // ── Avatar picking ──
  function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    setAvatarErr(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarErr("Only JPG, PNG, or WEBP images are allowed.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarErr("Image must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }
    if (avatarPreview && avatarPreview.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setAvatarRemove(false);
  }

  function clearAvatarPick() {
    if (avatarPreview && avatarPreview.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarFile(null);
    setAvatarPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // Safely push updated user data into useResource + notify Shell immediately
  function applyUpdatedMe(data: Me) {
    // Notify Shell to update its header/side-panel avatar, name, and email
    try {
      window.dispatchEvent(new CustomEvent("rhizen:me-updated", { detail: data }));
    } catch {
      /* ignore */
    }
    if (typeof setMe === "function") {
      try {
        setMe(() => data);
        return;
      } catch {
        /* fall through */
      }
    }
    try {
      reloadProfile?.();
    } catch {
      /* ignore */
    }
  }

  function safeReloadAudit() {
    try {
      reloadAudit?.();
    } catch {
      /* ignore */
    }
  }

  // ── Save profile (fields + avatar if picked/removed) ──
  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaved(false);

    const trimEmail = email.trim().toLowerCase();
    const trimUsername = username.trim();
    if (!EMAIL_RE.test(trimEmail)) {
      setErr("Enter a valid email address.");
      return;
    }
    if (!USERNAME_RE.test(trimUsername)) {
      setErr("Username must be at least 3 characters, letters/numbers/._- only.");
      return;
    }
    if (emailAvail === "taken") {
      setErr("That email is already in use.");
      return;
    }
    if (usernameAvail === "taken") {
      setErr("That username is already taken.");
      return;
    }

    setSaving(true);
    try {
      const form = new FormData();
      form.append("first_name", firstName);
      form.append("last_name", lastName);
      form.append("email", trimEmail);
      form.append("username", trimUsername);
      if (avatarFile) {
        form.append("avatar", avatarFile);
      } else if (avatarRemove) {
        form.append("avatar", "");
      }

      // Do NOT set Content-Type manually — axios adds the multipart boundary.
      const { data } = await api.patch<Me>("/auth/profile/", form);

      applyUpdatedMe(data);

      setEditing(false);
      setAvatarFile(null);
      setAvatarRemove(false);
      if (avatarPreview && avatarPreview.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
      setAvatarPreview(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast.success("Profile updated", "Changes saved");
      safeReloadAudit();
    } catch (e: unknown) {
      const msg = pickError(e, "Could not save changes.");
      if (!msg) return;
      setErr(msg);
      toast.error(msg, "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setEditing(false);
    setErr(null);
    clearAvatarPick();
    setAvatarRemove(false);
    setAvatarErr(null);
    setEmailAvail("idle");
    setUsernameAvail("idle");
    if (me) {
      setFirstName(me.first_name || "");
      setLastName(me.last_name || "");
      setEmail(me.email || "");
      setUsername(me.username || "");
    }
  }

  // ── Direct avatar upload (outside edit mode) ──
  async function quickAvatarUpload() {
    if (!avatarFile) return;
    setAvatarBusy(true);
    setAvatarErr(null);
    try {
      const form = new FormData();
      form.append("avatar", avatarFile);
      const { data } = await api.patch<Me>("/auth/profile/", form);
      applyUpdatedMe(data);
      clearAvatarPick();
      setAvatarRemove(false);
      toast.success("Avatar updated", "Looking good");
      safeReloadAudit();
    } catch (e: unknown) {
      const msg = pickError(e, "Could not upload avatar.");
      if (!msg) return;
      setAvatarErr(msg);
      toast.error(msg, "Upload failed");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function quickAvatarRemove() {
    setAvatarBusy(true);
    setAvatarErr(null);
    try {
      const form = new FormData();
      form.append("avatar", "");
      const { data } = await api.patch<Me>("/auth/profile/", form);
      applyUpdatedMe(data);
      setAvatarRemove(false);
      toast.success("Avatar removed", "Default initials shown");
      safeReloadAudit();
    } catch (e: unknown) {
      const msg = pickError(e, "Could not remove avatar.");
      if (!msg) return;
      setAvatarErr(msg);
      toast.error(msg, "Remove failed");
    } finally {
      setAvatarBusy(false);
    }
  }

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-border bg-bg text-text text-sm " +
    "focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all " +
    "aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/20";

  const headerAvatarSrc =
    avatarPreview ?? (avatarRemove ? null : me?.avatar_url ?? null);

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

      {profileError && (
        <ErrorBanner
          title="Couldn't load your profile"
          message={profileError}
          onRetry={reloadProfile}
          retrying={profileLoading}
        />
      )}

      {/* Profile card */}
      <section className="rounded-2xl border border-border bg-surface overflow-hidden">
        <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="relative group">
              {headerAvatarSrc ? (
                <img
                  src={headerAvatarSrc}
                  alt={`${me?.full_name || me?.username || "User"} avatar`}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-border"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-primary text-white grid place-items-center text-lg font-semibold">
                  {initialsOf(me)}
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Change avatar"
                disabled={avatarBusy}
                className="absolute inset-0 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity grid place-items-center disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPickAvatar}
              className="hidden"
            />

            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {profileLoading
                  ? "Loading…"
                  : me?.full_name ||
                    `${me?.first_name || ""} ${me?.last_name || ""}`.trim() ||
                    "—"}
              </div>
              <div className="text-xs text-text-muted truncate">
                {me?.email || ""}
              </div>
            </div>
          </div>

          {!editing && !profileError && (
            <div className="flex items-center gap-2">
              {avatarFile && (
                <button
                  type="button"
                  onClick={quickAvatarUpload}
                  disabled={avatarBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-medium transition-colors disabled:opacity-60"
                >
                  {avatarBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Save avatar
                </button>
              )}
              {avatarFile && (
                <button
                  type="button"
                  onClick={clearAvatarPick}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-primary text-xs text-text-muted hover:text-text transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Discard
                </button>
              )}
              {!avatarFile && me?.avatar_url && !avatarRemove && (
                <button
                  type="button"
                  onClick={quickAvatarRemove}
                  disabled={avatarBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-error text-xs text-text-muted hover:text-error transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove avatar
                </button>
              )}

              <button
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:border-primary text-sm text-text transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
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

          {avatarErr && (
            <div className="mb-4">
              <ErrorBanner title="Avatar update failed" message={avatarErr} />
            </div>
          )}

          {err && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-sm text-error bg-error/10 border border-error/30 rounded-xl px-3.5 py-2.5 mb-4"
            >
              <span>{err}</span>
            </div>
          )}

          {!profileError && (
            <>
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

                  <div className="grid sm:grid-cols-2 gap-4">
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
                          autoComplete="email"
                          required
                          aria-invalid={emailAvail === "taken"}
                          className={`${inputCls} pl-10`}
                        />
                      </div>
                      <AvailabilityHint state={emailAvail} kind="email" />
                    </div>
                    <div>
                      <label
                        htmlFor="username"
                        className="block text-xs font-medium text-text-muted mb-1.5"
                      >
                        Username
                      </label>
                      <div className="relative">
                        <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
                        <input
                          id="username"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          autoComplete="username"
                          minLength={3}
                          required
                          aria-invalid={usernameAvail === "taken"}
                          className={`${inputCls} pl-10`}
                        />
                      </div>
                      <AvailabilityHint state={usernameAvail} kind="username" />
                    </div>
                  </div>

                  <div className="text-xs text-text-muted">
                    Changes to email or username take effect immediately after saving.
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
                      disabled={
                        saving ||
                        emailAvail === "checking" ||
                        usernameAvail === "checking" ||
                        emailAvail === "taken" ||
                        usernameAvail === "taken"
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-sm"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </section>

      {/* Activity log card */}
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

        {auditError && (
          <div className="px-6 py-4">
            <ErrorBanner
              title="Couldn't load your activity"
              message={auditError}
              onRetry={reloadAudit}
              retrying={auditLoading}
            />
          </div>
        )}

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
        ) : auditError ? null : audit.length === 0 ? (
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
                <span className="pt-1.5 shrink-0">
                  <span className={`block w-2 h-2 rounded-full ${dotFor(a.action)}`} />
                </span>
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