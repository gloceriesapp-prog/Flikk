// Gmail SMTP with an App Password, for the admin sign-in code. Server-only.
import nodemailer from 'nodemailer';

export async function sendAdminMail(message: { to: string; subject: string; text: string }): Promise<void> {
  const user = process.env.GMAIL_SMTP_USER;
  // Gmail shows App Passwords grouped as "abcd efgh ijkl mnop" — people paste
  // them with the spaces, but SMTP auth needs the raw 16 chars. Strip any
  // whitespace so a copy-pasted-with-spaces password still authenticates.
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s+/g, '');
  if (!user || !pass) throw new Error('Gmail SMTP is not configured.');
  const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: `Gloceries Admin <${user}>`, ...message });
}
