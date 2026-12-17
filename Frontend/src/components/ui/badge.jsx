import { cn } from "@/lib/utils";

const variants = {
  default: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  success: "bg-green-100 text-green-800 dark:bg-green-950/70 dark:text-green-300",
  warning: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/70 dark:text-yellow-300",
  danger: "bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300",
};

export function Badge({ children, variant = "default", className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
