/** Shared mark for the account chooser, the navigation and the initial load. */
export function FinanceBrand() {
  return (
    <span className="finance-brand">
      <svg style={{width:52,height:25}} viewBox="0 0 76 36" fill="currentColor" aria-hidden="true"><path d="M0 5 10 9V36H0Z M13 36V0L31 14.7 48 0V36H39V19.5L31 27 22 19V36Z"/><path fillRule="evenodd" d="M51 36V6H72L76 10V22L72 26H60V36ZM60 13V19H68V13Z"/></svg><span className="sr-only">IMP </span>Finance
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
