"use client";

/**
 * CustomerDashboardClient — Sprint 10B (D-025).
 *
 * Thin client wrapper that mounts zustand with the profile / loyalty
 * pre-fetched on the server so child components can read them without
 * their own fetch. We also include a profile-edit island so the name /
 * phone update goes through a server action.
 *
 * Layout follows the reference design: the loyalty balance is the dark
 * card at the top, the account details are a list of rows with icons, and
 * the recent orders read like a timeline.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Edit3,
  Loader2,
  Mail,
  Phone,
  Receipt,
  User,
} from "lucide-react";

import { useCustomerStore } from "@/lib/customer-store";
import { updateCustomerProfile } from "@/lib/api-account";
import { accountHref } from "@/lib/account-org";
import { formatPrice } from "@/lib/format";
import type { CustomerProfile, PublicLoyaltySettings } from "@/types/account";

interface CustomerDashboardClientProps {
  initialProfile: CustomerProfile;
  /** The tenant this account is looking at. Null when the customer has no
   *  order and no `?org=` in the URL — the org-scoped links are dropped
   *  instead of pointing at another business. */
  orgSlug: string | null;
  /** Pre-fetched recent orders summary (top 5) — array entries truncated
   *  so the dashboard pill section doesn't need its own pagination. */
  recentOrders: Array<{
    id: number;
    order_number: string;
    status: string;
    total_amount: string;
    currency: string;
    placed_at: string;
    table_number?: string;
    item_count?: number;
  }>;
  /** The business' loyalty rules — the progress bar needs the threshold. */
  loyaltySettings?: PublicLoyaltySettings | null;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Beklemede",
  confirmed: "Onaylandı",
  preparing: "Hazırlanıyor",
  ready: "Hazır",
  delivered: "Teslim edildi",
  cancelled: "İptal edildi",
};

const STATUS_DOT: Record<string, string> = {
  pending: "bg-warning",
  confirmed: "bg-primary",
  preparing: "bg-primary",
  ready: "bg-success",
  delivered: "bg-success",
  cancelled: "bg-danger",
};

export function CustomerDashboardClient({
  initialProfile,
  orgSlug,
  recentOrders,
  loyaltySettings,
}: CustomerDashboardClientProps) {
  const profile = useCustomerStore((s) => s.profile) ?? initialProfile;
  const loyalty = useCustomerStore((s) => s.loyalty);
  const setProfile = useCustomerStore((s) => s.setProfile);

  return (
    <div className="space-y-4">
      {loyalty ? (
        <LoyaltySummaryCard
          balance={loyalty.balance}
          organizationName={loyalty.organization.name}
          settings={loyaltySettings ?? null}
          orgSlug={orgSlug}
        />
      ) : null}

      <ProfileCard
        profile={profile}
        onProfileChange={(next) => setProfile(next)}
      />

      <RecentOrdersCard recentOrders={recentOrders} orgSlug={orgSlug} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Profile card (inline-edit island)
// ---------------------------------------------------------------------------

function ProfileCard({
  profile,
  onProfileChange,
}: {
  profile: CustomerProfile;
  onProfileChange: (p: CustomerProfile) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSave = () => {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        // The PATCH endpoint's CSRF requirement — we don't have a CSRF
        // token in the local cookie (V1 didn't ship one). Send empty;
        // backend's SessionAuthentication with our cookie does not
        // require an X-CSRFToken either (custom auth path; see D-025).
        const updated = await updateCustomerProfile(
          { full_name: fullName.trim(), phone: phone.trim() },
          "",
        );
        onProfileChange(updated);
        setSuccess(true);
        setEditing(false);
        router.refresh();
      } catch (err) {
        let message = "Profil güncellenemedi.";
        if (
          err &&
          typeof err === "object" &&
          "message" in err &&
          typeof (err as { message?: unknown }).message === "string"
        ) {
          message = (err as { message: string }).message;
        }
        setError(message);
      }
    });
  };

  const cancelEdit = () => {
    setFullName(profile.full_name);
    setPhone(profile.phone);
    setError(null);
    setSuccess(false);
    setEditing(false);
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-text">Hesap bilgileri</h2>
        {editing ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={cancelEdit}
              disabled={pending}
              className="inline-flex min-h-9 items-center rounded-full border border-border bg-surface px-3 text-sm font-semibold text-text transition hover:bg-background focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={pending}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:opacity-60"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : null}
              Kaydet
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border bg-surface px-3 text-sm font-semibold text-text transition hover:bg-background focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <Edit3 className="h-4 w-4" aria-hidden />
            Düzenle
          </button>
        )}
      </header>

      <dl className="mt-3 divide-y divide-border">
        <Row icon={<User className="h-5 w-5" aria-hidden />} label="Ad Soyad">
          {editing ? (
            <input
              id="profile-full-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ad Soyad"
              autoComplete="name"
              maxLength={120}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-text placeholder:text-outline focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            />
          ) : (
            <span className="block truncate text-base text-text">
              {profile.full_name || "—"}
            </span>
          )}
        </Row>

        <Row icon={<Phone className="h-5 w-5" aria-hidden />} label="Telefon">
          {editing ? (
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+90 5xx xxx xx xx"
              autoComplete="tel"
              maxLength={20}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-text placeholder:text-outline focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            />
          ) : (
            <span className="block truncate text-base text-text">
              {profile.phone || "—"}
            </span>
          )}
        </Row>

        <Row icon={<Mail className="h-5 w-5" aria-hidden />} label="E-posta">
          <span className="block truncate text-base text-text">{profile.email}</span>
        </Row>

        <Row icon={<Receipt className="h-5 w-5" aria-hidden />} label="Üyelik tarihi">
          <span className="block text-base text-text">
            {new Date(profile.created_at).toLocaleDateString("tr-TR")}
          </span>
        </Row>
      </dl>

      {error ? (
        <p
          role="alert"
          className="mt-3 inline-flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-text"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
          <span>{error}</span>
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft px-3 py-2 text-sm text-success"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          Profil güncellendi.
        </p>
      ) : null}
    </section>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
        {icon}
      </span>
      <dt className="w-28 shrink-0 text-sm text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-right">{children}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loyalty summary card (dashboard widget)
