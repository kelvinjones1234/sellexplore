// src/lib/email/mailer.ts
//
// Minimal SMTP mailer. Email delivery is deliberately decoupled from invoice
// generation: a failure here never prevents the invoice from being created or
// accessed. When SMTP is not configured the mailer degrades gracefully —
// simulated delivery in development (so the full flow is locally testable),
// recorded failures in production (so nothing silently claims to have sent).

import nodemailer, { type Transporter } from "nodemailer";

let cachedTransporter: Transporter | null = null;

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

function smtpConfig(): SmtpConfig | null {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  return {
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
  };
}

function transporter(): Transporter | null {
  const config = smtpConfig();
  if (!config) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: config.user
        ? { user: config.user, pass: config.pass }
        : undefined,
    });
  }
  return cachedTransporter;
}

export function emailFrom(): string {
  const domain = process.env.NEXT_PUBLIC_SITE_DOMAIN || "sellexplore.shop";
  return process.env.EMAIL_FROM || `Sellexplore <no-reply@${domain}>`;
}

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function sendMail(
  input: SendMailInput,
): Promise<{ delivered: boolean; error?: string }> {
  const t = transporter();

  if (!t) {
    if (process.env.NODE_ENV === "production") {
      const message = "SMTP is not configured (SMTP_HOST is missing).";
      console.error("[mailer:failed]", {
        to: input.to,
        subject: input.subject,
        error: message,
      });
      return { delivered: false, error: message };
    }
    // Development: simulate delivery so invoice emails are testable end-to-end.
    console.log("[mailer:simulated]", {
      to: input.to,
      subject: input.subject,
    });
    return { delivered: true };
  }

  try {
    await t.sendMail({
      from: emailFrom(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text || stripHtml(input.html),
    });
    console.log("[mailer:delivered]", { to: input.to, subject: input.subject });
    return { delivered: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown SMTP error";
    console.error("[mailer:failed]", {
      to: input.to,
      subject: input.subject,
      error: message,
    });
    return { delivered: false, error: message };
  }
}
