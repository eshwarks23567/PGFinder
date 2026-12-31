import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { isAdmin, verifiedSignIn } from "@/lib/roles";

// Without Google credentials, development gets an email-only sign-in so the review flow can be tried locally.
export const devSignIn = !process.env.AUTH_GOOGLE_ID && process.env.NODE_ENV !== "production";

const providers: Provider[] = [];
if (process.env.AUTH_GOOGLE_ID) providers.push(Google);
if (devSignIn) {
  providers.push(Credentials({
    id: "dev",
    name: "Dev sign-in",
    credentials: { email: { label: "Email", type: "email" } },
    authorize: (c) => {
      const email = String(c?.email ?? "").trim().toLowerCase();
      return /^\S+@\S+\.\S+$/.test(email) ? { id: email, email, name: email.split("@")[0] } : null;
    },
  }));
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  callbacks: {
    async signIn({ user: u, account, profile }) {
      if (!u.email || !verifiedSignIn(account?.provider, profile?.email_verified)) return false;
      const id = u.email.toLowerCase();
      const db = await getDb();
      await db.insert(user).values({ id, email: id, name: u.name ?? "" })
        .onConflictDoUpdate({ target: user.id, set: { name: u.name ?? "" } });
      return true;
    },
  },
});

export type SessionUser = { id: string; email: string; name: string };

export async function currentUser(): Promise<SessionUser | null> {
  const s = await auth();
  const email = s?.user?.email?.toLowerCase();
  return email ? { id: email, email, name: s?.user?.name ?? "" } : null;
}

export async function requireUser(callbackUrl = "/"): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect(`/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser("/admin");
  if (!isAdmin(u.email)) redirect("/");
  return u;
}
