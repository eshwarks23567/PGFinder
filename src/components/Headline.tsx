import BlurText from "./reactbits/BlurText";

/** Page h1 whose words blur in once (React Bits BlurText). Screen readers get the plain text. */
export function Headline({ text }: { text: string }) {
  return <BlurText as="h1" className="headline" text={text} delay={60} stepDuration={0.3} blur={8} distance={12} trigger="load" />;
}
