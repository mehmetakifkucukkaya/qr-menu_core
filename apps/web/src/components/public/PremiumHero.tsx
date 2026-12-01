import clsx from "clsx";
import { MapPin, UtensilsCrossed } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { mediaSrc } from "@/lib/media-url";
import type {
  LocaleCode,
  PublicMenuBusiness,
  PublicMenuCta,
} from "@/types/menu";
import { BusinessMark } from "./BusinessMark";
import { ContactActions } from "./ContactActions";

interface PremiumHeroProps {
  business: PublicMenuBusiness;
  cta: PublicMenuCta;
  locale?: LocaleCode;
  /** Name of the menu being shown (a venue can publish several). */
  menuName?: string | null;
}

/**
 * PremiumHero — the venue's identity block at the top of the public menu.
 *
 *   ┌──────────────────────────────────────────┐
 *   │  cover (photo, or brand artwork)         │  ← the sticky header floats
 *   │                                          │    over this, transparent
 *   │ ┌────┐                                   │
 *   └─┤logo├───────────────────────────────────┘
 *     └────┘
 *     Venue name (serif)
 *     Description · address
 *     [Yol tarifi] [Ara] [WhatsApp] [Instagram]
 *
 * Everything shown comes from the tenant's own data; an action tile appears
 * only when its data exists. (The design mock's hard-coded copy — "Servis
 * Aktif", opening hours, "Masa #08", a chef's name — was removed in Faz 0,
 * ANALYSIS_1 F-13, and the WhatsApp tile used to be a dead `#contact` link,
 * F-14: it now opens the tenant's real WhatsApp number.)
 *
 * Per-business theme variables live on the outer `<main>` in `page.tsx`, so
 * the whole menu (hero, chips, item cards, prices, buttons, cart) shares the
 * tenant's palette.
 */
export function PremiumHero({
  business,
  cta,
  locale = "tr",
  menuName,
}: PremiumHeroProps) {
  const hasRealCover =
    Boolean(business.cover_image) && !business.cover_image!.startsWith("data:");

  const description = business.description?.trim() ?? "";
  const address = business.address?.trim() ?? "";

  return (
    <section
      className="relative w-full border-b border-border/80 bg-background font-body text-text"
      aria-labelledby="business-name"
    >
      {/* ── Cover ─────────────────────────────────────────────── */}
      <div
        className={clsx(
          "relative overflow-hidden bg-primary",
          // A photo earns more height; brand artwork stays a slim band.
          hasRealCover ? "h-48 sm:h-64 lg:h-80" : "h-40 sm:h-48 lg:h-56",
        )}
      >
        {hasRealCover ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={mediaSrc(business.cover_image) ?? undefined}
            alt=""
            aria-hidden
            data-hero-cover=""
            className="absolute inset-0 h-full w-full object-cover"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        ) : (
          <CoverArtwork />
        )}
        {/* Darkens a photo so the floating header buttons stay legible on any
            image and softly fades the lower edge into the identity block. */}
        {hasRealCover ? (
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/35"
          />
        ) : null}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-background/20 to-transparent"
        />
      </div>

      {/* ── Identity ──────────────────────────────────────────── */}
      <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-6 sm:pb-8">
        <BusinessMark
          name={business.name}
          logo={business.logo}
          loading="eager"
          className="relative z-raised -mt-12 h-24 w-24 rounded-3xl bg-surface shadow-xl ring-[5px] ring-background sm:-mt-16 sm:h-28 sm:w-28"
          initialClassName="text-4xl sm:text-5xl"
        />

        {/* On a phone this is one column. From `lg` the identity and the
            contact tiles sit side by side: the full-width cover above is
            followed by a row of text and a column of actions, instead of a
            narrow column of text with a large empty right half. */}
        <div className="mt-4 sm:mt-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8 xl:gap-12">
          <div className="lg:col-span-7">
            {menuName ? (
              <Badge
                tone="primary"
                icon={<UtensilsCrossed className="h-3 w-3" aria-hidden />}
                className="mb-3"
              >
                {menuName}
              </Badge>
            ) : null}
            <h1
              id="business-name"
              className="font-heading text-[2rem] font-semibold leading-[1.1] tracking-tight text-text sm:text-5xl"
            >
              {business.name}
            </h1>
            {description ? (
              <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
            {address ? (
              <p className="mt-3 flex max-w-2xl items-start gap-2 text-sm text-muted">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-outline"
                  aria-hidden
                />
                <span>{address}</span>
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-5">
            <ContactActions
              variant="tiles"
              business={business}
              cta={cta}
              locale={locale}
              className="mt-6 sm:max-w-xl lg:mt-1 lg:max-w-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Brand artwork shown when the venue has no cover photo: layered brand-colour
 * glows over a dotted grid. Pure CSS (no image request, no data-URI weight).
 */
function CoverArtwork() {
  return (
    <div aria-hidden className="absolute inset-0">
      <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-accent" />
      <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full bg-secondary/50 mix-blend-screen blur-3xl" />
      <div className="absolute -bottom-32 left-1/4 h-80 w-96 rounded-full bg-accent blur-3xl" />
      <div
        className="absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        style={{
          backgroundImage:
            "radial-gradient(rgb(255 255 255 / 0.22) 1px, transparent 1.5px)",
          backgroundSize: "20px 20px",
        }}
      />
    </div>
  );
}
