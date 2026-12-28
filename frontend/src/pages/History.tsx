import { useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, ScanLine, Microscope, Inbox, AlertTriangle, X } from "lucide-react";
import api, { fixMediaUrl } from "../lib/api";
import { useResource } from "../lib/useResource";
import ErrorBanner from "../components/ui/ErrorBanner";
import { useToast } from "../components/ui/Toast";

type Analysis = {
  id: number;
  analysis_type: "identify" | "detect";
  image_url?: string | null;
  predicted_label: string;
  confidence_score: number | null;
  status: string;
  created_at: string;
  model_display?: string;
};

export default function History() {
  const {
    data: itemsRaw,
    loading,
    error,
    reload,
  } = useResource<Analysis[]>(
    () => api.get("/analyses/").then((r) => r.data.results ?? r.data),
    []
  );

  const items = itemsRaw ?? [];

  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [removeErr, setRemoveErr] = useState<string | null>(null);
  const toast = useToast();

  async function remove(id: number) {
    setDeleting(id);
    setRemoveErr(null);
    try {
      await api.delete(`/analyses/${id}/`);
      reload();
      setConfirmId(null);
      toast.success("Analysis deleted", "Removed from your history");
    } catch {
      const msg = "Could not delete the analysis. Try again.";
      setRemoveErr(msg);
      toast.error(msg, "Delete failed");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="text-sm text-text-muted mt-1">
            Your previous crop and disease analyses.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/identify"
            className="px-3.5 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm"
          >
            Identify crop
          </Link>
          <Link
            to="/detect"
            className="px-3.5 py-2 rounded-md border border-border hover:border-primary bg-surface text-text text-sm font-medium transition-colors"
          >
            Detect disease
          </Link>
        </div>
      </div>

      {/* Delete action error — inline (action-specific, not page-level) */}
      {removeErr && (
        <div
          role="alert"
          className="flex items-start gap-2.5 text-sm text-error bg-error/10 border border-error/30 rounded-xl px-3.5 py-2.5"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{removeErr}</span>
        </div>
      )}

      {/* Page-level error — server unreachable / failed to load */}
      {error && (
        <ErrorBanner
          title="Couldn't load your history"
          message={error}
          onRetry={reload}
          retrying={loading}
        />
      )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="rounded-lg border border-border bg-surface p-6 animate-pulse space-y-3">
          <div className="h-4 bg-surface-2 rounded w-1/4" />
          <div className="h-4 bg-surface-2 rounded w-full" />
          <div className="h-4 bg-surface-2 rounded w-full" />
          <div className="h-4 bg-surface-2 rounded w-3/4" />
        </div>
      ) : error ? null : items.length === 0 ? (
        /* Empty state — only when load succeeded AND no items */
        <div className="rounded-lg border border-border bg-surface p-12 text-center">
          <Inbox className="w-10 h-10 text-text-muted mx-auto mb-3 opacity-60" />
          <p className="text-sm font-medium text-text">No analyses yet</p>
          <p className="text-xs text-text-muted mt-1 mb-5">
            Upload a photograph to get started.
          </p>
          <div className="flex gap-3 justify-center">
            <Link
              to="/identify"
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors"
            >
              Identify a crop
            </Link>
            <Link
              to="/detect"
              className="px-4 py-2 rounded-lg border border-border hover:border-primary text-sm transition-colors"
            >
              Detect disease
            </Link>
          </div>
        </div>
      ) : (
        /* Data — real table */
        <div className="rounded-lg border border-border bg-surface overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-text-muted text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium w-16">Image</th>
                <th className="text-left px-4 py-2.5 font-medium">Type</th>
                <th className="text-left px-4 py-2.5 font-medium">Prediction</th>
                <th className="text-left px-4 py-2.5 font-medium">Confidence</th>
                <th className="text-left px-4 py-2.5 font-medium">Status</th>
                <th className="text-left px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 w-12" />
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const thumb = fixMediaUrl(it.image_url);
                return (
                  <tr
                    key={it.id}
                    className="border-t border-border hover:bg-surface-2/40 transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          className="w-10 h-10 rounded-md object-cover border border-border"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-md bg-surface-2 border border-border" />
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                        {it.analysis_type === "identify" ? (
                          <ScanLine className="w-3.5 h-3.5 text-primary" />
                        ) : (
                          <Microscope className="w-3.5 h-3.5 text-accent" />
                        )}
                        {it.analysis_type === "identify" ? "Identify" : "Detect"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="text-text font-medium">
                        {it.predicted_label || "—"}
                      </div>
                      {it.model_display && (
                        <div className="text-[11px] text-text-muted mt-0.5 truncate max-w-[200px]">
                          {it.model_display}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-text-muted tabular-nums">
                      {it.confidence_score != null
                        ? `${(it.confidence_score * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-medium ${
                          it.status === "completed"
                            ? "bg-success/10 text-success"
                            : it.status === "inconclusive"
                            ? "bg-warning/10 text-warning"
                            : it.status === "failed"
                            ? "bg-error/10 text-error"
                            : "bg-surface-2 text-text-muted"
                        }`}
                      >
                        {it.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-text-muted text-xs whitespace-nowrap">
                      {new Date(it.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => setConfirmId(it.id)}
                        disabled={deleting === it.id}
                        aria-label="Delete analysis"
                        className="w-8 h-8 rounded-md grid place-items-center text-text-muted hover:text-error hover:bg-error/10 transition-colors disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirm delete modal — unchanged */}
      {confirmId !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && deleting !== confirmId) {
              setConfirmId(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-sm rounded-2xl border border-border bg-surface shadow-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-error/10 text-error grid place-items-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="confirm-title" className="text-sm font-semibold">
                    Delete this analysis?
                  </h2>
                  <p className="text-xs text-text-muted mt-0.5">
                    Removed from your history immediately.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setConfirmId(null)}
                disabled={deleting === confirmId}
                aria-label="Close"
                className="w-7 h-7 rounded-md grid place-items-center text-text-muted hover:text-text hover:bg-surface-2 transition-colors disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-text-muted leading-relaxed">
              The record will no longer appear in your history. It can be
              recovered by an administrator if needed.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setConfirmId(null)}
                disabled={deleting === confirmId}
                className="px-4 py-2 rounded-lg border border-border hover:border-primary text-sm text-text-muted hover:text-text transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                onClick={() => remove(confirmId)}
                disabled={deleting === confirmId}
                className="px-4 py-2 rounded-lg bg-error hover:bg-error/90 text-white text-sm font-medium disabled:opacity-60 transition-colors shadow-sm"
              >
                {deleting === confirmId ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}