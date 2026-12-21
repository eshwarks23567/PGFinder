/** The yellow commute block: minutes to the park at 9 am, like an autorickshaw meter. */
export function Meter({ minutes }: { minutes: number | null | undefined }) {
  if (minutes == null) return <div className="meter pending"><span className="min">Commute pending</span></div>;
  return (
    <div className="meter"><span className="min">{minutes}</span> <span className="unit">min at 9 am</span></div>
  );
}
