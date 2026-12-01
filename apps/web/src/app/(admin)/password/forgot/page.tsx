import { ChefHat, Globe, Mail, Sparkles } from "lucide-react";

import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * /password/forgot — "şifremi unuttum".
 *
 * Public route (the visitor has no session yet). The form asks for the
 * address and sends a reset link by mail, so a restaurant owner no longer
 * has to call the agency to get back into their own panel.
 */
export default function ForgotPasswordPage() {
  const supportEmail = process.env.SUPPORT_EMAIL?.trim() || null;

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

        <div className="relative max-w-md space-y-6">
          <div>
            <h2 className="font-heading text-4xl font-semibold leading-tight tracking-tight">
              Şifrenizi kendiniz sıfırlayın.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-primary-foreground/80">
              E-posta adresinizi girin; size yeni bir şifre belirlemek için
              bağlantı gönderelim.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-primary-foreground/90">
            <li className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur-sm">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
              <span>Tek kullanımlık güvenli sıfırlama bağlantısı</span>
            </li>
            <li className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur-sm">
              <ChefHat className="h-4 w-4 shrink-0" aria-hidden />
              <span>Yönetim ve mutfak paneline hızlı dönüş</span>
            </li>
            <li className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur-sm">
              <Globe className="h-4 w-4 shrink-0" aria-hidden />
              <span>Müşteri menünüz kesintisiz yayında kalır</span>
            </li>
          </ul>
        </div>

        <p className="relative text-sm text-primary-foreground/70">
          © {new Date().getFullYear()} QR Menü
        </p>
      </aside>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-3xl bg-surface p-7 shadow-md ring-1 ring-border/75 sm:p-9">
          <div
            aria-hidden
            className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-base font-bold text-primary-foreground shadow-md lg:hidden"
          >
            QR
          </div>

          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Mail className="h-5 w-5" aria-hidden />
            </span>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-text">
              Şifremi unuttum
            </h1>
          </div>
          <p className="mt-2 text-[0.9375rem] text-muted">
            İşletme hesabınızın e-posta adresini girin.
          </p>

          <div className="mt-8">
            <ForgotPasswordForm />
          </div>

          <p className="mt-8 text-center text-sm text-muted">
            Sorun mu yaşıyorsunuz?{" "}
            {supportEmail ? (
              <a
                href={`mailto:${supportEmail}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Destek
              </a>
            ) : (
              <span>Ajansınızla iletişime geçin.</span>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
