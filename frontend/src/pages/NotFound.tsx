import { Link, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Home, ScanLine, Microscope, History as HistoryIcon } from "lucide-react";

/* Decorative roots — grows in once on load, subtle nod to RHIZEN */
const ROOTS = [
  { d: "M 200 320 C 160 280, 140 220, 170 160", w: 2 },
  { d: "M 200 320 C 240 280, 260 220, 230 160", w: 2 },
  { d: "M 200 320 C 180 260, 210 200, 200 130", w: 2.5 },
  { d: "M 200 320 C 120 300, 90 260, 70 230", w: 1.5 },
  { d: "M 200 320 C 280 300, 310 260, 330 230", w: 1.5 },
];

export default function NotFound() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-6 relative overflow-hidden">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 40%, rgba(47,107,79,0.10) 0%, transparent 70%)",
        }}
      />

      {/* Animated root motif behind the 404 */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
        viewBox="0 0 400 700"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        strokeLinecap="round"
      >
        <style>{`
          @keyframes nf-grow { to { stroke-dashoffset: 0; } }
          .nf-root {
            stroke-dasharray: 1;
            stroke-dashoffset: 1;
            animation: nf-grow 2s cubic-bezier(0.4, 0, 0.2, 1) forwards;
          }
          @media (prefers-reduced-motion: reduce) {
            .nf-root { animation: none; stroke-dashoffset: 0; }
          }
        `}</style>
        {ROOTS.map((r, i) => (
          <path
            key={i}
            d={r.d}
            pathLength={1}
            strokeWidth={r.w}
            stroke="var(--primary)"
            strokeOpacity={0.18}
            className="nf-root"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </svg>

      <div className="relative w-full max-w-xl text-center space-y-8">
        {/* Big brand logo */}
        <div className="flex justify-center">
          <img
            src="/logo-light.svg"
            alt="RHIZEN"
            className="h-20 w-auto dark:hidden"
          />
          <img
            src="/logo-dark.svg"
            alt="RHIZEN"
            className="h-20 w-auto hidden dark:block"
          />
        </div>

        {/* Giant 404 */}
        <div className="relative">
          <div
            className="text-[120px] sm:text-[160px] font-bold leading-none tracking-tighter select-none"
            style={{
              background: "linear-gradient(180deg, var(--primary) 0%, transparent 130%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            404
          </div>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="mt-16 sm:mt-20 text-xs uppercase tracking-[0.3em] text-text-muted font-medium">
              Page not found
            </div>
          </div>
        </div>

        {/* Message */}
        <div className="space-y-2 max-w-md mx-auto">
          <h1 className="text-2xl font-semibold tracking-tight">
            This field is empty.
          </h1>
          <p className="text-sm text-text-muted leading-relaxed">
            We couldn't find{" "}
            <code className="px-1.5 py-0.5 rounded bg-surface-2 text-text text-xs font-mono">
              {pathname}
            </code>
            . It may have been moved, or the link is incomplete.
          </p>
        </div>

        {/* Primary actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-border bg-surface hover:border-primary text-sm font-medium text-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Go back
          </button>
          <Link
            to="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm"
          >
            <Home className="w-4 h-4" />
            Go to Dashboard
          </Link>
        </div>

        {/* Quick links */}
        <div className="pt-6 border-t border-border">
          <div className="text-[10px] uppercase tracking-[0.2em] text-text-muted font-medium mb-4">
            Or continue with
          </div>
          <div className="grid grid-cols-3 gap-2 max-w-sm mx-auto">
            <Link
              to="/identify"
              className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border bg-surface hover:border-primary transition-colors group"
            >
              <ScanLine className="w-5 h-5 text-text-muted group-hover:text-primary transition-colors" />
              <span className="text-xs text-text-muted group-hover:text-text transition-colors">
                Identify
              </span>
            </Link>
            <Link
              to="/detect"
              className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border bg-surface hover:border-primary transition-colors group"
            >
              <Microscope className="w-5 h-5 text-text-muted group-hover:text-primary transition-colors" />
              <span className="text-xs text-text-muted group-hover:text-text transition-colors">
                Detect
              </span>
            </Link>
            <Link
              to="/history"
              className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border bg-surface hover:border-primary transition-colors group"
            >
              <HistoryIcon className="w-5 h-5 text-text-muted group-hover:text-primary transition-colors" />
              <span className="text-xs text-text-muted group-hover:text-text transition-colors">
                History
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}