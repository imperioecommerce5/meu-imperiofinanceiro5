/** Shared mark for the account chooser, the navigation and the initial load. */
export function FinanceBrand() {
  return (
    <span className="finance-brand">
      <svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor">
        <path d="M1 9 11 3v24L1 33zM13 9 23 3v24l-10 6zM25 9l10-6v24l-10 6z" />
      </svg>
      <b>IMP</b> Finance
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
