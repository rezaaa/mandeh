import { cn } from "@/lib/utils";

/** Gold monogram — the letter قاف set in Markazi on a lit tile */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative grid place-items-center overflow-hidden rounded-2xl bg-linear-to-br from-[oklch(0.88_0.12_84)] via-primary to-[oklch(0.66_0.13_62)] text-primary-foreground shadow-[0_10px_30px_-10px_oklch(0.82_0.125_78/0.55),inset_0_1px_0_oklch(1_0_0/0.45)]",
        className,
      )}
    >
      <span className="font-display text-[1.7em] font-bold leading-none translate-y-[0.08em]">
        ق
      </span>
    </div>
  );
}