// ---------------------------------------------------------------------------

function LoyaltySummaryCard({
  balance,
  organizationName,
  settings,
  orgSlug,
}: {
  balance: number;
  organizationName: string;
  settings: PublicLoyaltySettings | null;
  orgSlug: string | null;
}) {
  const threshold = settings?.min_points_to_redeem ?? 0;
  const progress =
    threshold > 0 ? Math.min(100, Math.round((balance / threshold) * 100)) : null;

  return (
    <section className="overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground/70">
            Sadakat Puanı
          </p>
          <p className="mt-1 font-heading text-4xl font-bold tabular-nums">
            {balance.toLocaleString("tr-TR")}
            <span className="ml-1 text-lg font-semibold">puan</span>
          </p>
          <p className="mt-1 truncate text-sm text-primary-foreground/80">
            {organizationName}
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
          <Award className="h-6 w-6" aria-hidden />
        </span>
      </div>

      {progress !== null ? (
        <>
          <div
            className="mt-4 h-2 w-full overflow-hidden rounded-full bg-primary-foreground/25"
            role="progressbar"
            aria-valuenow={Math.min(balance, threshold)}
            aria-valuemin={0}
            aria-valuemax={threshold}
            aria-label="Puan ilerlemesi"
          >
            <div
              className="h-full rounded-full bg-primary-foreground"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-primary-foreground/85">
            <span className="tabular-nums">
              {balance >= threshold
                ? `${threshold} puana ulaşıldı`
                : `${balance} / ${threshold} puan`}
            </span>
            <span>
              {balance >= threshold
                ? "Puanınızı kullanabilirsiniz"
                : `İndirim için ${threshold - balance} puan kaldı`}
            </span>
          </div>
        </>
      ) : null}

      <Link
        href={accountHref("/account/loyalty", orgSlug)}
        className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary-foreground px-4 text-sm font-bold text-primary transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
      >
        Puan geçmişim
      </Link>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Recent orders card
// ---------------------------------------------------------------------------

function RecentOrdersCard({
  recentOrders,
  orgSlug,
}: {
  recentOrders: CustomerDashboardClientProps["recentOrders"];
  orgSlug: string | null;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-text">Siparişler</h2>
        <Link
          href={accountHref("/account/orders", orgSlug)}
          className="text-sm font-semibold uppercase tracking-wider text-muted transition hover:text-primary"
        >
          Önizleme
        </Link>
      </header>
      {recentOrders.length === 0 ? (
        <p className="mt-3 text-base text-muted">
          Henüz sipariş vermediniz.{" "}
          <Link
            href={orgSlug ? `/m/${orgSlug}` : "/"}
            className="font-medium text-primary hover:underline"
          >
            Menüden başlayın
          </Link>
          .
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-border">
          {recentOrders.slice(0, 5).map((o) => (
            <li key={o.id} className="py-3">
              <p className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold text-text">
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[o.status] ?? "bg-muted"}`}
                />
                <span className="tabular-nums">{o.order_number}</span>
                <span className="text-muted">·</span>
                <span>{STATUS_LABEL[o.status] ?? o.status}</span>
                <span className="text-muted">·</span>
                <span className="tabular-nums">
                  {formatPrice(o.total_amount, o.currency)}
                </span>
              </p>
              <p className="mt-0.5 pl-[1.125rem] text-sm text-muted">
                {new Date(o.placed_at).toLocaleDateString("tr-TR", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
                {o.table_number ? ` · Masa ${o.table_number}` : ""}
                {o.item_count ? ` · ${o.item_count} ürün` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
