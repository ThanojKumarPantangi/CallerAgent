import { forwardRef } from "react";
import { cn } from "@/lib/utils";

const variantStyles = {
  primary:
    "bg-teal-600 text-white hover:bg-teal-500 focus-visible:ring-teal-500 dark:bg-teal-500 dark:text-[#042F2E] dark:hover:bg-teal-400 font-semibold",
  secondary:
    "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 focus-visible:ring-teal-500 dark:bg-[#181B24] dark:text-zinc-200 dark:border-white/[0.1] dark:hover:bg-[#1E222E] dark:hover:border-white/[0.16]",
  danger:
    "bg-rose-600 text-white hover:bg-rose-500 focus-visible:ring-rose-500 dark:bg-rose-500/90 dark:hover:bg-rose-500",
  ghost:
    "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-teal-500 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100",
};

const sizeStyles = {
  sm: "px-3 py-1.5 text-xs sm:text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-5 py-2.5 text-sm sm:text-base",
};

export const Button = forwardRef(
  ({ variant = "primary", size = "md", className, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium transition-colors cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#090A0F]",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      disabled={disabled}
      {...props}
    />
  )
);

Button.displayName = "Button";
