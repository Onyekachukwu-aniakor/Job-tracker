// Resend email client and the password reset email.
import { Resend } from 'resend';
import { env, isProduction } from './env.js';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

if (!resend && isProduction) {
  console.warn('RESEND_API_KEY is not set: password reset emails cannot be sent.');
}

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Sends the password reset link. Returns true if the email was handed to Resend.
 * Without RESEND_API_KEY outside production, the link is logged to the console
 * instead so the flow can be tested locally (e.g. with Postman).
 */
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!resend) {
    if (!isProduction) {
      console.log(`[dev] Password reset link for ${to}: ${resetUrl}`);
      return true;
    }
    return false;
  }

  const minutes = env.PASSWORD_RESET_TTL_MINUTES;
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: 'Reset your AI Job Tracker password',
    text: `Hi ${name},\n\nUse this link to reset your password. It expires in ${minutes} minutes and can only be used once:\n\n${resetUrl}\n\nIf you didn't ask for this, you can ignore this email.`,
    html: `<p>Hi ${escapeHtml(name)},</p>
<p>Use the link below to reset your password. It expires in ${minutes} minutes and can only be used once.</p>
<p><a href="${escapeHtml(resetUrl)}">Reset my password</a></p>
<p>If you didn't ask for this, you can ignore this email.</p>`,
  });

  if (error) {
    console.error('Resend failed to send password reset email:', error.message ?? error);
    return false;
  }
  return true;
}
