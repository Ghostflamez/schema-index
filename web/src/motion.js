export const motionQuery = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion() {
  return document.documentElement.dataset.reduceMotion !== undefined ||
    !!globalThis.matchMedia?.(motionQuery).matches;
}

export function applyMotionSetting(value) {
  const root=document.documentElement;
  if (value==='always') root.dataset.reduceMotion='';
  else delete root.dataset.reduceMotion;
  if (prefersReducedMotion()) {
    for (const animation of document.getAnimations?.() ?? []) animation.cancel();
  }
}
