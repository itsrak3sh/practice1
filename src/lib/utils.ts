import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeDays(
  isoDate: string,
  referenceDate: Date = new Date()
): string {
  const diffMs = referenceDate.getTime() - new Date(isoDate).getTime();
  const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  if (days === 0) return "today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function getScoreTone(score: number): {
  label: string;
  badgeClass: string;
  barClass: string;
} {
  if (score >= 85) {
    return {
      label: "Prime Starter",
      badgeClass:
        "border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
      barClass: "bg-emerald-500",
    };
  }
  if (score >= 65) {
    return {
      label: "Strong Fit",
      badgeClass:
        "border-sky-500/30 bg-sky-500/12 text-sky-600 dark:text-sky-400",
      barClass: "bg-sky-500",
    };
  }
  if (score >= 45) {
    return {
      label: "Moderate",
      badgeClass:
        "border-amber-500/30 bg-amber-500/12 text-amber-600 dark:text-amber-400",
      barClass: "bg-amber-500",
    };
  }
  return {
    label: "Challenging",
    badgeClass:
      "border-zinc-500/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
    barClass: "bg-zinc-500",
  };
}
