export interface PrepEstimateInput {
  /** Branch baseline (minutes). */
  basePrepMinutes: number;
  /** Prep minutes of each distinct product line. */
  itemPrepMinutes: readonly number[];
  totalQuantity: number;
  /** Orders already accepted and not yet ready at this branch. */
  activeOrdersAhead: number;
  /** Average observed confirm→ready minutes of recent orders, or null when not enough data. */
  historicalAvgMinutes: number | null;
}

export interface PrepEstimate {
  minutes: number;
  breakdown: { kitchen: number; complexity: number; queue: number; historical: number | null };
}

/** Minutes added per order waiting ahead (kitchens work several orders in parallel). */
export const QUEUE_MINUTES_PER_ORDER = 1.5;

/**
 * Transparent statistical estimate (no machine learning claimed):
 *   kitchen   = max(branch baseline, slowest item)
 *   complexity= +0.5 min per extra unit, capped at 10
 *   queue     = +1.5 min per active order ahead, capped at 45
 *   With history: kitchen+complexity is blended 50/50 with the branch's recent real average.
 * Result is rounded up and clamped to [5, 180] minutes.
 */
export function estimatePrepMinutes(input: PrepEstimateInput): PrepEstimate {
  const kitchen = Math.max(input.basePrepMinutes, ...input.itemPrepMinutes, 0);
  const complexity = Math.min(10, 0.5 * Math.max(0, input.totalQuantity - 1));
  const queue = Math.min(45, QUEUE_MINUTES_PER_ORDER * Math.max(0, input.activeOrdersAhead));
  const work =
    input.historicalAvgMinutes === null
      ? kitchen + complexity
      : 0.5 * (kitchen + complexity) + 0.5 * input.historicalAvgMinutes;
  const minutes = Math.min(180, Math.max(5, Math.ceil(work + queue)));
  return {
    minutes,
    breakdown: { kitchen, complexity, queue, historical: input.historicalAvgMinutes },
  };
}
