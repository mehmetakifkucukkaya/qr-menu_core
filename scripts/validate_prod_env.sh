#!/usr/bin/env bash
# ============================================================================
# scripts/validate_prod_env.sh
#
# Validate .env.production before the first deploy (or any secret rotation).
# Catches missing variables and weak secrets early — better than discovering
# them in a 3 a.m. incident.
#
# Usage:
#   bash scripts/validate_prod_env.sh
#
# Exit codes:
#   0 — all checks passed
#   1 — one or more required variables missing
#   2 — a secret is too short / malformed, or PUBLIC_BASE_URL points at localhost
#   3 — file not found
#
# Idempotent — safe to run as a pre-deploy hook or in CI.
# ============================================================================
set -euo pipefail

ENV_FILE=".env.production"

# --- 1. File exists ---------------------------------------------------------
if [[ ! -f "$ENV_FILE" ]]; then
    echo "❌ $ENV_FILE not found."
    echo "   Run: cp .env.production.example .env.production"
    exit 3
fi

# --- 2. Required variables present ------------------------------------------
required_vars=(
    "DJANGO_SECRET_KEY"
    "DJANGO_ALLOWED_HOSTS"
    "DATABASE_URL"
    "POSTGRES_DB"
    "POSTGRES_USER"
    "POSTGRES_PASSWORD"
    "ANALYTICS_SALT"
    "CORS_ALLOWED_ORIGINS"
    "NEXT_PUBLIC_API_BASE_URL"
    "INTERNAL_API_BASE_URL"
    "DOMAIN"
    # Without these the backend refuses to start (or, for the token, every
    # visitor shares one rate-limit bucket): see config/settings/production.py.
    "PUBLIC_BASE_URL"
    "PAYMENT_FERNET_KEY"
    "INTERNAL_API_TOKEN"
)

missing=0
echo "🔍 Checking required variables in $ENV_FILE …"
for var in "${required_vars[@]}"; do
    if grep -qE "^${var}=" "$ENV_FILE"; then
        value=$(grep -E "^${var}=" "$ENV_FILE" | head -1 | cut -d= -f2-)
        if [[ -z "$value" || "$value" == "__"* ]]; then
            echo "  ❌ $var (placeholder value — replace)"
            missing=$((missing + 1))
        else
            echo "  ✅ $var"
        fi
    else
        echo "  ❌ $var (missing)"
        missing=$((missing + 1))
    fi
done

if [[ $missing -gt 0 ]]; then
    echo ""
    echo "❌ $missing required variable(s) missing or placeholders."
    exit 1
fi

# --- 3. Secret strength -----------------------------------------------------
# DJANGO_SECRET_KEY must be 50+ characters.
secret_len=$(grep -E "^DJANGO_SECRET_KEY=" "$ENV_FILE" | cut -d= -f2- | tr -d '\n' | wc -c | tr -d ' ')
if [[ $secret_len -lt 50 ]]; then
    echo ""
    echo "❌ DJANGO_SECRET_KEY must be at least 50 characters (got $secret_len)."
    echo "   Regenerate with:"
    echo "     python -c \"import secrets; print(secrets.token_urlsafe(50))\""
    exit 2
fi

# POSTGRES_PASSWORD must be 24+ characters.
pg_len=$(grep -E "^POSTGRES_PASSWORD=" "$ENV_FILE" | cut -d= -f2- | tr -d '\n' | wc -c | tr -d ' ')
if [[ $pg_len -lt 24 ]]; then
    echo ""
    echo "❌ POSTGRES_PASSWORD must be at least 24 characters (got $pg_len)."
    echo "   Regenerate with:"
    echo "     python -c \"import secrets; print(secrets.token_urlsafe(24))\""
    exit 2
fi

# ANALYTICS_SALT must be 32+ characters.
salt_len=$(grep -E "^ANALYTICS_SALT=" "$ENV_FILE" | cut -d= -f2- | tr -d '\n' | wc -c | tr -d ' ')
if [[ $salt_len -lt 32 ]]; then
    echo ""
    echo "❌ ANALYTICS_SALT must be at least 32 characters (got $salt_len)."
    exit 2
fi

# INTERNAL_API_TOKEN is the shared secret between the Next.js server and the
# backend (rate-limit exemption for server-side calls): 32+ characters.
tok_len=$(grep -E "^INTERNAL_API_TOKEN=" "$ENV_FILE" | cut -d= -f2- | tr -d '\n' | wc -c | tr -d ' ')
if [[ $tok_len -lt 32 ]]; then
    echo ""
    echo "❌ INTERNAL_API_TOKEN must be at least 32 characters (got $tok_len)."
    echo "   Generate with:"
    echo "     python -c \"import secrets; print(secrets.token_urlsafe(32))\""
    exit 2
fi

# PAYMENT_FERNET_KEY is a urlsafe-base64 Fernet key: exactly 44 characters.
fernet_len=$(grep -E "^PAYMENT_FERNET_KEY=" "$ENV_FILE" | cut -d= -f2- | tr -d '\n' | wc -c | tr -d ' ')
if [[ $fernet_len -ne 44 ]]; then
    echo ""
    echo "❌ PAYMENT_FERNET_KEY must be a 44-character Fernet key (got $fernet_len)."
    echo "   Generate with:"
    echo "     python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\""
    exit 2
fi

