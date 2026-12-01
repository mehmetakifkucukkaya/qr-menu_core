"use client";

import clsx from "clsx";
import { Instagram, MapPin, MessageCircle, Phone } from "lucide-react";
import type { ReactNode } from "react";

import { trackEvent } from "@/lib/events";
import { getPublicCopy } from "@/lib/public-i18n";
import type { LocaleCode, PublicMenuBusiness, PublicMenuCta } from "@/types/menu";

interface ContactActionsProps {
  business: Pick<PublicMenuBusiness, "phone" | "address" | "google_maps_url">;
  cta: PublicMenuCta;
  locale?: LocaleCode;
  /**
   * tiles — equal-width labelled tiles under the hero title
   * icons — compact round buttons for the bottom dock
   */
  variant: "tiles" | "icons";
  className?: string;
}

interface Action {
  key: string;
  label: string;
  href: string;
  external: boolean;
  icon: ReactNode;
  onClick?: () => void;
}

/** Digits only, the form `https://wa.me/` expects. */
function whatsappHref(raw: string): string {
  return `https://wa.me/${raw.replace(/[^\d]/g, "")}`;
}

/**
 * Builds the list of contact actions from tenant data. An action appears only
 * when its data exists — nothing is hard-coded and nothing is a dead link.
 */
function buildActions(
  business: ContactActionsProps["business"],
  cta: PublicMenuCta,
  iconClass: string,
  locale: LocaleCode = "tr",
): Action[] {
  const copy = getPublicCopy(locale);
  const actions: Action[] = [];

  const address = business.address?.trim();
  const mapsUrl = business.google_maps_url?.trim();
  if (mapsUrl || address) {
    actions.push({
      key: "directions",
      label: copy.directions,
      href:
        mapsUrl ||
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address!)}`,
      external: true,
      icon: <MapPin className={iconClass} aria-hidden />,
    });
  }

  const phone = (cta.call_phone || business.phone || "").trim();
  if (phone) {
    actions.push({
      key: "call",
      label: copy.call,
      href: `tel:${phone.replace(/\s+/g, "")}`,
      external: false,
      icon: <Phone className={iconClass} aria-hidden />,
      onClick: () => trackEvent("phone_click"),
    });
  }

  const whatsapp = cta.whatsapp?.trim();
  if (whatsapp) {
    actions.push({
      key: "whatsapp",
      label: "WhatsApp",
      href: whatsappHref(whatsapp),
      external: true,
      icon: <MessageCircle className={iconClass} aria-hidden />,
      onClick: () => trackEvent("whatsapp_click"),
    });
  }

  const instagram = cta.instagram?.trim();
  if (instagram) {
    actions.push({
      key: "instagram",
      label: "Instagram",
      href: instagram,
      external: true,
      icon: <Instagram className={iconClass} aria-hidden />,
    });
  }

  return actions;
}

/** True when the bottom dock has a call or WhatsApp button to show. */
export function hasDockContact(
  business: ContactActionsProps["business"],
  cta: PublicMenuCta,
): boolean {
  return buildActions(business, cta, "").some(
    (a) => a.key === "call" || a.key === "whatsapp",
  );
}

/**
 * ContactActions — directions / call / WhatsApp / Instagram, one component for
 * both the hero (labelled tiles) and the bottom dock (icon buttons), so the
 * links, tracking and availability rules can never drift apart.
 */
export function ContactActions({
  business,
  cta,
  locale = "tr",
  variant,
  className,
}: ContactActionsProps) {
  const actions = buildActions(
    business,
    cta,
    variant === "tiles" ? "h-5 w-5" : "h-[1.35rem] w-[1.35rem]",
    locale,
  );
  if (actions.length === 0) return null;

  if (variant === "icons") {
    return (
      <>
        {actions
          .filter((a) => a.key === "call" || a.key === "whatsapp")
          .map((action) => (
            <a
              key={action.key}
              href={action.href}
              target={action.external ? "_blank" : undefined}
              rel={action.external ? "noopener noreferrer" : undefined}
              onClick={action.onClick}
              aria-label={action.label}
              className={clsx(
                "inline-flex h-11 w-11 items-center justify-center rounded-full text-primary",
                "transition duration-200 hover:bg-primary-soft active:scale-95",
                className,
              )}
            >
              {action.icon}
            </a>
          ))}
      </>
    );
  }

  return (
    <ul
      className={clsx(
        "grid gap-2.5",
        // Phones: the tiles sit in a row under the title. From `lg` the hero
        // puts them in its own column, so they become a compact block there.
        actions.length >= 4
          ? "grid-cols-4 lg:grid-cols-2"
          : actions.length === 3
            ? "grid-cols-3 lg:grid-cols-3"
            : actions.length === 2
              ? "grid-cols-2 lg:grid-cols-2"
              : "grid-cols-1",
        className,
      )}
    >
      {actions.map((action) => (
        <li key={action.key}>
          <a
            href={action.href}
            target={action.external ? "_blank" : undefined}
            rel={action.external ? "noopener noreferrer" : undefined}
            onClick={action.onClick}
            className={clsx(
              "group flex h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface text-[0.8125rem] font-semibold text-text",
              "shadow-card ring-1 ring-border/80 transition-[box-shadow,transform,border-color] duration-200 ease-out-expo",
              "hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/25 active:scale-[0.97] active:shadow-sm",
              "sm:h-[3.75rem] sm:flex-row sm:justify-start sm:gap-3 sm:px-3.5",
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground sm:h-9 sm:w-9">
              {action.icon}
            </span>
            <span className="truncate">{action.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
