"use client";

import { Plus } from "lucide-react";

/**
 * "Manuel Puan Ekle/Çıkar" trigger for the admin customer detail page.
 *
 * The trigger used to live inline in `CustomerDetailHeader`, which is a
 * Server Component. A Server Component cannot carry an `onClick` handler
 * — Next rejects it with "Event handlers cannot be passed to Client
 * Component props" and the whole route 500'd. The handler lives here
 * instead; the button still only dispatches the `loyalty-adjust:open`
 * window event that `LoyaltyAdjustDialog` listens for, so the dialog
 * stays the single client island on the page.
 */
export function LoyaltyAdjustTrigger({ customerId }: { customerId: number }) {
  return (
    <button
      type="button"
      onClick={() => {
        window.dispatchEvent(
          new CustomEvent("loyalty-adjust:open", {
            detail: { id: customerId },
          }),
        );
      }}
      className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
    >
      <Plus className="h-4 w-4" aria-hidden />
      Manuel Puan Ekle/Çıkar
    </button>
  );
}
