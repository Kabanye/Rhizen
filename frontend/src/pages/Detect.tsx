import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Microscope,
  Upload,
  Camera,
  X,
  CheckCircle2,
} from "lucide-react";
import api, { fixMediaUrl } from "../lib/api";
import ResultCard from "../components/ui/ResultCard";
import ErrorBanner from "../components/ui/ErrorBanner";
import { useToast } from "../components/ui/Toast";

export default function Detect() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  function onFile(f: File | null) {
    setFile(f);
    setResult(null);
    setErr("");
    if (f) setPreview(URL.createObjectURL(f));
    else setPreview(null);
  }

  function clearFile() {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setResult(null);
    setErr("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }

  async function submit() {
    if (!file || loading) return;
    setLoading(true);
    setErr("");
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("analysis_type", "detect");
      fd.append("image", file);
      const { data } = await api.post("/analyses/create/", fd);
      setResult(data);

      // Success toast — contextual based on the result
      if (
        data.status === "completed" &&
        data.predicted_label !== "Not a crop" &&
        data.predicted_label !== "Unclear"
      ) {
        toast.success(
          `${data.predicted_label}${data.crop_name ? ` — ${data.crop_name}` : ""}`,
          "Analysis complete"
        );
      } else if (data.predicted_label === "Not a crop") {
        toast.info("Not a crop — try a plant photo", "Analysis complete");
      } else if (data.predicted_label === "Unclear") {
        toast.warning(
          "Couldn't identify a condition — try a clearer photo",
          "Analysis complete"
        );
      } else {
        toast.info("Analysis saved to your history", "Analysis complete");
      }
    } catch (e: any) {
      const status = e?.response?.status;
      const body = e?.response?.data;
      let msg = "Upload failed. Try again in a moment.";

      if (status === 400) {
        if (body && typeof body === "object") {
          const k = Object.keys(body)[0];
          const v = Array.isArray(body[k]) ? body[k][0] : String(body[k]);
          msg = `${k}: ${v}`;
        } else {
          msg = "Invalid image. Use a JPEG, PNG, or WebP under 8MB.";
        }
      } else if (status === 401) {
        msg = "Your session expired. Please sign in again.";
      } else if (status === 413) {
        msg = "The image is too large. Try a photo under 8MB.";
      } else if (status === 429) {
        msg = "Too many uploads. Wait a minute and try again.";
      } else if (status === 500 || status === 502) {
        msg = "AI service unavailable. Please try again in a moment.";
      } else if (status === undefined) {
        msg = "Can't reach the server. Check your connection and try again.";
      } else {
        msg = `Upload failed (${status}). Try again in a moment.`;
      }

      setErr(msg);
      toast.error(msg, "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Disease Detection</h1>
          <p className="text-sm text-text-muted mt-1">
            Upload or take a photograph of the affected crop. RHIZEN checks for
            diseases or confirms the crop appears healthy.
          </p>
        </div>
        <Link
          to="/identify"
          className="px-3.5 py-2 rounded-md border border-border hover:border-primary bg-surface text-text text-sm font-medium transition-colors"
        >
          Switch to Crop Identification
        </Link>
      </div>

      {/* Upload card */}
      <div className="rounded-lg border border-border bg-surface overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-text-muted font-medium">
            <Microscope className="w-4 h-4 text-accent" />
            Affected crop photograph
          </div>

          {!preview ? (
            <>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border hover:border-primary/60 rounded-lg p-8 text-center cursor-pointer transition-colors bg-bg/50"
              >
                <Upload className="w-8 h-8 text-text-muted mx-auto mb-3" />
                <p className="text-sm font-medium text-text">
                  Click to upload a photograph of the crop
                </p>
                <p className="text-xs text-text-muted mt-1">
                  JPEG, PNG, or WebP — up to 8MB
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-border hover:border-primary bg-surface text-sm text-text transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Choose file
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-border hover:border-primary bg-surface text-sm text-text transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  Take photo
                </button>
              </div>
            </>
          ) : (
            <div className="relative">
              <img
                src={preview}
                alt="Preview"
                className="max-h-80 rounded-md border border-border mx-auto"
              />
              <button
                onClick={clearFile}
                aria-label="Remove image"
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-surface border border-border grid place-items-center text-text-muted hover:text-error transition-colors shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Hidden file inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={submit}
              disabled={!file || loading}
              className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {loading ? "Analysing…" : "Detect disease"}
            </button>
            {file && !loading && (
              <button
                onClick={clearFile}
                className="px-4 py-2.5 rounded-lg border border-border hover:border-primary text-sm text-text-muted hover:text-text transition-colors"
              >
                Choose another
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Upload error — standard banner */}
      {err && (
        <ErrorBanner
          title="Upload failed"
          message={err}
        />
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="rounded-lg border border-border bg-surface p-6 animate-pulse">
          <div className="flex gap-4">
            <div className="w-24 h-24 rounded-md bg-surface-2" />
            <div className="flex-1 space-y-2.5">
              <div className="h-3 bg-surface-2 rounded w-1/4" />
              <div className="h-6 bg-surface-2 rounded w-1/2" />
              <div className="h-2 bg-surface-2 rounded w-full mt-4" />
            </div>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="space-y-3">
          <div className="text-xs uppercase tracking-[0.15em] text-text-muted font-medium">
            Result
          </div>
          <ResultCard
            label={result.predicted_label}
            confidence={result.confidence_score}
            status={result.status}
            analysisType="detect"
            imageUrl={fixMediaUrl(result.image_url)}
            createdAt={result.created_at}
            errorMessage={result.error_message}
            cropName={result.crop_name}
            cropStatus={result.crop_status}
            confidenceLevel={result.confidence_level}
            symptoms={result.symptoms}
            alternatives={result.alternatives}
            modelVersion={result.model_version}
            modelDisplay={result.model_display}
          />
          {result.status === "completed" &&
            result.predicted_label !== "Not a crop" &&
            result.predicted_label !== "Unclear" && (
              <div className="flex items-start gap-2.5 text-sm text-success bg-success/10 border border-success/30 rounded-lg px-3.5 py-2.5">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Analysis saved to your history.</span>
              </div>
            )}
        </div>
      )}
    </div>
  );
}