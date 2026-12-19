import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "../theme/ThemeProvider";

type Props = {
  title: string;
  subtitle?: string;
  updated?: string;
  children: React.ReactNode;
};

export default function LegalLayout({ title, subtitle, updated, children }: Props) {
  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Top bar */}
      <header className="sticky top-0 z-20 h-14 border-b border-border bg-surface/95 backdrop-blur">
        <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-sm text-text-muted hover:text-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-text-muted">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" />
              RHIZEN
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="text-sm text-text-muted mt-2">{subtitle}</p>
          )}
          {updated && (
            <p className="text-xs text-text-muted mt-3">
              Last updated: {updated}
            </p>
          )}
        </div>

        <article className="prose prose-sm max-w-none text-text [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-text [&_p]:text-text-muted [&_p]:leading-relaxed [&_p]:mb-4 [&_ul]:text-text-muted [&_ul]:space-y-2 [&_li]:leading-relaxed [&_strong]:text-text [&_a]:text-primary [&_a]:underline">
          {children}
        </article>

        <footer className="mt-12 pt-6 border-t border-border flex flex-wrap items-center gap-4 text-xs text-text-muted">
          <Link to="/terms" className="hover:text-text transition-colors">
            Terms of Use
          </Link>
          <span className="text-border">·</span>
          <Link to="/privacy" className="hover:text-text transition-colors">
            Privacy Policy
          </Link>
          <span className="text-border">·</span>
          <Link to="/how-to-use" className="hover:text-text transition-colors">
            How to use
          </Link>
        </footer>
      </main>
    </div>
  );
}