import { expect, test, vi } from "vitest";

// Layouts don't protect child segments in Next 16 (partial rendering), so every admin page must check itself.
vi.mock("@/auth", () => ({
  requireAdmin: vi.fn(async () => { throw new Error("NEXT_REDIRECT"); }),
  currentUser: vi.fn(async () => null),
}));

const pages = {
  overview: () => import("./page"),
  edit: () => import("./pg/[id]/page"),
  poster: () => import("./pg/[id]/poster/page"),
  reviews: () => import("./reviews/page"),
};
const props = { params: Promise.resolve({ id: "1" }), searchParams: Promise.resolve({}) };

test.each(Object.entries(pages))("admin %s page refuses non-admins", async (_name, load) => {
  const Page = (await load()).default as (p: typeof props) => Promise<unknown>;
  await expect(Page(props)).rejects.toThrow("NEXT_REDIRECT");
});
