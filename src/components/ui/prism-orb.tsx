import { cn } from "@/lib/utils";

/** Decorative spinner: a four-pigment sphere. Pair it with text or a busy state, it carries no label itself. */
export function PrismOrb({ size = "sm", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  return <span aria-hidden="true" data-size={size} className={cn("orb", className)} />;
}

/** Page or panel level loading state: a large orb and a visible label, announced to screen readers. */
export function LoadingState({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("loading-state", className)}>
      <PrismOrb size="lg" />
      <span>{label}</span>
    </div>
  );
}
