export default function Privacy() {
  const contact = process.env.CONTACT_EMAIL ?? "the site owner";
  return (
    <article className="hero stack" style={{ maxWidth: "38rem" }}>
      <h1>Privacy notice</h1>
      <p>This notice explains what PG Finder collects, why, and how you can have it deleted, in line with India&apos;s Digital Personal Data Protection Act, 2023.</p>
      <h2>What we collect</h2>
      <ul>
        <li><b>When you sign in with Google:</b> your name and email address, so we can tie your reviews to you and stop duplicate reviews. We ask Google for nothing else: not your contacts, mail, files or location.</li>
        <li><b>Reviews:</b> your ratings and text. We publish them with your first name only.</li>
        <li><b>Proof of stay:</b> the file you upload with a review. Only our admin sees it, and we delete it as soon as the review is approved or rejected.</li>
        <li><b>Waitlist:</b> the email or phone number you give us, to tell you when PGs near your tech park are listed.</li>
        <li><b>PG listings:</b> what an owner sends us about their PG, including their mobile number. We show the number only if they ticked the box. Listings we haven&apos;t checked yet are deleted with the owner&apos;s account.</li>
        <li><b>Place search:</b> what you type in the search box is sent to OpenStreetMap&apos;s search service (Nominatim) to find the place. We keep the search text to answer the same search faster, never who searched.</li>
        <li><b>Usage:</b> an anonymous cookie that counts visits, and a scrambled (hashed) version of your IP address to stop spam. We can&apos;t recover your IP address from it.</li>
      </ul>
      <h2>What we don&apos;t do</h2>
      <p>We don&apos;t sell your data or share it with PG owners. When you tap Call or WhatsApp, your phone opens the call or chat yourself; we only count that it happened.</p>
      <h2>How long we keep it</h2>
      <p>Account and reviews: until you delete them. Proof files: until the review is checked. Waitlist contacts: until PGs near that park are listed, or until you ask us to remove them. PG listings: while the PG is listed.</p>
      <h2>Your rights</h2>
      <p>You can delete your account and reviews at any time from Account. To see, correct or delete anything else, including waitlist sign-ups, email {contact}. We reply within 30 days.</p>
    </article>
  );
}
