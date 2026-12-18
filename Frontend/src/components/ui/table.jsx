import { cn } from "@/lib/utils";

export function Table({ children, className, ...props }) {
  return (
    <div className="overflow-x-auto">
      <table
        className={cn("min-w-full divide-y divide-zinc-200 dark:divide-white/[0.07]", className)}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, className, ...props }) {
  return (
    <thead className={cn("bg-zinc-50/80 dark:bg-white/[0.025]", className)} {...props}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className, ...props }) {
  return (
    <tbody
      className={cn(
        "divide-y divide-zinc-100 bg-white dark:divide-white/[0.05] dark:bg-transparent",
        className
      )}
      {...props}
    >
      {children}
    </tbody>
  );
}

export function TableRow({ children, className, ...props }) {
  return (
    <tr
      className={cn(
        "hover:bg-zinc-50/80 dark:hover:bg-white/[0.025] transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHead({ children, className, ...props }) {
  return (
    <th
      className={cn(
        "px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap",
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({ children, className, ...props }) {
  return (
    <td
      className={cn("px-4 py-3 text-sm text-zinc-900 whitespace-nowrap dark:text-zinc-100", className)}
      {...props}
    >
      {children}
    </td>
  );
}
