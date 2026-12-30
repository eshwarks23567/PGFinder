"use client";
import { useActionState } from "react";
import { submitListingAction, type ListingState } from "@/app/list/actions";
import { groupByCluster } from "@/lib/format";
import { PinPicker, type PickerPark } from "./PinPicker";

export function ListingForm({ parks, parkId }: { parks: (PickerPark & { cluster: string })[]; parkId: number }) {
  const [state, action, pending] = useActionState(submitListingAction, { attempt: 0 } as ListingState);
  if (state.done) {
    return <p className="notice" role="status">Thanks. We&apos;ll check {state.done} and it appears once verified, usually within a few days.</p>;
  }
  const v = state.values ?? {};
  return (
    // Remounted after each try so the fields refill from what was sent (React clears a form after its action runs).
    <form key={state.attempt} action={action} className="stack">
      {/* Focused on arrival: the error is at the top and the person is at the Send button. */}
      {state.error && <p className="error" role="alert" tabIndex={-1} ref={(el) => el?.focus()}>{state.error}</p>}
      <label>Nearest tech park
        <select name="park" defaultValue={v.park ?? parkId} id="listing-park">
          {groupByCluster(parks).map(([area, list]) => (
            <optgroup key={area} label={area}>{list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
          ))}
        </select>
      </label>
      <label>Name of the PG<input name="name" required defaultValue={v.name} /></label>
      <label>Address<input name="address" required defaultValue={v.address} /></label>
      <PinPicker parks={parks} parkSelect="listing-park" lat={v.lat ?? ""} lng={v.lng ?? ""} />
      <label>For
        <select name="gender" defaultValue={v.gender ?? "any"}>
          <option value="male">Men</option><option value="female">Women</option><option value="any">Men and women</option>
        </select>
      </label>

      <fieldset className="stack">
        <legend>Rooms</legend>
        <p className="small muted">Fill in rent only for the room types you have.</p>
        {[1, 2, 3, 4].map((n) => (
          <div className="rooms-edit" key={n}>
            <b style={{ alignSelf: "center" }}>{n === 1 ? "Single" : `${n} sharing`}</b>
            <label>Rent a month (₹)<input name={`rent${n}`} type="number" min={1000} defaultValue={v[`rent${n}`]} /></label>
            <label>Beds free<input name={`vacancies${n}`} type="number" min={0} defaultValue={v[`vacancies${n}`]} /></label>
          </div>
        ))}
      </fieldset>

      <div className="row">
        <label style={{ flex: 1 }}>Deposit (₹)<input name="deposit" type="number" required min={0} defaultValue={v.deposit} /></label>
        <label style={{ flex: 1 }}>Notice period (days)<input name="noticeDays" type="number" required min={0} defaultValue={v.noticeDays ?? "30"} /></label>
      </div>
      <label>Food<input name="food" defaultValue={v.food} placeholder="e.g. Breakfast and dinner, veg only" /></label>
      <label>Rules<textarea name="rules" defaultValue={v.rules} placeholder="Gate timings, visitors, smoking, alcohol" /></label>
      <label>Your mobile number<input name="ownerPhone" required inputMode="tel" autoComplete="tel" defaultValue={v.ownerPhone} /></label>
      <label className="check"><input type="checkbox" name="phonePublic" defaultChecked={v.phonePublic === "on"} /> <span>Show my number on the listing</span></label>
      <label className="check"><input type="checkbox" name="confirm" required defaultChecked={v.confirm === "on"} /> <span>I own or manage this PG and these details are true</span></label>
      <button className="btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Send for checking"}</button>
    </form>
  );
}
