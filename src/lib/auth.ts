import { readFileSync } from "node:fs";
import { betterAuth } from "better-auth";
import { anonymous } from "better-auth/plugins";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { siteConfig } from "@/config/site";

const secret = readFileSync("prisma/.demo-auth-secret", "utf8");

export const auth = betterAuth({
  appName: siteConfig.name,
  baseURL: siteConfig.url,
  secret,
  database: prismaAdapter(db, { provider: "sqlite" }),
  emailAndPassword: { enabled: false },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "CUSTOMER",
        input: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "ACTIVE",
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    database: {
      generateId: "uuid",
    },
  },
  plugins: [
    anonymous({
      generateName: () => "Demo Guest",
      disableDeleteAnonymousUser: true,
    }),
    nextCookies(),
  ],
});
