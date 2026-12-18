import { cn } from "@/lib/utils";

export function Card({ children, className, ...props }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-zinc-200 bg-white dark:border-white/[0.08] dark:bg-[#11131A]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className, ...props }) {
  return (
    <div
      className={cn("px-5 py-4 border-b border-zinc-200 dark:border-white/[0.07]", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardContent({ children, className, ...props }) {
  return (
    <div className={cn("px-5 py-4", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className, ...props }) {
  return (
    <div
      className={cn(
        "px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/70 rounded-b-xl dark:border-white/[0.07] dark:bg-white/[0.02]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
