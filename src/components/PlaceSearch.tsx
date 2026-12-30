/** Search any place: a plain GET form, so it works before (and without) JavaScript. */
export function PlaceSearch({ q = "", autoFocus = false }: { q?: string; autoFocus?: boolean }) {
  return (
    <form className="place-search" action="/near" method="get" role="search">
      <label htmlFor="place-q">Search any place in Bengaluru</label>
      <div className="row">
        <input id="place-q" name="q" defaultValue={q} required minLength={3} maxLength={100} autoFocus={autoFocus}
          placeholder="Office, college or area, e.g. Koramangala" autoComplete="off" enterKeyHint="search" />
        <button className="btn" type="submit">Search</button>
      </div>
    </form>
  );
}
