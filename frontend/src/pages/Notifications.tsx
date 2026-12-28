import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  AlertCircle,
  Info,
  Trash2,
  Filter,
} from "lucide-react";
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  clearReadNotifications,
  type Notification,
} from "../lib/notifications";
import { useResource } from "../lib/useResource";
import ErrorBanner from "../components/ui/ErrorBanner";
import { useToast } from "../components/ui/Toast";

type Filter = "all" | "unread";

type NotificationsPayload = {
  items: Notification[];
  unread: number;
};

function relativeTime(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function kindIcon(kind: Notification["kind"]) {
  switch (kind) {
    case "analysis_failed":
      return <AlertCircle className="w-4 h-4 text-error" />;
    case "analysis_complete":
    case "analysis_inconclusive":
      return <Check className="w-4 h-4 text-success" />;
    case "password_changed":
      return <AlertCircle className="w-4 h-4 text-warning" />;
    case "account_created":
      return <CheckCheck className="w-4 h-4 text-primary" />;
    case "profile_updated":
      return <Check className="w-4 h-4 text-info" />;
    default:
      return <Info className="w-4 h-4 text-info" />;
  }
}

function kindLabel(kind: Notification["kind"]): string {
  switch (kind) {
    case "analysis_complete":
    case "analysis_inconclusive":
    case "analysis_failed":
      return "Analysis";
    case "password_changed":
      return "Security";
    case "profile_updated":
    case "account_created":
      return "Account";
    default:
      return "System";
  }
}

export default function Notifications() {
  // ── GET data via useResource (parallel fetch → single payload) ──
  const {
    data,
    loading,
    error,
    retry,
    setData,
  } = useResource<NotificationsPayload>(
    async () => {
      const [items, unread] = await Promise.all([
        fetchNotifications(),
        fetchUnreadCount(),
      ]);
      return { items, unread };
    },
    []
  );

  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [busyClear, setBusyClear] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const filtered = useMemo(
    () => (filter === "unread" ? items.filter((n) => !n.is_read) : items),
    [items, filter]
  );

  const readCount = items.filter((n) => n.is_read).length;

  async function handleClick(n: Notification) {
    if (busyId !== null) return;
    setBusyId(n.id);
    try {
      if (!n.is_read) {
        await markNotificationRead(n.id);
        setData((prev) =>
          prev
            ? {
                items: prev.items.map((x) =>
                  x.id === n.id
                    ? { ...x, is_read: true, read_at: new Date().toISOString() }
                    : x
                ),
                unread: Math.max(0, prev.unread - 1),
              }
            : prev
        );
      }
    } catch {
      toast.error("Could not update notification", "Notifications");
    } finally {
      setBusyId(null);
    }
    if (n.link) navigate(n.link);
  }

  async function handleMarkAllRead() {
    if (busyAll || unread === 0) return;
    setBusyAll(true);
    const prev = data;
    setData((d) =>
      d
        ? {
            items: d.items.map((n) => ({
              ...n,
              is_read: true,
              read_at: new Date().toISOString(),
            })),
            unread: 0,
          }
        : d
    );
    try {
      await markAllNotificationsRead();
      toast.success("All notifications marked read", "Notifications");
    } catch {
      if (prev) setData(prev);
      toast.error("Could not mark all read", "Notifications");
      retry();
    } finally {
      setBusyAll(false);
    }
  }

  async function handleClearRead() {
    if (busyClear) return;
    if (readCount === 0) {
      toast.info("No read notifications to clear", "Notifications");
      return;
    }
    setBusyClear(true);
    try {
      const deleted = await clearReadNotifications();
      setData((prev) =>
        prev
          ? {
              items: prev.items.filter((n) => !n.is_read),
              unread: prev.unread,
            }
          : prev
      );
      toast.success(
        `Cleared ${deleted} read notification${deleted === 1 ? "" : "s"}`,
        "Notifications"
      );
    } catch {
      toast.error("Could not clear read notifications", "Notifications");
    } finally {
      setBusyClear(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-text-muted font-medium mb-2">
            {unread > 0 ? (
              <BellRing className="w-3.5 h-3.5 text-highlight" />
            ) : (
              <Bell className="w-3.5 h-3.5 text-text-muted" />
            )}
            Notifications
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Your notifications
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Alerts about your analyses, account activity, and security.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!loading && !error && unread > 0 && (
            <button
              onClick={handleMarkAllRead}
              disabled={busyAll}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm disabled:opacity-60"
            >
              <CheckCheck className="w-4 h-4" />
              {busyAll ? "Marking…" : "Mark all read"}
            </button>
          )}
          {!loading && !error && readCount > 0 && (
            <button
              onClick={handleClearRead}
              disabled={busyClear}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border hover:border-error text-text-muted hover:text-error text-sm font-medium transition-colors disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" />
              {busyClear ? "Clearing…" : "Clear read"}
            </button>
          )}
        </div>
      </div>

      {/* Filter bar — hide during initial load / error */}
      {!loading && !error && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs text-text-muted mr-1">
            <Filter className="w-3.5 h-3.5" />
            Show:
          </span>
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === "all"
                ? "bg-primary text-white"
                : "bg-surface-2 text-text-muted hover:text-text border border-border"
            }`}
          >
            All ({items.length})
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === "unread"
                ? "bg-primary text-white"
                : "bg-surface-2 text-text-muted hover:text-text border border-border"
            }`}
          >
            Unread ({unread})
          </button>
        </div>
      )}

      {/* Error state */}
      {error && (
        <ErrorBanner
          title="Couldn't load notifications"
          message={error}
          onRetry={retry}
        />
      )}

      {/* Loading skeleton */}
      {loading && !error && (
        <div className="rounded-lg border border-border bg-surface p-6 animate-pulse space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3">
              <div className="w-2 h-2 rounded-full bg-surface-2 mt-1.5" />
              <div className="w-8 h-8 rounded-lg bg-surface-2" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 bg-surface-2 rounded w-2/3" />
                <div className="h-3 bg-surface-2 rounded w-1/3" />
              </div>
              <div className="h-3 w-16 bg-surface-2 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-lg border border-border bg-surface p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-surface-2 text-text-muted grid place-items-center mx-auto mb-4">
            {filter === "unread" ? (
              <Check className="w-7 h-7" />
            ) : (
              <Bell className="w-7 h-7" />
            )}
          </div>
          <p className="text-sm font-medium text-text">
            {filter === "unread" ? "No unread notifications" : "No notifications yet"}
          </p>
          <p className="text-xs text-text-muted mt-1">
            {filter === "unread"
              ? "You're all caught up."
              : "Alerts about your scans and account will appear here."}
          </p>
        </div>
      )}

      {/* List */}
      {!loading && !error && filtered.length > 0 && (
        <div className="rounded-lg border border-border bg-surface overflow-hidden">
          <ul className="divide-y divide-border">
            {filtered.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => handleClick(n)}
                  disabled={busyId === n.id}
                  className={`w-full text-left px-5 py-4 hover:bg-surface-2/40 transition-colors disabled:opacity-60 ${
                    n.is_read ? "" : "bg-primary/[0.03]"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        n.is_read ? "bg-border" : "bg-highlight"
                      }`}
                    />
                    <div
                      className={`w-9 h-9 rounded-lg grid place-items-center shrink-0 border ${
                        n.is_read
                          ? "bg-surface-2 border-border"
                          : "bg-surface border-border"
                      }`}
                    >
                      {kindIcon(n.kind)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm truncate ${
                            n.is_read
                              ? "text-text-muted"
                              : "text-text font-medium"
                          }`}
                        >
                          {n.title}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-text-muted px-1.5 py-0.5 rounded border border-border">
                          {kindLabel(n.kind)}
                        </span>
                        {n.priority === "high" && !n.is_read && (
                          <span className="text-[10px] uppercase tracking-wider text-highlight font-semibold">
                            High priority
                          </span>
                        )}
                      </div>
                      {n.body && (
                        <p className="text-sm text-text-muted mt-1 leading-relaxed">
                          {n.body}
                        </p>
                      )}
                      <div className="text-xs text-text-muted mt-1.5">
                        {relativeTime(n.created_at)}
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      {!n.is_read && (
                        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-highlight/15 text-highlight font-semibold">
                          New
                        </span>
                      )}
                      {n.link && (
                        <span className="text-xs text-primary font-medium">
                          Open →
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}