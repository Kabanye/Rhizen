import { Link } from "react-router-dom";
import { AlertCircle, Leaf, Microscope, HelpCircle, Cpu } from "lucide-react";

type Status = "completed" | "inconclusive" | "failed" | "pending";

type Props = {
  label: string;
  confidence: number | null;
  status: Status;
  analysisType: "identify" | "detect";
  imageUrl?: string | null;
  createdAt?: string;
  errorMessage?: string;
  cropName?: string;
  cropStatus?: string;
  confidenceLevel?: string;
  symptoms?: string;
  alternatives?: string[];
  modelVersion?: string | null;
  modelDisplay?: string | null;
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

function cropStatusLabel(s: string | undefined): string | null {
  if (!s) return null;
  switch (s) {
    case "healthy":
      return "Healthy";
    case "disease":
      return "Disease";
    case "pest_damage":
      return "Pest damage";
    case "nutrient_deficiency":
      return "Nutrient deficiency";
    case "environmental_stress":
      return "Environmental stress";
    case "unclear":
      return "Unclear";
    default:
      return s;
  }
}

export default function ResultCard({
  label,
  confidence,
  status,
  analysisType,
  imageUrl,
  createdAt,
  errorMessage,
  cropName,
  cropStatus,
  confidenceLevel,
  symptoms,
  alternatives,
  modelVersion,
  modelDisplay,
}: Props) {
  const s = statusStyle(status);
  const pct = confidence != null ? Math.round(confidence * 100) : null;
  const statusLabel = cropStatusLabel(cropStatus);
  const isNotCrop = label === "Not a crop";
  const isUnclear = label === "Unclear";
  const modelText = modelDisplay || modelVersion || null;

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      {/* Header */}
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
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wide text-text-muted">
              {analysisType === "identify" ? (
                <Leaf className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Microscope className="w-3.5 h-3.5 text-accent" />
              )}
              {analysisType === "identify" ? "Crop identified" : "Disease detected"}
            </span>
            <span
              className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border font-medium ${s.bg} ${s.text} ${s.border}`}
            >
              {s.badge}
            </span>
            {statusLabel && !isNotCrop && !isUnclear && (
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-2 text-text-muted border border-border font-medium">
                {statusLabel}
              </span>
            )}
          </div>

          <div
            className={`text-xl font-semibold truncate ${
              isNotCrop || isUnclear ? "text-text-muted italic" : "text-text"
            }`}
          >
            {label || "No prediction"}
          </div>

          {/* Crop name on detect — the model identified the crop in stage 1 */}
          {cropName && analysisType === "detect" && !isNotCrop && (
            <div className="text-xs text-text-muted mt-0.5">
              Crop: <span className="text-text font-medium">{cropName}</span>
            </div>
          )}

          <div className="flex items-center gap-3 flex-wrap mt-1">
            {createdAt && (
              <div className="text-xs text-text-muted">
                {new Date(createdAt).toLocaleString()}
              </div>
            )}
            {modelText && (
              <div className="inline-flex items-center gap-1 text-[11px] text-text-muted">
                <Cpu className="w-3 h-3" />
                {modelText}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confidence bar — only if we have a meaningful score */}
      {pct != null && pct > 0 && !isNotCrop && (
        <div className="px-5 pb-4">
          <div className="flex items-center justify-between text-xs text-text-muted mb-1.5">
            <span>
              Confidence
              {confidenceLevel && (
                <span className="ml-1 text-text-muted/70">
                  ({confidenceLevel})
                </span>
              )}
            </span>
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

      {/* Symptoms observed — free-text description from the model */}
      {symptoms && !isNotCrop && (
        <div className="px-5 pb-4">
          <div className="text-xs uppercase tracking-wider text-text-muted mb-1.5 font-medium">
            Observed symptoms
          </div>
          <p className="text-sm text-text leading-relaxed">{symptoms}</p>
        </div>
      )}

      {/* Alternatives — "Possibly" when unclear, "Also consider" otherwise */}
      {alternatives && alternatives.length > 0 && !isNotCrop && (
        <div className="px-5 pb-4">
          <div className="text-xs uppercase tracking-wider text-text-muted mb-1.5 font-medium">
            {isUnclear ? "Possibly" : "Also consider"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {alternatives.map((a, i) => (
              <span
                key={i}
                className="text-xs px-2 py-1 rounded-md bg-surface-2 border border-border text-text-muted"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Error banner (only for FAILED) */}
      {status === "failed" && errorMessage && (
        <div className="px-5 pb-4">
          <div className="flex items-start gap-2 text-sm text-error bg-error/10 border border-error/30 rounded-md px-3 py-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      {/* Not-a-crop note */}
      {isNotCrop && (
        <div className="px-5 pb-4">
          <div className="flex items-start gap-2 text-sm text-info bg-info/10 border border-info/30 rounded-md px-3 py-2">
            <HelpCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              This doesn't look like a crop photograph. Try an image of a
              plant, leaf, or field.
            </span>
          </div>
        </div>
      )}

      {/* Footer */}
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