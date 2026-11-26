import Link from "next/link";
import { KeyRound } from "lucide-react";

import { ResetPasswordForm } from "./ResetPasswordForm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  searchParams: { uid?: string; token?: string };
}

/**
 * /password/reset — the page the link in the mail points at.
 *
 * Public route (the visitor has no session yet). The `uid` and `token` come
 * from the query string; without them there is nothing to do, so the page
 * says so instead of showing a form that cannot work.
 */
export default function ResetPasswordPage({ searchParams }: PageProps) {
  const uid = typeof searchParams?.uid === "string" ? searchParams.uid : "";
  const token = typeof searchParams?.token === "string" ? searchParams.token : "";

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div aria-hidden className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-accent" />
          <div className="absolute -right-24 -top-28 h-[28rem] w-[28rem] rounded-full bg-secondary/50 mix-blend-screen blur-3xl" />
          <div className="absolute -bottom-40 -left-16 h-[30rem] w-[34rem] rounded-full bg-accent blur-3xl" />
        </div>

        <div className="relative flex items-center gap-3">
          <span
            aria-hidden
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-base font-bold ring-1 ring-white/25"
          >
            QR
          </span>
          <span className="font-heading text-xl font-semibold">QR Menü</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="font-heading text-4xl font-semibold leading-tight tracking-tight">
            Yeni bir şifre belirleyin.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-primary-foreground/80">
            Güvenliğiniz için şifrenizi düzenli olarak değiştirin.
          </p>
        </div>

        <p className="relative text-sm text-primary-foreground/70">
          © {new Date().getFullYear()} QR Menü
        </p>
      </aside>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div
            aria-hidden
            className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-base font-bold text-primary-foreground shadow-md lg:hidden"
          >
            QR
          </div>

          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <KeyRound className="h-5 w-5" aria-hidden />
            </span>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-text">
              Yeni şifrenizi belirleyin
            </h1>
          </div>

          <div className="mt-8">
            {uid && token ? (
              <ResetPasswordForm uid={uid} token={token} />
            ) : (
              <div className="flex flex-col gap-5">
                <p className="text-[0.9375rem] text-muted">
                  Bu bağlantı eksik ya da geçersiz. Lütfen e-postadaki bağlantıyı
                  tekrar açın, ya da yeni bir sıfırlama bağlantısı isteyin.
                </p>
                <Link
                  href="/password/forgot"
                  className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Yeni sıfırlama bağlantısı iste
                </Link>
              </div>
            )}
          </div>

          <p className="mt-8 text-center text-sm text-muted">
            <Link
              href="/login"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Giriş ekranına dön
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
