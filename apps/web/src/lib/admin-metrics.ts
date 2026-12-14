/**
 * admin-metrics — the numbers the dashboard and the analytics page show about
 * today's orders.
 *
 * The data comes from the same endpoint the orders page uses
 * (`GET /api/v1/admin/orders/?date=YYYY-MM-DD`), so the panel can never drift
 * from the list. The backend filters on `placed_at__date` in the venue's own
 * time zone, so the day keys are built in that time zone too — a server in
 * UTC must not ask for yesterday's orders.
 *
 * No React, no fetch of its own: plain functions, so they can be unit tested
 * with Node's runner.
 */

import { fetchOrders } from "@/lib/api-admin";

/** The venue's time zone — the same one the backend filters on. */
export const METRIC_TIME_ZONE = "Europe/Istanbul";

export interface DayMetrics {
  /** "2026-12-14" in the venue's time zone — the filter the API expects. */
  key: string;
  /** "Pzt" — the weekday, for the chart. */
  label: string;
  /** Every order placed that day. */
  count: number;
  /** Paid orders only: a cancelled order is not revenue. */
  revenue: number;
  /** The currency of the day's orders. */
  currency: string;
  /** Paid orders that carry a table number. */
  tableCount: number;
  /** Average basket of the paid orders (0 when there is none). */
  averageBasket: number;
}

/** "2026-12-14" for a moment in time, in the venue's time zone. */
export function dayKey(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: METRIC_TIME_ZONE });
}

/** The short weekday name in Turkish, e.g. "Pzt". */
export function dayLabel(date: Date): string {
  return date.toLocaleDateString("tr-TR", { timeZone: METRIC_TIME_ZONE, weekday: "short" });
}

/** Turn one day of orders into the numbers the panel shows. */
export function metricsOf(
  key: string,
  label: string,
  orders: Array<{ total_amount: string; currency: string; table_number: string; status: string }>,
): DayMetrics {
  const paid = orders.filter((order) => order.status !== "cancelled");
  const revenue = paid.reduce((sum, order) => sum + (Number.parseFloat(order.total_amount) || 0), 0);

  return {
    key,
    label,
    count: orders.length,
    revenue,
    currency: paid[0]?.currency ?? orders[0]?.currency ?? "TRY",
    tableCount: paid.filter((order) => order.table_number.trim() !== "").length,
    averageBasket: paid.length > 0 ? revenue / paid.length : 0,
  };
}

/**
 * The last `days` days, oldest first. Each day is one request to the orders
 * endpoint; a day that cannot be read is reported as empty rather than
 * breaking the panel.
 */
export async function fetchRecentDays(
  cookieHeader: string,
  days = 7,
): Promise<DayMetrics[]> {
  const now = Date.now();
  const result: DayMetrics[] = [];
  let failures = 0;

  for (let back = days - 1; back >= 0; back -= 1) {
    const moment = new Date(now - back * 86_400_000);
    const key = dayKey(moment);
    const label = dayLabel(moment);
    try {
      const orders = await fetchOrders({ date: key }, { internal: true, cookieHeader });
      result.push(metricsOf(key, label, orders));
    } catch {
      failures += 1;
      result.push(metricsOf(key, label, []));
    }
  }

  // If not a single day could be read, the backend is not answering — say so
  // by returning nothing, so the panel hides itself instead of showing a
  // cheerful row of zeroes.
  return failures === days ? [] : result;
}
