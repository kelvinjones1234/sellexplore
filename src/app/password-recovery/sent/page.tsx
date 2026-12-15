import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  getInitialPasswordResetCooldownSeconds,
  parsePendingPasswordResetCookie,
  PENDING_PASSWORD_RESET_COOKIE,
} from "@/src/lib/auth/password-recovery-state";
import { isValidEmail, normalizeEmail } from "@/src/lib/auth/validation";
import { NOINDEX_ROBOTS, SITE_NAME } from "@/src/lib/seo/config";
import PasswordRecoverySentClient from "./_components/PasswordRecoverySentClient";

export const metadata: Metadata = {
  title: `Check Your Inbox | ${SITE_NAME}`,
  robots: NOINDEX_ROBOTS,
};

export const dynamic = "force-dynamic";

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function normalizeValidEmail(raw: string | undefined): string {
  if (!raw) return "";
  const normalized = normalizeEmail(raw);
  return isValidEmail(normalized) ? normalized : "";
}

export default async function PasswordRecoverySentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, cookieStore] = await Promise.all([searchParams, cookies()]);

  const queryEmail = normalizeValidEmail(firstString(query.email));
  const rawCookie = cookieStore.get(PENDING_PASSWORD_RESET_COOKIE)?.value;
  const cookieData = parsePendingPasswordResetCookie(rawCookie);

  const displayEmail = queryEmail || cookieData?.email || "";
  const initialCooldownSeconds = displayEmail
    ? getInitialPasswordResetCooldownSeconds(displayEmail, rawCookie)
    : 0;

  return (
    <PasswordRecoverySentClient
      initialEmail={displayEmail}
      initialCooldownSeconds={initialCooldownSeconds}
    />
  );
}
