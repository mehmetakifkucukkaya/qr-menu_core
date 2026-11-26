"use server";

/**
 * Server actions for admin auth (Sprint 4A).
 *
 * These wrap the CSRF + cookie dance so server components and forms
 * can call them without juggling fetch + headers + cookies by hand.
 *
 * Login flow:
 *   1. Get CSRF cookie + token via fetch (browser doesn't have the
 *      cookie yet, so the server-side fetch primes it and forwards it).
 *   2. POST /api/v1/auth/login with credentials + X-CSRFToken header.
 *   3. On success: redirect to ?next= (defaults to /admin/dashboard).
 *
 * Logout flow:
 *   1. Read CSRF token from the existing qr_csrftoken cookie.
 *   2. POST /api/v1/auth/logout.
 *   3. Always redirect to /login (even if the server says 401 — we're
 *      logging out either way).
 *
 * Why a server action instead of client-side fetch?
 *  - Avoids forwarding Set-Cookie headers from fetch to fetch (which
 *    isn't possible without next/cookies + Response clone).
 *  - Cookie writes via server actions land directly in the browser.
 *  - Centralises CSRF handling in one file.
 */

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  AdminApiError,
  fetchCsrfToken,
  login as apiLogin,
  logout as apiLogout,
} from "@/lib/api-admin";
import { parseSetCookie } from "@/lib/set-cookie";

const CSRF_COOKIE = "qr_csrftoken";
const SESSION_COOKIE = "qr_sessionid";
const LOGIN_PATH = "/login";
// "/admin" is the role-aware front door: it redirects to the landing page of
// the signed-in role (dashboard, orders or the kitchen board).
const DEFAULT_NEXT = "/admin";

function resolveBaseUrl(): string {
  return (
    process.env.INTERNAL_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://backend:8000"
  );
}

/** Read the CSRF token from the request cookies. Returns null if absent. */
function readCsrfCookie(): string | null {
  return cookies().get(CSRF_COOKIE)?.value ?? null;
}

/** Read the entire Cookie header so it can be replayed on outgoing fetches. */
function readCookieHeader(): string {
  const all = cookies()
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  return all;
}

/**
 * Sanitize the `next` param to prevent open-redirects — only allow
 * relative paths that start with `/admin`. Anything else falls back to
 * the front door.
 */
function safeNextPath(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_NEXT;
  if (!raw.startsWith("/")) return DEFAULT_NEXT;
  if (!raw.startsWith("/admin")) return DEFAULT_NEXT;
  if (raw.startsWith("//")) return DEFAULT_NEXT; // protocol-relative trick
  return raw;
}

export interface LoginActionResult {
  ok: boolean;
  error?: string;
  /** Echoed back so the client can keep the email prefilled. */
  email?: string;
}

// ---------------------------------------------------------------------------
// Password reset ("şifremi unuttum")
//
// The restaurant owner resets their own password by mail, so a forgotten
// password stops being an agency support ticket.
//
// The request endpoint is CSRF-exempt on the backend (a DRF view without
// SessionAuthentication), so no token is needed here - but the client IP is
// forwarded, because the backend throttles per visitor and behind Caddy
// every request would otherwise look like the Next.js server.
// ---------------------------------------------------------------------------

export interface PasswordResetRequestResult {
  ok: boolean;
  error?: string;
  /** Echoed back so the form can keep the address. */
  email?: string;
  /** The server cannot deliver mail at all (no SMTP host configured). */
  unavailable?: boolean;
}

export interface PasswordResetConfirmResult {
  ok: boolean;
  error?: string;
}

/** The visitor's address as Caddy saw it - the backend throttles on it. */
function forwardedForHeader(): Record<string, string> {
  const forwarded = headers().get("x-forwarded-for");
  return forwarded ? { "X-Forwarded-For": forwarded } : {};
}

export async function requestPasswordResetAction(
  _prev: PasswordResetRequestResult | undefined,
  formData: FormData,
): Promise<PasswordResetRequestResult> {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    return { ok: false, error: "E-posta adresi zorunludur.", email };
  }

  try {
    const response = await fetch(
      `${resolveBaseUrl()}/api/v1/auth/password/reset`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...forwardedForHeader(),
        },
        body: JSON.stringify({ email }),
        redirect: "manual",
      },
    );

    if (response.status === 503) {
      // The backend says it cannot deliver mail (no SMTP host). Telling the
      // owner "we sent you a mail" would be a lie they would report back.
      return {
        ok: false,
        unavailable: true,
        email,
        error:
          "Şifre sıfırlama e-postası şu an gönderilemiyor. Ajansınızla iletişime geçin.",
      };
    }
    if (response.status === 429) {
      return {
        ok: false,
        email,
        error:
          "Çok fazla deneme yaptınız. Lütfen bir saat sonra tekrar deneyin.",
      };
    }
    if (!response.ok) {
      let message = "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.";
      try {
        const body = (await response.json()) as {
          error?: { code: string; message: string };
          detail?: string;
        };
        if (body.error?.message) message = body.error.message;
        else if (body.detail) message = body.detail;
      } catch {
        // body wasn't JSON; keep the default.
      }
      return { ok: false, error: message, email };
    }

    // The backend answers the same way for every address, so this message
    // must not promise anything about the account either.
    return { ok: true, email };
  } catch {
    return {
      ok: false,
      email,
      error: "Sunucuya ulaşılamıyor. Lütfen tekrar deneyin.",
    };
  }
}

