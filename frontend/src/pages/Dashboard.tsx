import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ScanLine,
  Microscope,
  History as HistoryIcon,
  TrendingUp,
  Activity,
  ArrowRight,
  Calendar,
} from "lucide-react";
import api, { fixMediaUrl } from "../lib/api";
import ActivityFeed, { type AuditEntry } from "../components/ui/ActivityFeed";
import ErrorBanner from "../components/ui/ErrorBanner";
import { useResource } from "../lib/useResource";
import { useToast } from "../components/ui/Toast";

type Analysis = {
  id: number;
  analysis_type: "identify" | "detect";
  predicted_label: string;
  confidence_score: number | null;
  status: string;
  created_at: string;
  image_url?: string | null;
};

type Me = { first_name?: string; full_name?: string };

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function todayLabel(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function Dashboard() {
  const toast = useToast();

  const {
    data: items,
    loading,
    error,
    reload,
  } = useResource<Analysis[]>(
    () => api.get("/analyses/").then((r) => r.data.results ?? r.data),
    []
  );

  const { data: me } = useResource<Me>(
    () => api.get("/auth/me/").then((r) => r.data),
    []
  );

  const {
    data: audit,
    loading: auditLoading,
  } = useResource<AuditEntry[]>(
    () => api.get("/audit/me/").then((r) => r.data.results ?? r.data),
    []
  );

  // Welcome toast — shown once per browser session
  useEffect(() => {
    const welcomed = sessionStorage.getItem("rhizen_welcomed");
    if (!welcomed) {
      sessionStorage.setItem("rhizen_welcomed", "1");
      setTimeout(() => {
        toast.info(
          "Upload a crop photo to identify or check for disease",
          "Welcome to RHIZEN"
        );
      }, 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = items ?? [];
  const total = list.length;
  const identifyCount = list.filter((i) => i.analysis_type === "identify").length;
  const detectCount = list.filter((i) => i.analysis_type === "detect").length;
  const completed = list.filter((i) => i.status === "completed").length;
  const inconclusive = list.filter((i) => i.status === "inconclusive").length;
  const failed = list.filter((i) => i.status === "failed").length;
  const recent = list.slice(0, 5);

  const settled = completed + inconclusive + failed;
  const successRate = settled > 0 ? Math.round((completed / settled) * 100) : 0;

  const firstName = me?.first_name || me?.full_name?.split(" ")[0] || "";

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Greeting header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="text-sm text-text-muted mt-1 flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5" />
          {todayLabel()} · Your crop analyses and activity
        </p>
      </div>

      {/* Error state — the whole dashboard failed to load */}
      {error && (
        <ErrorBanner
          title="Couldn't load your dashboard"
          message={error}
          onRetry={reload}
          retrying={loading}
        />
      )}

      {/* Stats — hidden during error to avoid showing misleading 0s */}
      {!error && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            label="Total analyses"
            value={total}
            hint={
              total === 0
                ? "Upload your first image"
                : `${identifyCount} identify · ${detectCount} detect`
            }
            loading={loading}
            bar={total > 0 ? 100 : 0}
            barTone="primary"
          />
          <StatCard
            label="Completed"
            value={completed}
            hint={settled > 0 ? `${successRate}% of settled results` : "No results yet"}
            loading={loading}
            bar={settled > 0 ? successRate : 0}
            barTone="success"
          />
          <StatCard
            label="Needs attention"
            value={inconclusive + failed}
            hint={
              inconclusive + failed === 0
                ? "Nothing to review"
                : `${inconclusive} inconclusive · ${failed} failed`
            }
            loading={loading}
            bar={
              settled > 0
                ? Math.round(((inconclusive + failed) / settled) * 100)
                : 0
            }
            barTone="warning"
          />
        </div>
      )}

      {/* Quick actions — always available even when data errors */}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Quick actions</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Start a new analysis or review recent work
              </p>
            </div>
          </div>
          <Link
            to="/history"
            className="text-xs text-primary font-medium hover:underline"
          >
            View all history →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
          <QuickAction
            to="/identify"
            icon={<ScanLine className="w-5 h-5" />}
            title="Identify a crop"
            hint="Upload a photograph"
            tone="primary"
          />
          <QuickAction
            to="/detect"
            icon={<Microscope className="w-5 h-5" />}
            title="Detect disease"
            hint="Check for disease symptoms"
            tone="accent"
          />
          <QuickAction
            to="/history"
            icon={<HistoryIcon className="w-5 h-5" />}
            title="Review history"
            hint={`${total} record${total === 1 ? "" : "s"}`}
            tone="muted"
          />
        </div>
      </div>

      {/* Empty state — only when actually empty AND no error */}
      {!loading && !error && total === 0 && (
        <div className="rounded-2xl border border-border bg-surface p-8 relative overflow-hidden">
          <div
            className="absolute -top-16 -right-16 w-48 h-48 rounded-full opacity-[0.06]"
            style={{ background: "radial-gradient(circle, #2F6B4F 0%, transparent 70%)" }}
          />
          <div className="relative">
            <div className="text-xs uppercase tracking-[0.15em] text-primary font-medium mb-3">
              Get started
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Upload your first crop photograph.
            </h2>
            <p className="text-sm text-text-muted mt-2 max-w-md leading-relaxed">
              RHIZEN identifies the crop and checks it for disease from a single
              photograph. Every result shows how confident the AI is — and what
              to do next.
            </p>
            <div className="flex gap-3 mt-6">
              <Link
                to="/identify"
                className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm"
              >
                Identify a crop
              </Link>
              <Link
                to="/detect"
                className="px-4 py-2.5 rounded-lg border border-border hover:border-primary bg-bg text-text text-sm font-medium transition-colors"
              >
                Detect disease
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Recent analyses */}
      {!loading && !error && total > 0 && (
        <div className="rounded-2xl border border-border bg-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Recent analyses</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Your last {recent.length} of {total}
              </p>
            </div>
            <Link
              to="/history"
              className="text-xs text-primary font-medium hover:underline"
            >
              View all →
            </Link>
          </div>
          <ul className="divide-y divide-border">
            {recent.map((it) => {
              const thumb = fixMediaUrl(it.image_url);
              return (
                <li
                  key={it.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm hover:bg-surface-2/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        className="w-10 h-10 rounded-md object-cover border border-border shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-md bg-surface-2 border border-border shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-medium ${
                            it.analysis_type === "identify"
                              ? "bg-primary/10 text-primary"
                              : "bg-accent/15 text-accent"
                          }`}
                        >
                          {it.analysis_type}
                        </span>
                        <span className="truncate text-text font-medium">
                          {it.predicted_label || "—"}
                        </span>
                      </div>
                      <div className="text-xs text-text-muted mt-0.5">
                        {new Date(it.created_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-text-muted font-mono text-xs tabular-nums">
                      {it.confidence_score != null
                        ? `${(it.confidence_score * 100).toFixed(0)}%`
                        : "—"}
                    </span>
                    <StatusBadge status={it.status} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Recent activity */}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Recent activity</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Your sign-ins, profile changes, and scans
              </p>
            </div>
          </div>
          <Link
            to="/profile"
            className="text-xs text-primary font-medium hover:underline"
          >
            View all →
          </Link>
        </div>
        <ActivityFeed
          items={audit ?? []}
          loading={auditLoading}
          limit={6}
          emptyText={
            error
              ? "Activity unavailable — server unreachable."
              : "No activity yet. Sign-ins and scans will appear here."
          }
        />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  loading,
  bar,
  barTone,
}: {
  label: string;
  value: number;
  hint: string;
  loading: boolean;
  bar: number;
  barTone: "primary" | "success" | "warning";
}) {
  const barColor =
    barTone === "primary"
      ? "bg-primary"
      : barTone === "success"
      ? "bg-success"
      : "bg-warning";

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="text-xs uppercase tracking-wider text-text-muted font-medium">
        {label}
      </div>
      <div className="text-3xl font-semibold mt-2 font-mono tabular-nums">
        {loading ? "…" : value}
      </div>
      <div className="text-xs text-text-muted mt-1">{hint}</div>
      <div className="mt-4 h-1 rounded-full bg-surface-2 overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all`}
          style={{ width: `${Math.min(100, Math.max(0, bar))}%` }}
        />
      </div>
    </div>
  );
}

function QuickAction({
  to,
  icon,
  title,
  hint,
  tone,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  hint: string;
  tone: "primary" | "accent" | "muted";
}) {
  const toneCls =
    tone === "primary"
      ? "bg-primary/10 text-primary"
      : tone === "accent"
      ? "bg-accent/15 text-accent"
      : "bg-surface-2 text-text-muted";

  return (
    <Link
      to={to}
      className="p-5 flex items-center gap-3 hover:bg-surface-2/40 transition-colors group"
    >
      <span className={`w-10 h-10 rounded-lg grid place-items-center shrink-0 ${toneCls}`}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-text group-hover:text-primary transition-colors">
          {title}
        </div>
        <div className="text-xs text-text-muted mt-0.5">{hint}</div>
      </div>
      <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "completed"
      ? "bg-success/10 text-success"
      : status === "inconclusive"
      ? "bg-warning/10 text-warning"
      : status === "failed"
      ? "bg-error/10 text-error"
      : "bg-surface-2 text-text-muted";
  return (
    <span
      className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-medium ${cls}`}
    >
      {status}
    </span>
  );
}