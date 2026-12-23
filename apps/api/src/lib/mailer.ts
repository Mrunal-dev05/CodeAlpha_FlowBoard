import nodemailer from "nodemailer";
import { env } from "../config/env";

interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const transporter =
  env.SMTP_HOST && env.SMTP_USER
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      })
    : null;

export async function sendMail(payload: MailPayload): Promise<void> {
  if (!transporter) {
    if (env.NODE_ENV === "production") {
      throw new Error(
        "SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS before enabling email workflows."
      );
    }
    console.info(
      `[flowboard:mail:dev] to=${payload.to} subject="${payload.subject}"\n${payload.text}`
    );
    return;
  }

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  });
}

export async function sendVerificationEmail(email: string, rawToken: string) {
  const link = `${env.WEB_APP_URL}/verify-email?token=${encodeURIComponent(rawToken)}`;
  await sendMail({
    to: email,
    subject: "Verify your Flowboard email address",
    text: `Welcome to Flowboard. Verify your email by opening this link (valid for 24 hours): ${link}`,
    html: `<p>Welcome to <strong>Flowboard</strong>.</p><p><a href="${link}">Verify your email address</a> (valid for 24 hours).</p>`,
  });
}

export async function sendPasswordResetEmail(email: string, rawToken: string) {
  const link = `${env.WEB_APP_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
  await sendMail({
    to: email,
    subject: "Reset your Flowboard password",
    text: `Reset your Flowboard password using this link (valid for 1 hour): ${link}`,
    html: `<p>We received a request to reset your Flowboard password.</p><p><a href="${link}">Reset password</a> (valid for 1 hour).</p>`,
  });
}

export async function sendWorkspaceInvitationEmail(params: {
  email: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  rawToken: string;
}) {
  const link = `${env.WEB_APP_URL}/invite/accept?token=${encodeURIComponent(params.rawToken)}`;
  await sendMail({
    to: params.email,
    subject: `${params.inviterName} invited you to ${params.workspaceName} on Flowboard`,
    text: `${params.inviterName} invited you to join ${params.workspaceName} as ${params.role}. Accept invitation: ${link}`,
    html: `<p><strong>${params.inviterName}</strong> invited you to join <strong>${params.workspaceName}</strong> as <code>${params.role}</code>.</p><p><a href="${link}">Accept Invitation</a></p>`,
  });
}
