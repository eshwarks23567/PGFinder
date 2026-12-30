# PG Finder: real data (all parks open, owner listings, spreadsheet import)

Short design. Approved in conversation on 2026-12-30 ("every park even the coming soon and other stuff").

## Why

The site has 7 sample PGs, all in Electronic City. 12 of the 16 parks are "coming soon", so most visitors meet a waitlist. We need a way to collect real listings that involves no scraping and no invented data. Every listing is checked by the admin before anyone sees it.

## Goals

- Every park works now: a results page, a place in the home list, and commute times worked out for it.
- Owners can list their PG themselves.
- The admin can import PGs collected by hand (visits, calls) from a spreadsheet.
- Nothing new is public until the admin presses Verify. This already works: search, home pins and park counts only use verified PGs.

## Non-goals

- Scraping listing sites, or any listing the owner or the admin did not provide.
- Letting owners edit a listing after they send it. The admin edits it.
- Emailing the waitlist when a park gets its first PG. The waitlist is kept; sending to it is a later job.

## Anti-goals

- A park page that looks broken when it has no PGs yet.
- An owner's phone shown without the owner choosing to show it.

## Approaches considered

- **Open all 12 parks now (chosen by the user)** vs. open each when its first verified PG arrives. Chosen: open all now. An empty park says it has no PGs yet and offers two things: the waitlist ("tell me when the first PG here is verified") and "Own a PG near here? List it".
- **Owner form as a server action that returns its state (chosen)** vs. an API route with a fetch call (the pattern the review form uses). A server action with `useActionState` works without JavaScript, and it can return what was typed, so a long form keeps its values after an error.
- **Pin by map tap plus visible coordinate boxes (chosen)** vs. geocoding the address. Bengaluru addresses geocode poorly, so a tap is more accurate and needs no outside service. The boxes keep it usable from a keyboard and without JavaScript ("or paste coordinates from Google Maps").
- **Hand-written CSV parser (chosen)** vs. a dependency. It is about 20 lines for quoted fields, and it gets a test.

## Design

**Parks.** The `status` column goes, so every park counts as live. Its removal is a drizzle migration.
- The home hero lists all parks by area.
- The home "Coming soon" waitlist section goes.
- `getPark`, `getPg` commutes, `homePins` and `refreshCommutes` stop filtering by status.
- `joinWaitlist` drops "That park is already live." The waitlist now means "tell me when PGs appear here".
- The empty state with no filters set reads:
  - heading "No verified PGs near {park} yet";
  - the waitlist form for this park;
  - a link "Own a PG near here? List it" to `/list?park={id}`.
- The privacy page's waitlist wording changes to "to tell you when PGs near your tech park are listed".

**Owner listing.** The page is `/list`, titled "List your PG", and needs sign-in (`requireUser("/list")`). It is linked from the home page ("Own a PG? List it free") and from empty park pages.
- **Form fields:**
  - nearest park (all parks, grouped by area, preset from `?park=`);
  - a map pin placed by tapping, or typed coordinates;
  - name, address, gender;
  - rooms: the same fixed rows per sharing 1–4 as the admin form (rent and free beds);
  - deposit, notice days, food, rules;
  - owner mobile;
  - "Show my number on the listing" (unticked by default);
  - "I own or manage this PG and these details are true" (required).
- **Validation:** the existing `pgInput`, with the Google fields forced blank.
- **Saving:** saved unverified with `source: "owner"` and `submittedBy: user id`. Commutes are computed. The form is replaced by "Thanks. We'll check {name} and it appears once verified, usually within a few days."
- **Limit:** 3 listings per account per 24 hours ("You've sent 3 listings today. Try again tomorrow.").
- **Deleting an account** also deletes that account's unverified listings. Verified listings stay, with `submittedBy` cleared.
- **Privacy page:** listings are added to what is kept.

**Spreadsheet import (admin).** The page is `/admin/import` and takes one CSV with a header row and one row per room type.
- **Columns:** `name,address,lat,lng,gender,deposit,notice_days,owner_phone,phone_public,sharing,rent,free_beds,food,rules`.
- **Grouping:** rows with the same name and address (ignoring case and spaces) are one PG, and the PG fields come from its first row.
- **Preview:** each PG appears as ready, as an error with its line number and the first problem, or as "Already listed" when a PG with that name and address exists.
- **Import:** saves only the ready PGs, unverified, with `source: "import"`, then computes their commutes.
- **Limits:** 100 PGs and 200 KB per file. A template CSV can be downloaded from the page.

**Admin.**
- The overview gains "Waiting for a check" at the top. It lists unverified PGs with where each came from (Owner, Import, Admin) and when, linking to the edit page, where Mark verified already lives. When there are none: "Nothing waiting."
- The edit page shows "Listed by an owner ({email})" or "Imported" for those sources.

## Constraints

- Zero cost, no new dependencies. Next 16 conventions (read `node_modules/next/dist/docs/` before Next code).
- An owner phone is personal data. It is hidden unless ticked, and removed when unverified listings are deleted with the account.

## Left to the builder

- Exact styles, and where the "List it" link sits on the home page.
- The template CSV's example row (it must be obviously an example: "Example PG").
