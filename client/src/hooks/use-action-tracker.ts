import { useCallback } from "react";
import { trackAction, type TrackActionInput } from "@/lib/actions";

/**
 * Returns a memoised tracker bound to a set of defaults (e.g. source,
 * placement, campaign for the current page). Page-level metadata can be
 * supplied once at the top of the component and per-event metadata is
 * merged on top at call time.
 */
export function useActionTracker(
  defaults?: Partial<TrackActionInput>,
): (input: TrackActionInput) => Promise<void> {
  return useCallback(
    (input: TrackActionInput) =>
      trackAction({
        ...defaults,
        ...input,
        metadata: {
          ...defaults?.metadata,
          ...input.metadata,
        },
      }),
    [defaults],
  );
}
