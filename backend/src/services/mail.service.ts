import nodemailer from "nodemailer";

import { env } from "../config/env.js";
import type { SendResetEmail } from "./password-reset.service.js";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.smtp) {
    return null;
  }

  transporter ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });

  return transporter;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/**
 * Sends the reset link by SMTP. Without SMTP configuration the link is
 * written to the backend console in development, and an error is logged in
 * production (the link is never logged there).
 */
export const sendPasswordResetEmail: SendResetEmail = async (to, link) => {
  const smtp = getTransporter();

  if (!smtp) {
    if (env.isProduction) {
      console.error("[mail] SMTP is not configured: password reset email NOT sent.");
    } else {
      console.log(`\n[mail] SMTP non configuré. Lien de réinitialisation pour ${to.email} :\n${link}\n`);
    }
    return;
  }

  const name = to.name.trim() || "toi";

  await smtp.sendMail({
    from: env.mailFrom,
    to: to.email,
    subject: "No9ta : réinitialise ton mot de passe",
    text:
      `Bonjour ${name},\n\n` +
      "Tu as demandé à réinitialiser ton mot de passe No9ta. Ouvre ce lien pour en choisir un nouveau :\n" +
      `${link}\n\n` +
      "Ce lien est valable 1 heure et ne fonctionne qu'une seule fois.\n" +
      "Si tu n'as rien demandé, ignore cet email : ton mot de passe ne change pas.\n",
    html:
      `<p>Bonjour ${escapeHtml(name)},</p>` +
      "<p>Tu as demandé à réinitialiser ton mot de passe No9ta.</p>" +
      `<p><a href="${escapeHtml(link)}">Choisir un nouveau mot de passe</a></p>` +
      "<p>Ce lien est valable 1 heure et ne fonctionne qu'une seule fois.<br>" +
      "Si tu n'as rien demandé, ignore cet email : ton mot de passe ne change pas.</p>",
  });
};
