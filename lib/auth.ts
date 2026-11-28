// lib/auth.ts
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";
import { env } from "./env";
import { createGuest } from "./guest";

// Local-only quick login for browsers and tests. Requires a development build
// AND DEV_LOGIN=1, so it cannot exist in a production build.
const devLoginEnabled =
  process.env.NODE_ENV === "development" && process.env.DEV_LOGIN === "1";

export const guestDemoEnabled = process.env.GUEST_DEMO === "1";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: env.NEXTAUTH_SECRET,
  adapter: {
    ...PrismaAdapter(prisma),
    async getUser(id) {
      // Auth.js uses this lookup to decide whether to link an OAuth account
      // to the current identity. A guest must sign in to a separate account.
      const user = await prisma.user.findUnique({ where: { id, isGuest: false } });
      return user?.email ? { ...user, email: user.email } : null;
    },
  },
  providers: [
    Google({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    }),
    ...(guestDemoEnabled
      ? [
          Credentials({
            id: "guest",
            name: "Guest demo",
            credentials: { timeZone: {} },
            async authorize(credentials, request) {
              // Reuse an active guest if another CTA is clicked in this browser.
              const session = await auth();
              if (session?.guest) {
                return { id: session.user.id, name: session.user.name };
              }
              if (session?.user) return null;
              return createGuest(credentials.timeZone, request);
            },
          }),
        ]
      : []),
    ...(devLoginEnabled
      ? [
          Credentials({
            id: "dev-login",
            name: "Dev login",
            credentials: { email: {} },
            async authorize(credentials) {
              const email = String(credentials?.email ?? "");
              if (!email.endsWith("@example.com")) return null;
              return prisma.user.findUnique({ where: { email } });
            },
          }),
        ]
      : []),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.sub = user.id;
        delete token.guestExpiresAt;
        delete token.guestWorkspaceVersion;
      }
      const expiresAt = token.guestExpiresAt;
      if (account?.provider === "guest" || typeof expiresAt === "number") {
        if (!guestDemoEnabled || !token.sub) return null;
        if (typeof expiresAt === "number" && expiresAt <= Date.now()) return null;
        const guest = await prisma.user.findUnique({
          where: { id: token.sub, isGuest: true, guestExpiresAt: { gt: new Date() } },
          select: { guestExpiresAt: true, updatedAt: true },
        });
        if (!guest?.guestExpiresAt) return null;
        token.guestExpiresAt = guest.guestExpiresAt.getTime();
        token.guestWorkspaceVersion = guest.updatedAt.getTime();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      const { guestExpiresAt, guestWorkspaceVersion } = token;
      if (typeof guestExpiresAt === "number" && typeof guestWorkspaceVersion === "number") {
        return {
          ...session,
          guest: { expiresAt: guestExpiresAt, workspaceVersion: guestWorkspaceVersion },
          expires: new Date(guestExpiresAt).toISOString(),
        };
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
});