# --- 3b. Demo leftovers that must never reach a customer-facing server -----
# `seed_demo` creates a super-user whose default password is in the public
# repository and printed on the local login page. Production never runs it
# (customers are opened in the Django admin), so none of its variables belong
# in this file.
demo_pw=$(grep -E "^DEMO_ADMIN_PASSWORD=" "$ENV_FILE" | head -1 | cut -d= -f2- || true)
if [[ "$demo_pw" == "change-me-demo-only" || "$demo_pw" == "__"* ]]; then
    echo ""
    echo "❌ DEMO_ADMIN_PASSWORD is the published default or a template placeholder."
    echo "   Anyone can read it in the public repository. Remove the variable:"
    echo "   production does not run seed_demo."
    exit 2
fi
if grep -qE "^NEXT_PUBLIC_ADMIN_DEMO_HINT=[^[:space:]]" "$ENV_FILE"; then
    echo ""
    echo "❌ NEXT_PUBLIC_ADMIN_DEMO_HINT is set: the login page would print a demo account."
    echo "   Remove it from $ENV_FILE and rebuild the frontend image."
    exit 2
fi
if grep -qiE "^DJANGO_DEBUG=(1|true|yes|on)[[:space:]]*$" "$ENV_FILE"; then
    echo ""
    echo "❌ DJANGO_DEBUG is on. Production must run with DEBUG off."
    exit 2
fi

# PUBLIC_BASE_URL is printed into every QR code - it must be the public origin.
public_url=$(grep -E "^PUBLIC_BASE_URL=" "$ENV_FILE" | cut -d= -f2-)
if [[ "$public_url" == *localhost* || "$public_url" == *127.0.0.1* ]]; then
    echo ""
    echo "❌ PUBLIC_BASE_URL ($public_url) points at localhost - printed QR codes would too."
    exit 2
fi
if [[ "$public_url" != https://* ]]; then
    echo ""
    echo "⚠️  PUBLIC_BASE_URL is not https:// - QR codes should open the secure site."
fi

# --- 4. CORS / HTTPS sanity -------------------------------------------------
# CORS_ALLOWED_ORIGINS must use https:// in production. Allow http://localhost
# for the rare local-smoke scenario.
cors_line=$(grep -E "^CORS_ALLOWED_ORIGINS=" "$ENV_FILE" | cut -d= -f2-)
# Warn if a non-localhost http:// origin sneaks in (cookies won't be sent).
if echo "$cors_line" | grep -qE "http://" \
   && ! echo "$cors_line" | grep -qE "http://localhost"; then
    echo ""
    echo "⚠️  CORS_ALLOWED_ORIGINS contains http:// (non-localhost) — cookies won't be sent."
fi

# --- 5. NEXT_PUBLIC_API_BASE_URL scheme -------------------------------------
next_url=$(grep -E "^NEXT_PUBLIC_API_BASE_URL=" "$ENV_FILE" | cut -d= -f2-)
if [[ "$next_url" == http://* && "$next_url" != *"localhost"* ]]; then
    echo ""
    echo "⚠️  NEXT_PUBLIC_API_BASE_URL is http:// — should be https:// in production."
fi

# --- 5b. Mail delivery ------------------------------------------------------
# The agency runs this as a service: the "şifremi unuttum" flow sends the
# reset link by mail. Without an SMTP host the endpoint answers 503 instead
# of pretending a mail is on its way - so every forgotten password lands on
# the agency as a support ticket. That is a warning, not a blocker: a pilot
# without mail still runs, it just does more work by hand.
email_host=$(grep -E "^EMAIL_HOST=" "$ENV_FILE" | cut -d= -f2- || true)
email_user=$(grep -E "^EMAIL_HOST_USER=" "$ENV_FILE" | cut -d= -f2- || true)
email_pass=$(grep -E "^EMAIL_HOST_PASSWORD=" "$ENV_FILE" | cut -d= -f2- || true)
delivery_flag=$(grep -E "^EMAIL_DELIVERY_ENABLED=" "$ENV_FILE" | cut -d= -f2- || true)

if [[ "$delivery_flag" == "0" ]]; then
    echo ""
    echo "ℹ️  EMAIL_DELIVERY_ENABLED=0 - the password-reset flow is switched off."
    echo "   Reset the password by hand (Django admin → 'Sahibin şifresini sıfırla')."
elif [[ -z "$email_host" || "$email_host" == "__"* || "$email_host" == "localhost" ]]; then
    echo ""
    echo "⚠️  No SMTP host configured (EMAIL_HOST is empty)."
    echo "   The 'şifremi unuttum' flow cannot deliver - the endpoint will answer 503."
    echo "   Every forgotten password becomes a support ticket. See docs/DEPLOYMENT.md §2.5."
else
    echo "  ✅ EMAIL_HOST ($email_host)"
    if [[ -z "$email_user" || -z "$email_pass" ]]; then
        echo "  ⚠️  EMAIL_HOST_USER / EMAIL_HOST_PASSWORD are empty - the SMTP server will reject the mail."
    fi
fi

# --- 6. Success -------------------------------------------------------------
echo ""
echo "✅ All required variables present and strong."
echo "   Safe to run:"
echo "     docker compose --env-file .env.production -f docker-compose.production.yml up -d --build"
echo "   (--env-file is required: Compose reads .env, not .env.production, for the"
echo "    \${VAR} values used as build args.)"
