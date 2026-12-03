export const MOTION_DURATION = {
  fast: 0.18,
  base: 0.25,
  slow: 0.3,
} as const;

export const MOTION_EASE = {
  enter: "power2.out",
  snappy: "power2.out",
  exit: "power2.in",
} as const;

export const MOTION_STAGGER = {
  tight: 0.025,
  normal: 0.035,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
