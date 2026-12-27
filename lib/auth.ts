import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { passwordProblem, SAME_PASSWORD } from "./profile";

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const baseURL = process.env.BETTER_AUTH_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");
const trustedOrigins = [process.env.VERCEL_URL, vercelHost].filter(Boolean).map((h) => `https://${h}`);

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
  user: {
    additionalFields: {
      firstName: { type: "string", required: true },
      lastName: { type: "string", required: true },
      phone: { type: "string", required: false },
      isDemo: { type: "boolean", required: false, input: false, defaultValue: false },
    },
  },
  // Details are changed through saveAccount, which checks them first.
  disabledPaths: ["/update-user"],
  session: { expiresIn: 60 * 60 * 24 * 30 },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/change-password") {
        const { currentPassword, newPassword } = ctx.body ?? {};
        const problem = passwordProblem(String(newPassword ?? "")) ?? (newPassword === currentPassword ? SAME_PASSWORD : null);
        if (problem) throw new APIError("BAD_REQUEST", { message: problem });
      }
      if (ctx.path !== "/sign-up/email") return;
      const problem = passwordProblem(String(ctx.body?.password ?? ""));
      if (problem) throw new APIError("BAD_REQUEST", { message: problem });
      if (!ctx.body?.username) throw new APIError("BAD_REQUEST", { message: "Choose a username" });
    }),
  },
  plugins: [username(), nextCookies()], // nextCookies must stay last
});

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session.user;
}
