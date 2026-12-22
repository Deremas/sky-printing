import { cache } from "react";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loadActor } from "@/lib/sky/actor";

const ONE_DAY_SECONDS = 24 * 60 * 60;

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: ONE_DAY_SECONDS },
  jwt: { maxAge: ONE_DAY_SECONDS },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Username or Phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const identifier = String(credentials?.identifier || "").trim().toLowerCase();
        const phone = String(credentials?.identifier || "").replace(/\s+/g, "");
        const password = String(credentials?.password || "");
        if (!identifier || !password) return null;

        const user = await prisma.user.findFirst({
          where: {
            isActive: true,
            OR: [{ username: { equals: identifier, mode: "insensitive" } }, { phone }],
          },
        });
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;

        const actor = await loadActor(user.id);
        if (!actor) return null;
        return {
          id: actor.id,
          name: actor.name,
          email: actor.username,
          username: actor.username,
          role: actor.role,
          permissions: actor.permissions,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (!token.sub) return session;
      const actor = await loadActor(token.sub);
      if (!actor) {
        session.user = undefined as never;
        return session;
      }
      session.user = {
        id: actor.id,
        name: actor.name,
        username: actor.username,
        role: actor.role,
        permissions: actor.permissions,
        department: actor.department,
      } as never;
      return session;
    },
  },
};

export const getSession = cache(async () => {
  const { getServerSession } = await import("next-auth");
  return getServerSession(authOptions);
});

export async function getCurrentUser() {
  const session = await getSession();
  return (session?.user as { id?: string } | undefined)?.id ? session?.user : null;
}
