import { cn } from "@/lib/utils";

export function WindowMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("text-bistre/20", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="36" height="36" rx="4" stroke="currentColor" strokeWidth="2" />
      <line x1="20" y1="2" x2="20" y2="38" stroke="currentColor" strokeWidth="2" />
      <line x1="2" y1="20" x2="38" y2="20" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
