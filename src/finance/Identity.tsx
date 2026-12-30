import type { SVGProps } from "react";

/** One geometric IMP mark for the whole product family. */
export const IMP_MARK_PATH = "M2 9 12 2V32H2ZM17 2 33 14 49 2V32H39V20L33 25 27 20V32H17ZM55 2H76L84 10V18L76 25H65V32H55ZM65 11V16H74V11Z";

export function ImpMark(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 86 34" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
    <path fillRule="evenodd" d={IMP_MARK_PATH}/>
  </svg>;
}

/** Shared mark for the account chooser, navigation and first load. */
export function FinanceBrand() {
  return (
    <span className="finance-brand">
      <ImpMark className="imp-mark"/><span className="sr-only">IMP </span>Finance
    </span>
  );
}

// A fixed guilloche pattern, independent of the user's account and figures.
const lines = Array.from({ length: 35 }, (_, i) => (
  <path key={i} d={`M-30 ${135+i*1.9} C95 ${148-i*3.4} 127 ${-126+i*6} 235 ${51+i*1.8} S328 ${102-i*3} 405 ${-48+i*4}`}/>
));
export function Engraving() {
  return (
    <svg aria-hidden="true" className="finance-engraving" viewBox="0 0 380 180"
      fill="none" stroke="currentColor" strokeWidth=".85" preserveAspectRatio="none">
      {lines}
    </svg>
  );
}
