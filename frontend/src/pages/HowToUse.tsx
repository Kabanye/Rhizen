import LegalLayout from "../components/LegalLayout";
import { Link } from "react-router-dom";
import { ScanLine, Microscope, History, ShieldCheck } from "lucide-react";

export default function HowToUse() {
  return (
    <LegalLayout
      title="How to use RHIZEN"
      subtitle="A quick tour of the app — from upload to result to history."
      updated="December 2026"
    >
      <div className="not-prose grid sm:grid-cols-2 gap-4 my-6">
        <Link
          to="/login"
          className="rounded-xl border border-border bg-surface p-5 hover:border-primary transition-colors block"
        >
          <div className="flex items-center gap-2.5 mb-2">
            <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <ScanLine className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold">Identify a crop</span>
          </div>
          <p className="text-xs text-text-muted leading-relaxed">
            Upload a clear photograph of a single crop. RHIZEN returns the
            predicted crop and a confidence score.
          </p>
        </Link>

        <Link
          to="/login"
          className="rounded-xl border border-border bg-surface p-5 hover:border-primary transition-colors block"
        >
          <div className="flex items-center gap-2.5 mb-2">
            <span className="w-9 h-9 rounded-lg bg-accent/15 text-accent grid place-items-center">
              <Microscope className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold">Detect disease</span>
          </div>
          <p className="text-xs text-text-muted leading-relaxed">
            Upload a photo of the affected crop. RHIZEN returns a possible
            condition — or Healthy — with a confidence score.
          </p>
        </Link>
      </div>

      <h2>Step by step</h2>
      <ol>
        <li>
          <strong>Create an account</strong> with your email and name. You can
          log in with either your email or your username.
        </li>
        <li>
          <strong>Open Identify Crop</strong> (or Detect Disease) from the
          navigation.
        </li>
        <li>
          <strong>Choose a photograph</strong> — use a clear, well-lit image of
          one crop. For disease detection, focus on the affected leaf or area.
        </li>
        <li>
          <strong>Tap Identify crop</strong> (or Detect disease). The result
          appears in a few seconds.
        </li>
        <li>
          <strong>Read the result</strong> — the predicted label, a confidence
          bar, and a status badge (<em>Completed</em>, <em>Inconclusive</em>,
          or <em>Failed</em>).
        </li>
        <li>
          <strong>Review your history</strong> — every analysis is saved. You
          can delete records from your own history at any time.
        </li>
      </ol>

      <h2>What the confidence score means</h2>
      <p>
        The confidence score is the model's own estimate of how sure it is —
        not a statistically calibrated probability. Treat it as a relative
        signal:
      </p>
      <ul>
        <li>
          <strong>Completed</strong> — the model is confident. Confirm before
          acting.
        </li>
        <li>
          <strong>Inconclusive</strong> — the model isn't confident enough.
          Try a clearer photo, a closer angle, or consult an expert.
        </li>
        <li>
          <strong>Failed</strong> — the AI service couldn't process the
          request. Try again in a moment.
        </li>
      </ul>

      <h2>Tips for better results</h2>
      <ul>
        <li>Photograph one crop per image — avoid wide field shots.</li>
        <li>
          Use natural daylight if possible; avoid harsh shadows or flash.
        </li>
        <li>Keep the subject in focus and centred.</li>
        <li>
          For disease detection, get close to the affected leaf — spots,
          lesions, or discolouration should fill a good portion of the frame.
        </li>
      </ul>

      <h2>Get back to the app</h2>
      <p>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors no-underline"
        >
          <ShieldCheck className="w-4 h-4" />
          Sign in to RHIZEN
        </Link>
      </p>
    </LegalLayout>
  );
}