import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";

import db from "./db/index";
import env from "./env";
import { sendOtpEmail } from "./otp-email";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      // Normalize unauthenticated /get-session to a stable { session: null, user: null }
      // shape so the client can rely on it. When a session exists, fall through and
      // let better-auth return its default { session, user } payload — that's where
      // user.image lives.
      if (ctx.path === "/get-session" && !ctx.context.session) {
        return ctx.json({
          session: null,
          user: null,
        });
      }
    }),
  },
  database: drizzleAdapter(db, {
    provider: "sqlite",
  }),
  advanced: {
    database: {
      generateId: false,
    },
  },
  socialProviders: {
    google: {
      clientId: env.AUTH_GOOGLE_CLIENT_ID,
      clientSecret: env.AUTH_GOOGLE_CLIENT_SECRET,
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 5 * 60,
      // NOTE: better-auth swallows errors thrown here (it logs them and still
      // returns { success: true }), so the sign-in UI sends OTPs through
      // server/api/otp/send.post.ts instead, which awaits the delivery and
      // reports failures honestly. This callback stays as the fallback for
      // any flow that hits better-auth's own send endpoint.
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendOtpEmail(email, otp, type);
      },
    }),
  ],
});
