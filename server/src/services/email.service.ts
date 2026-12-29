import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

// Real SMTP settings -> real emails. No settings -> we only print what would have been sent.
const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

export async function sendEmail(message: { to: string; subject: string; text: string }) {
  if (!transport) {
    logger.info({ subject: message.subject }, 'SMTP not configured, email not sent');
    return;
  }
  await transport.sendMail({ from: env.MAIL_FROM, ...message });
  logger.info({ subject: message.subject }, 'Email sent');
}
