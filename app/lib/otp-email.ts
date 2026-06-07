import { Resend } from "resend";

import { APP_NAME } from "./constants";
import env from "./env";

const resend = new Resend(env.RESEND_API_KEY);

function otpEmailHtml(otp: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:32px 16px;background:#fafaf9;font-family:ui-sans-serif,system-ui,sans-serif;color:#1c1917;">
    <table role="presentation" cellspacing="0" cellpadding="0" align="center" width="100%" style="max-width:440px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:14px;">
      <tr><td style="padding:32px;">
        <div style="font-size:14px;font-weight:600;letter-spacing:-0.01em;color:#1c1917;">${APP_NAME}</div>
        <h1 style="margin:24px 0 8px;font-size:22px;font-weight:600;letter-spacing:-0.02em;color:#1c1917;">Your sign-in code</h1>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#78716c;">Enter this code on the sign-in page to continue. It expires in 5 minutes.</p>
        <div style="display:inline-block;padding:14px 20px;background:#fafaf9;border:1px solid #e7e5e4;border-radius:10px;font-family:ui-monospace,SFMono-Regular,monospace;font-size:26px;font-weight:600;letter-spacing:0.18em;color:#1c1917;">${otp}</div>
        <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#78716c;">If you didn't request this, you can safely ignore this email.</p>
      </td></tr>
    </table>
  </body>
</html>`;
}

/**
 * Sends an OTP email via Resend. Throws on delivery failure so callers can
 * surface the error instead of pretending the email went out.
 */
export async function sendOtpEmail(email: string, otp: string, type: string): Promise<void> {
  const subject = type === "sign-in"
    ? `Your ${APP_NAME} sign-in code`
    : `Your ${APP_NAME} verification code`;

  const { error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: email,
    subject,
    html: otpEmailHtml(otp),
  });

  if (error) {
    throw new Error(`Resend send failed: ${error.message ?? error.name}`);
  }
}
