import { requireUser, signOut } from "@/auth";
import { deleteUserData } from "@/lib/reviews";

export default async function Account() {
  const u = await requireUser("/account");
  return (
    <section className="hero">
      <h1>Account</h1>
      <p className="lede">Signed in as {u.email}</p>
      <div className="row">
        <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
          <button className="btn secondary" type="submit">Sign out</button>
        </form>
      </div>
      <h2>Your data</h2>
      <p className="small">Deleting your data removes your account, every review you wrote (published or not) and any PG listings we haven&apos;t checked yet. This can&apos;t be undone.</p>
      <form action={async () => { "use server"; await deleteUserData(u.id); await signOut({ redirectTo: "/" }); }}>
        <button className="btn danger" type="submit">Delete my data</button>
      </form>
    </section>
  );
}
