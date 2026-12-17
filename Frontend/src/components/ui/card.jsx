import { cn } from "@/lib/utils";

export function Card({ children, className }) {
  return (
    <div
      className={cn(
        "bg-white rounded-lg border border-gray-200 shadow-sm dark:bg-gray-900 dark:border-gray-800",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className }) {
  return (
    <div className={cn("px-6 py-4 border-b border-gray-200 dark:border-gray-800", className)}>
      {children}
    </div>
  );
}

export function CardContent({ children, className }) {
  return <div className={cn("px-6 py-4", className)}>{children}</div>;
}

export function CardFooter({ children, className }) {
  return (
    <div
      className={cn(
        "px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-lg dark:border-gray-800 dark:bg-gray-900/60",
        className
      )}
    >
      {children}
    </div>
  );
}
