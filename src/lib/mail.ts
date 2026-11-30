import nodemailer from "nodemailer";

/**
 * Email sending (Gmail) — mirrors the topzfashions sendEmail.js flow
 * (nodemailer, Gmail service), but aatrend-branded and with credentials
 * ONLY from env vars:
 *
 *   EMAIL_USER — the Gmail address that sends the mail
 *   EMAIL_PASS — a Gmail App Password (NOT the normal Gmail password:
 *     Google Account → Security → 2-Step Verification → App passwords)
 *
 * When the vars are missing, isEmailConfigured() is false and callers
 * fall back silently to the admin-requests flow — the site keeps working
 * with no mailer, exactly as before.
 */

export function isEmailConfigured(): boolean {
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

function transporter() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

function resetEmailHtml(resetUrl: string): string {
  return `
  <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 500px; margin: auto; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden;">
    <div style="background-color: #111827; padding: 25px; text-align: center;">
      <p style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 800;">aa<span style="color: #ea580c;">trend</span></p>
    </div>
    <div style="padding: 30px; background-color: #ffffff; text-align: center;">
      <h2 style="color: #333; margin-bottom: 10px; font-size: 22px;">Reset your password</h2>
      <p style="color: #666; font-size: 15px; line-height: 1.5;">You asked to reset the password for your aatrend account. Click the button below to choose a new password.</p>
      <div style="margin: 30px 0;">
        <a href="${resetUrl}" style="display: inline-block; background-color: #ea580c; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 12px 28px; border-radius: 999px;">Reset Password</a>
      </div>
      <p style="color: #999; font-size: 13px; line-height: 1.5;">This link works for <b>1 hour</b> only and can be used once.<br>If you didn't ask for this, please ignore this email.</p>
      <p style="color: #999; font-size: 12px; line-height: 1.5;">If the button doesn't work, copy and paste this link into your browser:<br><span style="word-break: break-all;">${resetUrl}</span></p>
    </div>
    <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 11px; color: #888;">
      <p style="margin: 5px 0;">&copy; ${new Date().getFullYear()} aatrend | Dhaka, Bangladesh</p>
    </div>
  </div>`;
}

/** Send the password-reset link email. Throws on failure — callers catch it. */
export async function sendResetPasswordEmail(
  to: string,
  resetUrl: string
): Promise<void> {
  await transporter().sendMail({
    from: `"aatrend" <${process.env.EMAIL_USER}>`,
    to,
    subject: "Reset your aatrend password",
    html: resetEmailHtml(resetUrl),
  });
}

function verificationCodeHtml(code: string): string {
  return `
  <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 500px; margin: auto; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden;">
    <div style="background-color: #111827; padding: 25px; text-align: center;">
      <p style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 800;">aa<span style="color: #ea580c;">trend</span></p>
    </div>
    <div style="padding: 30px; background-color: #ffffff; text-align: center;">
      <h2 style="color: #333; margin-bottom: 10px; font-size: 22px;">Your aatrend verification code</h2>
      <p style="color: #666; font-size: 15px; line-height: 1.5;">Enter this code on the registration page to verify your email and finish creating your account.</p>
      <div style="margin: 30px 0;">
        <span style="display: inline-block; background-color: #fff7ed; border: 1px dashed #ea580c; color: #111827; font-size: 32px; font-weight: 800; letter-spacing: 10px; padding: 14px 20px 14px 30px; border-radius: 12px;">${code}</span>
      </div>
      <p style="color: #999; font-size: 13px; line-height: 1.5;">This code works for <b>10 minutes</b> only and can be used once.<br>If you didn't ask for this, please ignore this email.</p>
    </div>
    <div style="background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 11px; color: #888;">
      <p style="margin: 5px 0;">&copy; ${new Date().getFullYear()} aatrend | Dhaka, Bangladesh</p>
    </div>
  </div>`;
}

/** Send the 6-digit registration verification code. Throws on failure — callers catch it. */
export async function sendVerificationCodeEmail(to: string, code: string): Promise<void> {
  await transporter().sendMail({
    from: `"aatrend" <${process.env.EMAIL_USER}>`,
    to,
    subject: `Your aatrend verification code is ${code}`,
    html: verificationCodeHtml(code),
  });
}
