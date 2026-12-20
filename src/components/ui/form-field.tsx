"use client";

import * as React from "react";
import { CheckCircle2, Loader2, UploadCloud } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <Label htmlFor={htmlFor} required={required} className="block">
          {label}
        </Label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

interface FileUploadDropzoneProps {
  id: string;
  label: string;
  accept?: string;
  disabled?: boolean;
  uploading?: boolean;
  uploaded?: boolean;
  uploadedLabel?: string;
  helperText?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function FileUploadDropzone({
  id,
  label,
  accept = "image/jpeg,image/png",
  disabled,
  uploading,
  uploaded,
  uploadedLabel = "File uploaded successfully",
  helperText = "JPG or PNG up to 5MB",
  onChange,
}: FileUploadDropzoneProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="block">
        {label}
      </Label>
      <label
        htmlFor={id}
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-all cursor-pointer",
          uploaded
            ? "border-emerald-300 bg-emerald-50/50 text-emerald-800"
            : "border-slate-300 bg-slate-50/60 hover:border-emerald-500 hover:bg-emerald-50/30 text-slate-600",
          disabled && "pointer-events-none opacity-60"
        )}
      >
        <input
          id={id}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={onChange}
          className="sr-only"
        />
        {uploading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            <span className="text-xs font-semibold text-slate-700">Uploading...</span>
          </>
        ) : uploaded ? (
          <>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span className="text-xs font-semibold text-emerald-700">{uploadedLabel}</span>
            <span className="text-[11px] text-emerald-600/80">Click to replace file</span>
          </>
        ) : (
          <>
            <UploadCloud className="h-5 w-5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700">Click to upload {label.toLowerCase()}</span>
            <span className="text-[11px] text-slate-500">{helperText}</span>
          </>
        )}
      </label>
    </div>
  );
}
