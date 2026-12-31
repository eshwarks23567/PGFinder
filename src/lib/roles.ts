export function isAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email.trim().toLowerCase());
}

/** Google sign-ins count only with an email Google has verified, so nobody gets in as an admin's address unverified. */
export const verifiedSignIn = (provider: string | undefined, emailVerified: unknown) => provider !== "google" || emailVerified === true;
