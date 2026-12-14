"use client";

import { ChefHat, LogOut } from "lucide-react";

import { KitchenClock } from "../../../_components/KitchenClock";

import { LiveStatus } from "./LiveStatus";
import { ServiceControls } from "./ServiceControls";

export interface KitchenTopBarProps {
  /** The venue whose kitchen this is; shown under the title. */
  businessName: string;
  /** Logout form action: a server-issued POST. */
  logoutAction: (formData: FormData) => void;
  /** Polls that failed in a row; 0 means the connection is fine. */
  failures: number;
  /** When the board last got fresh orders (browser clock, ms). */
  lastUpdateMs: number | null;
  /** A new order nobody has touched yet: the bell rings while this is true. */
  alertActive: boolean;
  /** The board's bottom strip shows whether the bell is armed. */
  onServiceChange?: (running: boolean) => void;
}

/**
 * The top bar of the kitchen screen: what this screen is, whether it is alive,
 * the time, and the three controls the cook needs (sound, full screen, end of
 * service) — everything a tablet needs within one thumb's reach.
 */
export function KitchenTopBar({
  businessName,
  logoutAction,
  failures,
  lastUpdateMs,
  alertActive,
  onServiceChange,
}: KitchenTopBarProps) {
  return (
    <header className="sticky top-0 z-nav flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b-2 border-border bg-surface px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <ChefHat className="h-6 w-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold leading-tight text-text">Mutfak Panosu</h1>
          <p className="truncate text-base leading-tight text-muted">{businessName}</p>
        </div>
        <LiveStatus failures={failures} lastUpdateMs={lastUpdateMs} variant="pill" />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
        <KitchenClock className="text-3xl font-bold" />
        <ServiceControls alertActive={alertActive} onServiceChange={onServiceChange} hint={false} />
        <form action={logoutAction}>
          <button
            type="submit"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-input px-4 text-lg font-semibold text-text transition active:scale-[0.98]"
          >
            <LogOut className="h-5 w-5" aria-hidden />
            Çıkış yap
          </button>
        </form>
      </div>
    </header>
  );
}
