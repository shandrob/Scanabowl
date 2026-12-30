import type { Grade } from "@/lib/scoring/types";

export function scoreColorHex(score: number): string {
  if (score >= 85) return "#15803D";
  if (score >= 75) return "#047857";
  if (score >= 50) return "#B45309";
  if (score >= 35) return "#C2410C";
  return "#B91C1C";
}

export function gradeColorHex(grade: Grade): string {
  switch (grade) {
    case "A":
      return "#15803D";
    case "B":
      return "#047857";
    case "C":
      return "#B45309";
    case "D":
      return "#C2410C";
    default:
      return "#B91C1C";
  }
}

/**
 * Solid rectangular score block with white tabular digits (ScanABowl v2 score device).
 * Circular score rings remain reserved for partner Siegel badges.
 */
export function ScoreBlock({
  score,
  size = "md",
  ariaLabel,
}: {
  score: number;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  const bg = scoreColorHex(score);
  const dims = size === "sm" ? "h-10 w-12 text-lg" : "h-12 w-14 text-[22px]";
  return (
    <span
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      style={{ backgroundColor: bg }}
      className={`inline-flex shrink-0 items-center justify-center rounded font-display font-bold tabular-nums leading-none text-white ${dims}`}
    >
      {score}
    </span>
  );
}

/**
 * Minimal 0–100 hairline ruler with a vertical score marker.
 */
export function ScoreRuler({
  score,
  className = "",
}: {
  score: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = scoreColorHex(clamped);
  return (
    <div aria-hidden="true" className={`relative h-[2px] w-full bg-line ${className}`}>
      <div className="absolute left-0 top-0 h-[2px]" style={{ width: `${clamped}%`, backgroundColor: color }} />
      <div
        className="absolute top-[-5px] h-3 w-[3px] -translate-x-1/2"
        style={{ left: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}
