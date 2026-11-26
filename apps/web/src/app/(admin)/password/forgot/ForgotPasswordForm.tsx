"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { FormField } from "../../_components/FormField";
import { requestPasswordResetAction } from "../../_actions/auth";

/**
 * "Şifremi unuttum" form.
 *
 * The backend answers the same way for every address, so the success copy
 * must not promise anything about the account either ("e-postanızı kontrol
 * edin"). The one thing it *can* say is when the server cannot deliver
 * mail at all — that is a fact about the server, not about the account.
 */
export function ForgotPasswordForm() {
  const initialState = undefined;
  const [state, formAction] = useFormState(requestPasswordResetAction, initialState);
  const [email, setEmail] = useState<string>(state?.email ?? "");

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-5">
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="space-y-1">
            <p className="font-semibold">E-posta gönderildi</p>
            <p>
              <span className="font-medium">{state.email}</span> adresine şifre
              sıfırlama bağlantısı gönderdik. Bağlantı 72 saat geçerli.
            </p>
            <p className="text-xs">
              Mail gelmedi mi? Spam klasörünü kontrol edin ya da birkaç dakika
              bekleyip tekrar deneyin.
            </p>
          </div>
        </div>
        <Link
          href="/login"
          className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Giriş ekranına dön
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-5"
      noValidate
      aria-describedby={state?.error ? "forgot-password-error" : undefined}
    >
      {state?.error ? (
        <div
          id="forgot-password-error"
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{state.error}</span>
        </div>
      ) : null}

      <FormField
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={setEmail}
        autoComplete="email"
        placeholder="ornek@firma.com"
        required
        hint="Bu adresle kayıtlı bir hesap varsa sıfırlama bağlantısı gönderiyoruz."
      />

      <SubmitButton />

      <p className="text-center text-sm text-muted">
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Giriş ekranına dön
        </Link>
      </p>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" fullWidth loading={pending}>
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Gönderiliyor…
        </>
      ) : (
        <>
          <Mail className="h-4 w-4" aria-hidden />
          Sıfırlama bağlantısı gönder
        </>
      )}
    </Button>
  );
}
