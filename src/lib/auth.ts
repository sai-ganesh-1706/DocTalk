import type { NextAuthOptions } from "next-auth";
import GitHubProvider from "next-auth/providers/github";
import { prisma } from "@/lib/prisma";

type GitHubProfile = {
  id?: number | string;
  email?: string | null;
  name?: string | null;
  login?: string | null;
  avatar_url?: string | null;
};

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "github") {
        const githubProfile = profile as GitHubProfile | undefined;
        const githubId =
          account.providerAccountId ?? githubProfile?.id?.toString();

        if (!githubId) return token;

        const dbUser = await prisma.user.upsert({
          where: {
            githubId,
          },
          update: {
            email: githubProfile?.email ?? token.email ?? null,
            name: githubProfile?.name ?? githubProfile?.login ?? token.name,
            avatarUrl: githubProfile?.avatar_url ?? token.picture,
          },
          create: {
            githubId,
            email: githubProfile?.email ?? token.email ?? null,
            name: githubProfile?.name ?? githubProfile?.login ?? token.name,
            avatarUrl: githubProfile?.avatar_url ?? token.picture,
          },
        });

        token.userId = dbUser.id;
        token.sub = dbUser.id;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId;
      }

      return session;
    },
  },
};

