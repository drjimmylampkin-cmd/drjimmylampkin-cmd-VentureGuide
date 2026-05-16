import { useReducedMotion } from "framer-motion";

/**
 * Single source of truth for motion preferences across the app.
 *
 * Returns the Framer Motion variants AND a set of common derived
 * values (scale/y deltas) so each component doesn't have to roll its
 * own ternary. Re-exports `useReducedMotion` so callers don't import
 * Framer directly just to check.
 *
 * @example
 *   const { reduce, fade, slideUp } = useMotionPreference();
 *   <motion.div {...fade} />
 *   <motion.button whileHover={reduce ? undefined : { scale: 1.05 }} />
 */
export function useMotionPreference() {
  const reduce = useReducedMotion() ?? false;

  return {
    /** True when the user has set prefers-reduced-motion: reduce. */
    reduce,

    /** Standard opacity fade — no movement when reduced. */
    fade: reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
          transition: { duration: 0.3 },
        },

    /** Slide-up entrance — flattens to fade-only when reduced. */
    slideUp: reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: -10 },
          transition: { duration: 0.3 },
        },

    /** Card hover-lift (use with whileHover). */
    hoverLift: reduce ? undefined : { scale: 1.02, y: -2 },

    /** Press-down feedback (use with whileTap). */
    tapPress: reduce ? undefined : { scale: 0.98 },

    /** Stagger delay multiplier — 0 when reduced so children animate together. */
    stagger: (index: number) => (reduce ? 0 : index * 0.05),
  } as const;
}
