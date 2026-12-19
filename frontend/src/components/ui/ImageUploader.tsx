import { useRef, useState } from "react";
import { Upload, Camera, X, Image as ImageIcon } from "lucide-react";

type Props = {
  onFile: (file: File | null, preview: string | null) => void;
  preview: string | null;
  disabled?: boolean;
};

export default function ImageUploader({ onFile, preview, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    if (!f) return;
    const url = URL.createObjectURL(f);
    onFile(f, url);
  }

  function clear() {
    if (preview) URL.revokeObjectURL(preview);
    onFile(null, null);
    if (fileRef.current) fileRef.current.value = "";
    if (cameraRef.current) cameraRef.current.value = "";
  }

  if (preview) {
    return (
      <div className="relative">
        <img
          src={preview}
          alt="Preview"
          className="max-h-80 rounded-md border border-border mx-auto"
        />
        <button
          type="button"
          onClick={clear}
          aria-label="Remove image"
          disabled={disabled}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-surface border border-border grid place-items-center text-text-muted hover:text-error transition-colors shadow-sm disabled:opacity-40"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Drop/upload zone */}
      <div
        onClick={() => !disabled && fileRef.current?.click()}
        className="border-2 border-dashed border-border hover:border-primary/60 rounded-lg p-8 text-center cursor-pointer transition-colors bg-bg/50"
      >
        <ImageIcon className="w-8 h-8 text-text-muted mx-auto mb-3" />
        <p className="text-sm font-medium text-text">
          Upload a photograph
        </p>
        <p className="text-xs text-text-muted mt-1">
          JPEG, PNG, or WebP — up to 8MB
        </p>
      </div>

      {/* Two actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={disabled}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-border hover:border-primary bg-surface text-sm text-text transition-colors disabled:opacity-50"
        >
          <Upload className="w-4 h-4" />
          Choose file
        </button>

        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          disabled={disabled}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-border hover:border-primary bg-surface text-sm text-text transition-colors disabled:opacity-50"
        >
          <Camera className="w-4 h-4" />
          Take photo
        </button>
      </div>

      {/* Hidden file inputs */}
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
        className="hidden"
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        className="hidden"
      />
    </div>
  );
}