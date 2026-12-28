import { AlertTriangle, RefreshCw } from "lucide-react";

type Props = {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
};

export default function ErrorBanner({
  title = "Couldn't load this page",
  message,
  onRetry,
  retrying = false,
}: Props) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-error/30 bg-error/10 px-5 py-4 flex items-start gap-3"
    >
      <AlertTriangle className="w-5 h-5 text-error shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-error">{title}</div>
        <p className="text-sm text-text-muted mt-0.5">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          disabled={retrying}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-error hover:bg-error/90 text-white text-xs font-medium disabled:opacity-50 transition-colors"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`}
          />
          Retry
        </button>
      )}
    </div>
  );
}