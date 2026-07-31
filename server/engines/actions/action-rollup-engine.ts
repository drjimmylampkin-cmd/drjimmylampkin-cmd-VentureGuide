import { and, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  actionEvents,
  actionRollups,
  outboundLinkEvents,
} from "@shared/schema";
import type { RollupGranularity } from "@shared/action-contracts";

export type { RollupGranularity };

export interface BucketRange {
  bucketStart: Date;
  bucketEnd: Date;
}

/**
 * Compute the canonical bucket boundaries for `now` at the requested
 * granularity. Always returns [start, end) — handlers pass these
 * directly to the engine so the same bucket key is used for both the
 * SELECT aggregation and the rollup row's primary identity.
 */
export function getBucketRange(input: {
  granularity: RollupGranularity;
  now?: Date;
}): BucketRange {
  const now = input.now ?? new Date();
  const start = new Date(now);

  if (input.granularity === "hour") {
    start.setUTCMinutes(0, 0, 0);
  } else if (input.granularity === "day") {
    start.setUTCHours(0, 0, 0, 0);
  } else if (input.granularity === "week") {
    start.setUTCHours(0, 0, 0, 0);
    const day = start.getUTCDay();
    start.setUTCDate(start.getUTCDate() - day);
  } else if (input.granularity === "month") {
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
  }

  const end = new Date(start);
  if (input.granularity === "hour") {
    end.setUTCHours(end.getUTCHours() + 1);
  } else if (input.granularity === "day") {
    end.setUTCDate(end.getUTCDate() + 1);
  } else if (input.granularity === "week") {
    end.setUTCDate(end.getUTCDate() + 7);
  } else if (input.granularity === "month") {
    end.setUTCMonth(end.getUTCMonth() + 1);
  }

  return { bucketStart: start, bucketEnd: end };
}

export interface RollupComputeResult {
  actionRows: number;
  outboundRows: number;
}

/**
 * Aggregate action_events + outbound_link_events for the given bucket
 * and upsert one row per (action_type, target_type, target_id, source,
 * placement, campaign, destination_host) combination.
 *
 * An "all-targets" rollup row leaves most dimensions NULL, so
 * action_rollups_unique_idx is declared NULLS NOT DISTINCT; under the default
 * NULL-distinct semantics the ON CONFLICT arbiter below would never match and
 * every recompute of a bucket would duplicate its rows instead of refreshing
 * them.
 */
export async function computeActionRollups(input: {
  granularity: RollupGranularity;
  bucketStart: Date;
  bucketEnd: Date;
}): Promise<RollupComputeResult> {
  const { granularity, bucketStart, bucketEnd } = input;

  const actionRows = await db
    .select({
      actionType: actionEvents.actionType,
      targetType: actionEvents.targetType,
      targetId: actionEvents.targetId,
      source: actionEvents.source,
      placement: actionEvents.placement,
      campaign: actionEvents.campaign,
      eventCount: sql<number>`count(*)::int`,
      uniqueUsers: sql<number>`count(distinct ${actionEvents.userId})::int`,
      anonymousUsers: sql<number>`count(distinct ${actionEvents.anonymousKey})::int`,
    })
    .from(actionEvents)
    .where(
      and(
        gte(actionEvents.createdAt, bucketStart),
        lt(actionEvents.createdAt, bucketEnd),
      ),
    )
    .groupBy(
      actionEvents.actionType,
      actionEvents.targetType,
      actionEvents.targetId,
      actionEvents.source,
      actionEvents.placement,
      actionEvents.campaign,
    );

  const outboundRows = await db
    .select({
      targetType: outboundLinkEvents.targetType,
      targetId: outboundLinkEvents.targetId,
      placement: outboundLinkEvents.placement,
      campaign: outboundLinkEvents.campaign,
      destinationHost: outboundLinkEvents.destinationHost,
      eventCount: sql<number>`count(*)::int`,
      uniqueUsers: sql<number>`count(distinct ${outboundLinkEvents.userId})::int`,
      anonymousUsers: sql<number>`count(distinct ${outboundLinkEvents.anonymousKey})::int`,
      blockedCount: sql<number>`sum(case when ${outboundLinkEvents.blocked} then 1 else 0 end)::int`,
    })
    .from(outboundLinkEvents)
    .where(
      and(
        gte(outboundLinkEvents.createdAt, bucketStart),
        lt(outboundLinkEvents.createdAt, bucketEnd),
      ),
    )
    .groupBy(
      outboundLinkEvents.targetType,
      outboundLinkEvents.targetId,
      outboundLinkEvents.placement,
      outboundLinkEvents.campaign,
      outboundLinkEvents.destinationHost,
    );

  await db.transaction(async (tx) => {
    for (const row of actionRows) {
      await tx
        .insert(actionRollups)
        .values({
          bucketStart,
          bucketEnd,
          granularity,
          actionType: row.actionType,
          targetType: row.targetType,
          targetId: row.targetId,
          source: row.source,
          placement: row.placement,
          campaign: row.campaign,
          destinationHost: null,
          eventCount: row.eventCount,
          uniqueUsers: row.uniqueUsers,
          anonymousUsers: row.anonymousUsers,
          blockedCount: 0,
          metadata: { kind: "action" },
        })
        .onConflictDoUpdate({
          target: [
            actionRollups.bucketStart,
            actionRollups.bucketEnd,
            actionRollups.granularity,
            actionRollups.actionType,
            actionRollups.targetType,
            actionRollups.targetId,
            actionRollups.source,
            actionRollups.placement,
            actionRollups.campaign,
            actionRollups.destinationHost,
          ],
          set: {
            eventCount: row.eventCount,
            uniqueUsers: row.uniqueUsers,
            anonymousUsers: row.anonymousUsers,
            blockedCount: 0,
            computedAt: new Date(),
          },
        });
    }

    for (const row of outboundRows) {
      await tx
        .insert(actionRollups)
        .values({
          bucketStart,
          bucketEnd,
          granularity,
          actionType: "link_click",
          targetType: row.targetType,
          targetId: row.targetId,
          source: null,
          placement: row.placement,
          campaign: row.campaign,
          destinationHost: row.destinationHost,
          eventCount: row.eventCount,
          uniqueUsers: row.uniqueUsers,
          anonymousUsers: row.anonymousUsers,
          blockedCount: row.blockedCount,
          metadata: { kind: "outbound" },
        })
        .onConflictDoUpdate({
          target: [
            actionRollups.bucketStart,
            actionRollups.bucketEnd,
            actionRollups.granularity,
            actionRollups.actionType,
            actionRollups.targetType,
            actionRollups.targetId,
            actionRollups.source,
            actionRollups.placement,
            actionRollups.campaign,
            actionRollups.destinationHost,
          ],
          set: {
            eventCount: row.eventCount,
            uniqueUsers: row.uniqueUsers,
            anonymousUsers: row.anonymousUsers,
            blockedCount: row.blockedCount,
            computedAt: new Date(),
          },
        });
    }
  });

  return {
    actionRows: actionRows.length,
    outboundRows: outboundRows.length,
  };
}
