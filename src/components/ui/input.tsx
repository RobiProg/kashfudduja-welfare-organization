"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  leadingIcon?: React.ReactNode;
  prefixText?: string;
  trailing?: React.ReactNode;
}

const baseInputClasses =
  "flex h-10.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-2xs transition-all file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-slate-700 hover:border-slate-300 placeholder:text-slate-400 focus-visible:outline-none focus-visible:border-emerald-600 focus-visible:ring-3 focus-visible:ring-emerald-600/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, leadingIcon, prefixText, trailing, ...props }, ref) => {
    const hasAffix = Boolean(leadingIcon || prefixText || trailing);

    if (!hasAffix) {
      return (
        <input
          type={type}
          aria-invalid={error || undefined}
          className={cn(
            baseInputClasses,
            error && "border-rose-400 focus-visible:border-rose-500 focus-visible:ring-rose-500/15",
            className
          )}
          ref={ref}
          {...props}
        />
      );
    }

    return (
      <div
        className={cn(
          "flex h-10.5 w-full items-center overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs transition-all hover:border-slate-300 focus-within:border-emerald-600 focus-within:ring-3 focus-within:ring-emerald-600/15",
          error && "border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/15",
          props.disabled && "cursor-not-allowed bg-slate-50 opacity-75"
        )}
      >
        {leadingIcon && (
          <span className="pl-3.5 text-slate-400 shrink-0 flex items-center">{leadingIcon}</span>
        )}
        {prefixText && (
          <span className="border-r border-slate-200 bg-slate-50 px-3 h-full flex items-center text-xs font-semibold text-slate-600 shrink-0 select-none">
            {prefixText}
          </span>
        )}
        <input
          type={type}
          aria-invalid={error || undefined}
          className={cn(
            "h-full w-full bg-transparent px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-500",
            leadingIcon && "pl-2.5",
            trailing && "pr-2",
            className
          )}
          ref={ref}
          {...props}
        />
        {trailing && <span className="pr-2.5 shrink-0 flex items-center">{trailing}</span>}
      </div>
    );
  }
);
Input.displayName = "Input";

const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type" | "trailing">>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);

    return (
      <Input
        ref={ref}
        type={visible ? "text" : "password"}
        className={className}
        trailing={
          <button
            type="button"
            tabIndex={-1}
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible((prev) => !prev)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        }
        {...props}
      />
    );
  }
);
PasswordInput.displayName = "PasswordInput";

export { Input, PasswordInput };
