import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef(({ label, error, className, id, ...props }, ref) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={cn(
          "block w-full rounded-lg border px-3 py-2 text-sm transition-colors",
          "bg-white text-zinc-900 dark:bg-[#181B24] dark:text-[#F4F5F7]",
          "focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500",
          "placeholder:text-zinc-400 dark:placeholder:text-zinc-500",
          error
            ? "border-rose-400 dark:border-rose-500/60"
            : "border-zinc-200 dark:border-white/[0.1]",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
});

Input.displayName = "Input";
