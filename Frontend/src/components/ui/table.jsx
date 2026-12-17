import { cn } from "@/lib/utils";

export function Table({ children, className, ...props }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("min-w-full divide-y divide-gray-200 dark:divide-gray-800", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, className, ...props }) {
  return (
    <thead className={cn("bg-gray-50 dark:bg-gray-800/60", className)} {...props}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className, ...props }) {
  return (
    <tbody
      className={cn("divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-900", className)}
      {...props}
    >
      {children}
    </tbody>
  );
}

export function TableRow({ children, className, ...props }) {
  return (
    <tr className={cn("hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors", className)} {...props}>
      {children}
    </tr>
  );
}

export function TableHead({ children, className, ...props }) {
  return (
    <th
      className={cn(
        "px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400",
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
      className={cn("px-4 py-3 text-sm text-gray-900 whitespace-nowrap dark:text-gray-100", className)}
      {...props}
    >
      {children}
    </td>
  );
}
