/**
 * Converts a tenant's hex theme colors into CSS variable RGB triplets
 * matching `src/styles/tokens.css` (`--color-*`).
 *
 * Kept dependency-free (no `@/` imports) so Node's `--import tsx --test`
 * runner can test it directly.
 */

export interface ThemeColorInput {
  primary_color?: string | null;
  secondary_color?: string | null;
  accent_color?: string | null;
  background_color?: string | null;
  text_color?: string | null;
}

export type Rgb = [number, number, number];

const DEFAULT_BACKGROUND: Rgb = [250, 248, 245]; // #FAF8F5 Linen Cream
const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [26, 30, 33];

/** Parse "#RRGGBB" or "#RGB" into [r, g, b], or null when invalid. */
export function parseHex(hex: string | null | undefined): Rgb | null {
  if (!hex) return null;
  const cleaned = hex.replace("#", "").trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/** WCAG 2.1 relative luminance. */
export function luminance([r, g, b]: Rgb): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** White or near-black ink, whichever gives higher contrast on `background`. */
export function readableOn(background: Rgb): Rgb {
  return contrast(background, WHITE) >= contrast(background, INK) ? WHITE : INK;
}

/** Mix `foreground` into `background` at `ratio` (0..1) for soft tint fills. */
export function blendRgb(foreground: Rgb, background: Rgb, ratio: number): Rgb {
  return [
    Math.round(foreground[0] * ratio + background[0] * (1 - ratio)),
    Math.round(foreground[1] * ratio + background[1] * (1 - ratio)),
    Math.round(foreground[2] * ratio + background[2] * (1 - ratio)),
  ];
}

/**
 * Derive inline CSS custom properties from a tenant's ThemeConfig so the
 * whole public menu page reflects the venue's palette.
 */
export function themeVars(
  theme: ThemeColorInput | null | undefined,
): Record<string, string> {
  if (!theme) return {};

  const vars: Record<string, string> = {};
  const fields: Array<[string | null | undefined, string]> = [
    [theme.primary_color, "--color-primary"],
    [theme.secondary_color, "--color-secondary"],
    [theme.accent_color, "--color-accent"],
    [theme.background_color, "--color-background"],
    [theme.text_color, "--color-text"],
  ];

  for (const [hex, name] of fields) {
    const rgb = parseHex(hex);
    if (rgb) vars[name] = rgb.join(" ");
  }

  const bg = parseHex(theme.background_color) ?? DEFAULT_BACKGROUND;
  if (parseHex(theme.background_color)) {
    vars["--color-bg-base"] = bg.join(" ");
  }

  const primary = parseHex(theme.primary_color);
  if (primary) {
    vars["--color-primary-foreground"] = readableOn(primary).join(" ");
    vars["--color-primary-soft"] = blendRgb(primary, bg, 0.12).join(" ");
    vars["--color-shadow-color"] = primary.join(" ");
  }

  const secondary = parseHex(theme.secondary_color);
  if (secondary) {
    vars["--color-secondary-soft"] = blendRgb(secondary, bg, 0.12).join(" ");
  }

  return vars;
}
