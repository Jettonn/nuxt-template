import { eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "~/lib/auth";
import db from "~/lib/db";
import { verification } from "~/lib/db/schema";
import { sendOtpEmail } from "~/lib/otp-email";

const BodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

// Best-effort per-instance cooldown so the send button can't be hammered.
// NOTE: this is in-memory, so it does NOT hold across multiple serverless
// instances or survive cold starts. For production-grade limiting, back this
// with a shared store (DB / Redis) and key on IP as well as email.
const lastSentAt = new Map<string, number>();
const COOLDOWN_MS = 30_000;

export default defineEventHandler(async (event) => {
  const { email } = await readValidatedBody(event, BodySchema.parse);

  const last = lastSentAt.get(email);
  if (last && Date.now() - last < COOLDOWN_MS) {
    throw createError({
      statusCode: 429,
      statusMessage: "Too many requests",
      message: "Please wait a moment before requesting another code.",
    });
  }

  // better-auth's public send endpoint runs the email delivery as a
  // "background task": failures are logged server-side but the response is
  // still { success: true }, so the user sits waiting for an email that never
  // arrives. Instead we generate the OTP via the server-only API (stored under
  // the same identifier signIn.emailOtp verifies against) and await the
  // delivery ourselves so failures reach the UI.
  const identifier = `sign-in-otp-${email}`;
  await db.delete(verification).where(eq(verification.identifier, identifier));
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });

  try {
    await sendOtpEmail(email, otp, "sign-in");
  }
  catch (err) {
    console.error("[otp/send] OTP email delivery failed:", err);
    throw createError({
      statusCode: 502,
      statusMessage: "Email delivery failed",
      message: "We couldn't send the code. Please try again in a moment.",
    });
  }

  lastSentAt.set(email, Date.now());
  return { success: true };
});
