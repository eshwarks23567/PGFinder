import { devSignIn, signIn } from "@/auth";

export default async function SignIn({ searchParams }: PageProps<"/signin">) {
  const raw = (await searchParams).callbackUrl;
  const callbackUrl = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  return (
    <section className="hero stack">
      <h1>Sign in</h1>
      <p className="lede">You only need to sign in to write a review. Browsing PGs never needs an account.</p>
      {process.env.AUTH_GOOGLE_ID && (
        <form action={async () => { "use server"; await signIn("google", { redirectTo: callbackUrl }); }}>
          <button className="btn" type="submit">Continue with Google</button>
        </form>
      )}
      {devSignIn && (
        <form className="stack" action={async (fd: FormData) => {
          "use server";
          await signIn("dev", { email: fd.get("email"), redirectTo: callbackUrl });
        }}>
          <p className="notice small">Google sign-in isn&apos;t set up, so this development-only form signs you in with any email.</p>
          <label>Email<input name="email" type="email" required autoComplete="email" /></label>
          <button className="btn" type="submit">Sign in</button>
        </form>
      )}
    </section>
  );
}
