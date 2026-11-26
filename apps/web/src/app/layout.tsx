import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

/**
 * Velouté design system pairing (D-035 / Sprint G):
 *   • Playfair Display — editorial headings, brand titles
 *   • Plus Jakarta Sans — functional UI body, prices (tabular)
 *
 * Loaded through `next/font`, so the woff2 files are downloaded at build
 * time and served from our own origin. The old `<link>` to
 * fonts.googleapis.com sent every visitor's browser to Google - a third
 * party request on a page that holds a restaurant's menu and its
 * customers' data (KVKK), one more DNS/TLS handshake before the first
 * paint, and a dependency that can fail without us noticing.
 */
const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-heading",
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});

/**
 * The root layout is responsible for four Sprint 12A concerns:
 *   1. Google Fonts pairing (Playfair Display SC heading + Karla body)
 *      with the canonical preconnect hints — keeps LCP honest.
 *   2. `data-theme` SSR — read the user's chosen theme from the
 *      `qr-menu-theme` cookie (set by `useThemeStore`'s `persist`
 *      middleware on the client) and write it onto `<html>` so the
 *      first paint already matches the user's preference. No FOUC.
 *   3. A skip-to-content link — anchors `<main id="main-content">` so
 *      keyboard users can jump past the admin nav / sticky header.
 *   4. The `<ThemeProvider>` wrapper — picks up live theme changes
 *      from the Zustand store on the client and toggles the
 *      `data-theme` attribute as needed.
 *
 * Reading cookies here forces the route into dynamic rendering, which is
 * already the case for the admin shell (`force-dynamic` on the inner
 * layout) and the public menu page (server-fetches menu payload per
 * request), so there is no extra build-time regression.
 */

export const metadata: Metadata = {
  title: {
    default: "QR Menü",
    template: "%s · QR Menü",
  },
  description:
    "Modern Cafe için mobil-first dijital menü — QR kod ile açılır, TR/EN çoklu dil, gerçek zamanlı fiyat güncellemesi.",
  applicationName: "QR Menü",
  keywords: ["qr menu", "dijital menü", "cafe", "restoran", "modern cafe", "türkiye"],
  authors: [{ name: "Modern Cafe" }],
  creator: "Modern Cafe",
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"),
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: "/",
    siteName: "QR Menü",
    images: [
      {
        url: "/demo-assets/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Modern Cafe dijital menü",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/demo-assets/og-image.jpg"],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/demo-assets/modern-cafe-logo.webp", type: "image/webp" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/demo-assets/modern-cafe-logo.webp",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Disabled user-scalable so accidental pinch doesn't zoom into the
  // pill track during a QR scan. `maximumScale=5` still allows the
  // user to zoom if they need to read a tiny menu description.
  userScalable: true,
  maximumScale: 5,
  themeColor: "#2A4436",
  // iOS Safari 15+ — hint that the page supports dark color scheme.
  colorScheme: "light dark",
};

/** Read the persisted theme preference from the cookie that the
 *  client-side `useThemeStore` writes via Zustand's `persist` middleware.
 *  Falls back to `light` when the cookie is missing or malformed. */
function resolveInitialTheme(): "light" | "dark" | "system" {
  const raw = cookies().get("qr-menu-theme")?.value;
  if (!raw) return "light";
  // The persisted blob is JSON; we only need the `theme` field, so a cheap
  // string scan avoids pulling JSON.parse + validation into the root layout.
  // Acceptable inputs: "light", "dark", "system".
  if (raw.includes('"theme":"dark"')) return "dark";
  if (raw.includes('"theme":"system"')) return "system";
  return "light";
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const initialTheme = resolveInitialTheme();

  return (
    <html
      lang="tr"
      data-theme={initialTheme === "system" ? undefined : initialTheme}
      className={`${playfair.variable} ${jakarta.variable}`}
    >
      <body className="min-h-screen">
        <a href="#main-content" className="skip-to-content">
          İçeriğe geç
        </a>
        <ThemeProvider defaultTheme={initialTheme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}