export async function resetPasswordAction(
  _prev: PasswordResetConfirmResult | undefined,
  formData: FormData,
): Promise<PasswordResetConfirmResult> {
  const uid = String(formData.get("uid") ?? "");
  const token = String(formData.get("token") ?? "");
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!uid || !token) {
    return {
      ok: false,
      error:
        "Şifre sıfırlama bağlantısı eksik. Lütfen e-postadaki bağlantıyı tekrar açın.",
    };
  }
  if (!newPassword) {
    return { ok: false, error: "Yeni şifre zorunludur." };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: "Şifreler aynı değil." };
  }

  try {
    const response = await fetch(
      `${resolveBaseUrl()}/api/v1/auth/password/reset/confirm`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...forwardedForHeader(),
        },
        body: JSON.stringify({ uid, token, new_password: newPassword }),
        redirect: "manual",
      },
    );

    if (response.status === 429) {
      return {
        ok: false,
        error: "Çok fazla deneme yaptınız. Lütfen biraz sonra tekrar deneyin.",
      };
    }
    if (!response.ok) {
      let message = "Şifre sıfırlanamadı. Lütfen tekrar deneyin.";
      try {
        const body = (await response.json()) as {
          error?: { code: string; message: string };
          detail?: string;
        };
        if (body.error?.message) message = body.error.message;
        else if (body.detail) message = body.detail;
      } catch {
        // body wasn't JSON; keep the default.
      }
      return { ok: false, error: message };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Sunucuya ulaşılamıyor. Lütfen tekrar deneyin.",
    };
  }
}

/**
 * Server action: handle the login form submission.
 * Returns a result object so the client form can render errors without
 * trapping a redirect (Next.js server actions can't both return data and
 * redirect on the same call).
 */
export async function loginAction(
  _prev: LoginActionResult | undefined,
  formData: FormData,
): Promise<LoginActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextRaw = formData.get("next");
  const nextPath = safeNextPath(nextRaw);

  if (!email || !password) {
    return {
      ok: false,
      error: "Email ve şifre zorunludur.",
      email,
    };
  }

  // Set on success and acted on AFTER the try/catch: redirect() works by
  // throwing, and a catch-all would swallow it.
  let redirectTo: string | null = null;

  try {
    // Step 1: prime the CSRF cookie on the browser side. We use the
    // browser's existing cookies (which may already include the CSRF
    // cookie from a previous visit) as the Cookie header. The server
    // will refresh the cookie + return a token either way.
    const cookieHeader = readCookieHeader();
    const csrfToken = await fetchCsrfToken({
      internal: true,
      cookieHeader,
    });

    // Step 2: POST login with the fresh CSRF token. apiLogin will set
    // the session cookie via Set-Cookie in the response, but in a
    // server action we need to forward those cookies ourselves.
    const response = await fetch(
      `${resolveBaseUrl()}/api/v1/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-CSRFToken": csrfToken,
          Cookie: cookieHeader,
        },
        body: JSON.stringify({ email, password }),
        // Don't follow — we want to inspect Set-Cookie before the redirect.
        redirect: "manual",
      },
    );

    if (response.status === 502 || response.status === 503) {
      return {
        ok: false,
        error: "Sunucuya ulaşılamıyor. Lütfen tekrar deneyin.",
        email,
      };
    }

    // Forward Set-Cookie headers from the backend to the browser. DRF
    // sets both qr_sessionid and (optionally) a refreshed qr_csrftoken.
    // The attributes travel with them: HttpOnly / Secure / SameSite keep the
    // session cookie out of reach of scripts, and Max-Age keeps a kitchen
    // tablet signed in across browser restarts (ANALYSIS_1 F-35).
    const setCookies = response.headers.getSetCookie?.() ?? [];
    if (setCookies.length > 0) {
      const jar = cookies();
      for (const raw of setCookies) {
        const parsed = parseSetCookie(raw);
        if (!parsed) continue;
        if (parsed.name === SESSION_COOKIE || parsed.name === CSRF_COOKIE) {
          jar.set(parsed.name, parsed.value, parsed.options);
        }
      }
    }

    if (response.status === 200) {
      // Success — bounce to the protected route. The middleware will
      // see the session cookie and let us through.
      redirectTo = nextPath;
    } else {
      // Try to extract the error code/message so the form can show it
      // (wrong password, suspended business, account without a business).
      let errorMessage = "Email veya şifre hatalı.";
      try {
        const body = (await response.json()) as {
          error?: { code: string; message: string };
          detail?: string;
        };
        if (body.error?.message) errorMessage = body.error.message;
        else if (body.detail) errorMessage = body.detail;
      } catch {
        // body wasn't JSON; use the default.
      }
      return { ok: false, error: errorMessage, email };
    }
  } catch (err) {
    if (err instanceof AdminApiError) {
      return { ok: false, error: err.message, email };
    }
    return {
      ok: false,
      error: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.",
      email,
    };
  }

  redirect(redirectTo);
}

/**
 * Server action: log the current user out. Safe to call when there's
 * no session — it just bounces to /login.
 */
export async function logoutAction(): Promise<void> {
  try {
    const csrfToken = readCsrfCookie();
    const cookieHeader = readCookieHeader();

    if (csrfToken) {
      const response = await fetch(`${resolveBaseUrl()}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "X-CSRFToken": csrfToken,
          Cookie: cookieHeader,
        },
        redirect: "manual",
      });

      // Clear both cookies on the browser side, regardless of backend
      // status (best-effort idempotent logout).
      if (response.status < 500) {
        const jar = cookies();
        for (const name of [SESSION_COOKIE, CSRF_COOKIE]) {
          if (jar.get(name)) {
            jar.delete(name);
          }
        }
      }
    }
  } catch {
    // Network error during logout — fall through to redirect. The user
    // is bounced to /login either way; their session may still be alive
    // on the backend but the cookie is gone on the browser side.
  }
  redirect(LOGIN_PATH);
}
