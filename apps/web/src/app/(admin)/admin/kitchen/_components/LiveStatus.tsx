"use client";

import clsx from "clsx";

import { formatTime } from "@/lib/datetime";

export interface LiveStatusProps {
  /** Polls that failed in a row; 0 means the connection is fine. */
  failures: number;
  /** When the screen last got fresh orders (browser clock, ms); `null` before the first update. */
  lastUpdateMs: number | null;
  /**
   * `pill` is the short form for the top bar ("Canlı"); `line` spells the last
   * update out, for the strip under the board.
   */
  variant?: "pill" | "line";
}

const WITH_SECONDS: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", second: "2-digit" };

const STATE_TEXT = {
  offline: "Bağlantı yok",
  connecting: "Bağlanıyor…",
  live: "Canlı",
} as const;

/**
 * "Canlı · son güncelleme 14:32:40". A board that silently stopped looks just
 * like a quiet kitchen; a time that keeps moving every few seconds tells them
 * apart. When the connection is gone the strip below the title gives the details.
 */
export function LiveStatus({ failures, lastUpdateMs, variant = "line" }: LiveStatusProps) {
  const state = failures > 0 ? "offline" : lastUpdateMs === null ? "connecting" : "live";

  const dot = (
    <span
      aria-hidden
      className={clsx(
        "h-3 w-3 shrink-0 rounded-full",
        state === "offline" ? "bg-danger" : state === "live" ? "bg-success" : "bg-outline",
      )}
    />
  );

  if (variant === "pill") {
    return (
      <span
        data-live={state}
        className={clsx(
          "inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-lg font-bold",
          state === "offline"
            ? "border-danger bg-danger-soft text-danger"
            : state === "live"
              ? "border-success bg-success-soft text-success"
              : "border-border bg-surface-high text-muted",
        )}
      >
        {dot}
        {STATE_TEXT[state]}
      </span>
    );
  }

  return (
    <p
      data-state={state}
      className={clsx(
        "inline-flex items-center gap-2 text-lg font-semibold",
        state === "offline" ? "text-danger" : "text-muted",
      )}
    >
      {dot}
      {state === "offline"
        ? "Bağlantı yok"
        : state === "connecting"
          ? "Bağlanıyor…"
          : `Canlı · son güncelleme ${formatTime(lastUpdateMs, WITH_SECONDS)}`}
    </p>
  );
}
