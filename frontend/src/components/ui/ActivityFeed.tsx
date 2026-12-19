import { Link } from "react-router-dom";
import {
  LogIn,
  UserPlus,
  Pencil,
  KeyRound,
  ScanLine,
  Trash2,
  Clock,
  ArrowRight,
} from "lucide-react";

export type AuditEntry = {
  id: number;
  user?: number | null;
  user_email?: string;
  user_name?: string;
  action: string;
  action_label?: string;
  description: string;
  ip_address?: string | null;
  created_at: string;
  metadata?: Record<string, unknown>;
};

const ACTION_META: Record<
  string,
  { label: string; icon: React.ReactNode; dot: string; ring: string }
> = {
  login: {
    label: "signed in",
    icon: <LogIn className="w-3.5 h-3.5" />,
    dot: "bg-info",
    ring: "bg-info/10 text-info border-info/25",
  },
  register: {
    label: "created an account",
    icon: <UserPlus className="w-3.5 h-3.5" />,
    dot: "bg-primary",
    ring: "bg-primary/10 text-primary border-primary/25",
  },
  profile_update: {
    label: "updated profile",
    icon: <Pencil className="w-3.5 h-3.5" />,
    dot: "bg-primary",
    ring: "bg-primary/10 text-primary border-primary/25",
  },
  password_change: {
    label: "changed password",
    icon: <KeyRound className="w-3.5 h-3.5" />,
    dot: "bg-warning",
    ring: "bg-warning/10 text-warning border-warning/25",
  },
  analysis_create: {
    label: "ran an analysis",
    icon: <ScanLine className="w-3.5 h-3.5" />,
    dot: "bg-success",
    ring: "bg-success/10 text-success border-success/25",
  },
  analysis_delete: {
    label: "deleted an analysis",
    icon: <Trash2 className="w-3.5 h-3.5" />,
    dot: "bg-error",
    ring: "bg-error/10 text-error border-error/25",
  },
};

function metaFor(action: string) {
  return (
    ACTION_META[action] ?? {
      label: action.replace(/_/g, " "),
      icon: <Clock className="w-3.5 h-3.5" />,
      dot: "bg-text-muted",
      ring: "bg-surface-2 text-text-muted border-border",
    }
  );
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

export default function ActivityFeed({
  items,
  loading = false,
  showUser = false,
  limit,
  emptyText = "No activity yet.",
  viewAllHref,
}: {
  items: AuditEntry[];
  loading?: boolean;
  showUser?: boolean;
  limit?: number;
  emptyText?: string;
  viewAllHref?: string;
}) {
  if (loading) {
    return (
      <div className="p-6 space-y-4 animate-pulse">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3">
            <div className="w-4 h-4 rounded-full bg-surface-2 mt-1" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-surface-2 rounded w-2/3" />
              <div className="h-3 bg-surface-2 rounded w-1/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="px-6 py-10 text-center">
        <p className="text-sm text-text-muted">{emptyText}</p>
      </div>
    );
  }

  const list = limit ? items.slice(0, limit) : items;

  return (
    <div>
      <ul className="divide-y divide-border">
        {list.map((a) => {
          const m = metaFor(a.action);
          const who = showUser ? a.user_name || "Someone" : null;
          return (
            <li key={a.id} className="px-6 py-3.5 flex items-start gap-3.5">
              {/* Timeline dot */}
              <div className="flex flex-col items-center pt-1 shrink-0">
                <span className={`w-2 h-2 rounded-full ${m.dot}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-text">
                  <span className="font-medium">
                    {who ? `${who} ` : "You "}
                  </span>
                  <span className="text-text-muted">{m.label}</span>
                  {a.description && !showUser && (
                    <span className="text-text-muted"> — {a.description}</span>
                  )}
                </div>
                {showUser && a.description && (
                  <div className="text-xs text-text-muted mt-0.5 truncate">
                    {a.description}
                  </div>
                )}
                <div className="text-[11px] text-text-muted mt-1 flex items-center gap-2 flex-wrap">
                  <span>{relativeTime(a.created_at)}</span>
                  {showUser && (
                    <>
                      <span className="text-border">·</span>
                      <span>{a.user_email}</span>
                    </>
                  )}
                  {!showUser && a.ip_address && (
                    <>
                      <span className="text-border">·</span>
                      <span>from {a.ip_address}</span>
                    </>
                  )}
                </div>
              </div>
              <span
                className={`hidden sm:grid place-items-center w-8 h-8 rounded-lg border shrink-0 ${m.ring}`}
              >
                {m.icon}
              </span>
            </li>
          );
        })}
      </ul>

      {viewAllHref && (
        <div className="px-6 py-3 border-t border-border bg-surface-2/40 flex justify-end">
          <Link
            to={viewAllHref}
            className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
          >
            View all activity
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}