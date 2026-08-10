import { WindowMark } from "./window-mark";

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <WindowMark className="h-10 w-10" />
      <p className="font-display text-lg text-bistre">{title}</p>
      <p className="max-w-sm text-sm text-stone">{description}</p>
    </div>
  );
}
