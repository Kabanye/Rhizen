import { Link } from "react-router-dom";

type Status = "completed" | "inconclusive" | "failed" | "pending";

type Props = {
  label: string;
  confidence: number | null;
  status: Status;
  analysisType: "identify" | "detect";
  imageUrl?: string | null;
  createdAt?: string;
};

function statusStyle(status: Status) {
  switch (status) {
    case "completed":
      return {
        bg: "bg-success/10",
        text: "text-success",
        border: "border-success/30",
        badge: "Completed",
      };
    case "inconclusive":
      return {
        bg: "bg-warning/10",
        text: "text-warning",
        border: "border-warning/30",
        badge: "Inconclusive",
      };
    case "failed":
      return {
        bg: "bg-error/10",
        text: "text-error",
        border: "border-error/30",
        badge: "Failed",
      };
    default:
      return {
        bg: "bg-surface-2",
        text: "text-text-muted",
        border: "border-border",
        badge: "Pending",
      };
  }
}

function confidenceColor(conf: number) {
  if (conf >= 0.7) return "bg-success";
  if (conf >= 0.4) return "bg-warning";
  return "bg-error";
}

export default function ResultCard({
  label,
  confidence,
  status,
  analysisType,
  imageUrl,
  createdAt,
}: Props) {
  const s = statusStyle(status);
  const pct = confidence != null ? Math.round(confidence * 100) : null;

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex items-start gap-4 p-5">
        {imageUrl && (
          <img
            src={imageUrl}
            alt="Analysed crop"
            className="w-24 h-24 rounded-md object-cover border border-border shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs uppercase tracking-wide text-text-muted">
              {analysisType === "identify" ? "Crop identified" : "Disease detected"}
            </span>
            <span
              className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border font-medium ${s.bg} ${s.text} ${s.border}`}
            >
              {s.badge}
            </span>
          </div>
          <div className="text-xl font-semibold text-text truncate">
            {label || "No prediction"}
          </div>
          {createdAt && (
            <div className="text-xs text-text-muted mt-1">
              {new Date(createdAt).toLocaleString()}
            </div>
          )}
        </div>
      </div>

      {pct != null && (
        <div className="px-5 pb-5">
          <div className="flex items-center justify-between text-xs text-text-muted mb-1.5">
            <span>Confidence</span>
            <span className="font-mono text-text tabular-nums">{pct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden">
            <div
              className={`h-full ${confidenceColor(confidence!)} transition-all`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      <div className="px-5 py-3 bg-surface-2 border-t border-border flex items-center justify-between gap-2">
        <p className="text-xs text-text-muted">
          AI-assisted result — not a diagnosis. Always confirm before acting.
        </p>
        <Link
          to="/history"
          className="text-xs text-primary font-medium hover:underline shrink-0"
        >
          View history →
        </Link>
      </div>
    </div>
  );
}