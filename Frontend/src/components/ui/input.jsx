import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef(({ label, error, className, id, ...props }, ref) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={cn(
          "block w-full rounded-md border px-3 py-2 text-sm shadow-sm transition-colors",
          "bg-white text-gray-900 dark:bg-gray-800 dark:text-gray-100",
          "focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500",
          "placeholder:text-gray-400 dark:placeholder:text-gray-500",
          error ? "border-red-300 dark:border-red-700" : "border-gray-300 dark:border-gray-700",
          className
        )}
        {...props}
      />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
});

Input.displayName = "Input";
