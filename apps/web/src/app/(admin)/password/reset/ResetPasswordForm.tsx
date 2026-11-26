"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { FormField } from "../../_components/FormField";
import { resetPasswordAction } from "../../_actions/auth";

interface ResetPasswordFormProps {
  /** The user id from the link, base64url encoded. */
  uid: string;
  /** The one-time token from the link. */
  token: string;
}

/**
 * "Yeni şifrenizi belirleyin" form.
 *
 * The token comes from the link in the mail; it is single-use in practice
 * because changing the password invalidates it.
 */
export function ResetPasswordForm({ uid, token }: ResetPasswordFormProps) {
  const initialState = undefined;
  const [state, formAction] = useFormState(resetPasswordAction, initialState);
  const [password, setPassword] = useState<string>("");
  const [confirm, setConfirm] = useState<string>("");

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-5">
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm text-success"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="space-y-1">
            <p className="font-semibold">Şifreniz güncellendi</p>
            <p>Artık yeni şifrenizle giriş yapabilirsiniz.</p>
          </div>
        </div>
        <Link
          href="/login"
          className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Giriş yap
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-5"
      noValidate
      aria-describedby={state?.error ? "reset-password-error" : undefined}
    >
      <input type="hidden" name="uid" value={uid} />
      <input type="hidden" name="token" value={token} />

      {state?.error ? (
        <div
          id="reset-password-error"
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{state.error}</span>
        </div>
      ) : null}

      <FormField
        label="Yeni şifre"
        name="new_password"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        required
        hint="En az 8 karakter, rakam ve harf içermeli."
      />

      <FormField
        label="Yeni şifre (tekrar)"
        name="confirm_password"
        type="password"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        required
        error={
          confirm.length > 0 && confirm !== password
            ? "Şifreler aynı değil."
            : null
        }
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
        "Kaydediliyor…"
      ) : (
        <>
          <KeyRound className="h-4 w-4" aria-hidden />
          Şifreyi kaydet
        </>
      )}
    </Button>
  );
}
