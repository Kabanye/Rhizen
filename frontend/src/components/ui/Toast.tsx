import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from "lucide-react";

type ToastType = "success" | "error" | "info" | "warning";

type Toast = {
  id: number;
  type: ToastType;
  title?: string;
  message: string;
  duration: number;
};

type ToastContextType = {
  success: (message: string, title?: string, duration?: number) => void;
  error: (message: string, title?: string, duration?: number) => void;
  info: (message: string, title?: string, duration?: number) => void;
  warning: (message: string, title?: string, duration?: number) => void;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
  }, []);

  const addToast = useCallback(
    (type: ToastType, message: string, title?: string, duration = 4000) => {
      const id = nextId++;
      setToasts((prev) => [...prev, { id, type, title, message, duration }]);
      const timer = setTimeout(() => dismiss(id), duration);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, []);

  const ctx: ToastContextType = {
    success: (msg, title, dur) => addToast("success", msg, title, dur),
    error: (msg, title, dur) => addToast("error", msg, title, dur ?? 6000),
    info: (msg, title, dur) => addToast("info", msg, title, dur),
    warning: (msg, title, dur) => addToast("warning", msg, title, dur ?? 5000),
    dismiss,
  };

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

// ── Visual styles per type ───────────────────────────────────
function toastStyle(type: ToastType) {
  switch (type) {
    case "success":
      return {
        bg: "bg-surface",
        border: "border-success/40",
        icon: <CheckCircle2 className="w-5 h-5 text-success shrink-0" />,
        bar: "bg-success",
      };
    case "error":
      return {
        bg: "bg-surface",
        border: "border-error/40",
        icon: <AlertCircle className="w-5 h-5 text-error shrink-0" />,
        bar: "bg-error",
      };
    case "warning":
      return {
        bg: "bg-surface",
        border: "border-warning/40",
        icon: <AlertTriangle className="w-5 h-5 text-warning shrink-0" />,
        bar: "bg-warning",
      };
    default:
      return {
        bg: "bg-surface",
        border: "border-info/40",
        icon: <Info className="w-5 h-5 text-info shrink-0" />,
        bar: "bg-info",
      };
  }
}

function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed z-[100] pointer-events-none
                 top-4 left-1/2 -translate-x-1/2 w-[calc(100vw-2rem)] max-w-sm
                 md:top-4 md:left-auto md:right-4 md:translate-x-0 md:w-auto md:max-w-md
                 flex flex-col gap-2"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: number) => void;
}) {
  const s = toastStyle(toast.type);
  return (
    <div
      role="status"
      className={`pointer-events-auto w-full rounded-xl border ${s.border} ${s.bg}
                  shadow-lg ring-1 ring-black/5 overflow-hidden
                  animate-[toast-in_180ms_ease-out]`}
      style={{
        animationName: "toast-in",
        animationDuration: "180ms",
        animationTimingFunction: "ease-out",
        animationFillMode: "both",
      }}
    >
      <div className="flex items-start gap-3 p-3.5">
        {s.icon}
        <div className="flex-1 min-w-0">
          {toast.title && (
            <div className="text-sm font-semibold text-text">{toast.title}</div>
          )}
          <div className={`text-sm text-text-muted ${toast.title ? "mt-0.5" : ""}`}>
            {toast.message}
          </div>
        </div>
        <button
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss"
          className="shrink-0 w-6 h-6 rounded-md grid place-items-center text-text-muted hover:text-text hover:bg-surface-2 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {/* Bottom progress bar */}
      <div className="h-0.5 w-full bg-surface-2">
        <div
          className={`h-full ${s.bar} origin-left`}
          style={{
            animation: `toast-progress ${toast.duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
}