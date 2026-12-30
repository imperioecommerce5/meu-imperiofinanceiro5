import type { CSSProperties } from "react";
import { ImpMark } from "./Identity";
import { getAppearance, readAppearance } from "./appearance";
import { storage } from "./storage";
import type { Actor } from "./model";
import "./opening.css";

/** Appearance follows the selected profile, but no financial or identity data is shown. */
export function FinanceOpening({actor, error, retry, reload, onBack}: {
  actor: Actor, error?: string, retry?: () => void, reload?: boolean, onBack?: () => void
}) {
  const theme = getAppearance(readAppearance(storage, actor))!;
  const style = {
    "--opening-bg": theme.bg, "--opening-accent": theme.accent,
    "--opening-ink": theme.dark ? "#edf3f0" : "#20312a",
    "--opening-muted": theme.dark ? "#b1c2ba" : "#52685c",
  } as CSSProperties;
  return (
    <main className="imp-opening" style={style} aria-label="Abertura do IMP Finance">
      <div className="imp-opening-inner">
        <div className="imp-opening-brand" role="img" aria-label="IMP Finance">
          <ImpMark/><span>Finance</span>
        </div>
        {!error && <div className="imp-opening-track" aria-hidden="true"/>}
        <p className="imp-opening-copy" role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"} aria-atomic="true">
          {error || "Preparando suas finanças…"}
        </p>
        {retry && <button type="button" className={"imp-opening-recovery"+(!error ? " imp-opening-recovery-delayed" : "")} onClick={retry}>Tentar novamente</button>}
        {reload && <a href="" className="imp-opening-recovery imp-opening-recovery-delayed">Tentar novamente</a>}
        {onBack && error && <button type="button" className="imp-opening-recovery" onClick={onBack}>Voltar à escolha de perfil</button>}
      </div>
    </main>
  );
}
