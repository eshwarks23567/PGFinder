// Test helper shared by listings and reviews tests.
/** A valid owner form; overrides replace fields, and a null drops one. */
export function listingForm(o: Record<string, string | null> = {}): FormData {
  const base: Record<string, string> = {
    name: "Owner Test PG", address: "12 Neeladri Road, Electronic City", lat: "12.845", lng: "77.665", gender: "male",
    deposit: "10000", noticeDays: "30", food: "Veg, 3 meals", rules: "", ownerPhone: "98450 12345",
    rent2: "8000", vacancies2: "1", rent3: "6500", vacancies3: "0", confirm: "on",
  };
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...o })) if (v !== null) fd.set(k, v);
  return fd;
}
