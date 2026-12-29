import { useEffect, useState, useRef } from "react";
import {
  browserSessionPersistence,
  setPersistence,
  signInWithCustomToken,
  signOut,
} from "firebase/auth";
import { auth } from "./firebase";
import FinanceCenterView from "./components/FinanceCenterView";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { FinanceBrand, Engraving } from "./finance/Identity";
import { Actor } from "./finance/model";
import "./finance/finance.css";
import "./finance/refinements.css";

export default function App() {
  const demo =
    new URLSearchParams(window.location.search).get("demo") === "1" ||
    document.documentElement.dataset.demo === "true";
  const fixture = demo ? document.documentElement.dataset.demoProfile : null;
  useEffect(() => {
    // Links salvos da antiga Central abrem apenas o Financeiro.
    function clearRetiredRoute() {
      if (window.location.hash === "#mercado") {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    }
    clearRetiredRoute();
    window.addEventListener("hashchange", clearRetiredRoute);
    return () => window.removeEventListener("hashchange", clearRetiredRoute);
  }, []);
  const [session, setSession] = useState<Actor | null>(
    fixture === "voce" || fixture === "esposa" ? fixture : null,
  );
  const [loadingProfile, setLoadingProfile] = useState<Actor | null>(null);
  const [error, setError] = useState("");
  const loginLock = useRef(false);

  async function loginAs(profile: Actor) {
    if(loginLock.current) return;
    loginLock.current = true;
    setError("");
    setLoadingProfile(profile);
    try {
      if (!demo) {
        const response = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile }),
          credentials: "same-origin",
        });
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json"))
          throw new Error(
            "A função de acesso não respondeu corretamente. Faça um novo deploy desta versão na Vercel.",
          );
        const data = await response.json();
        if (!response.ok || !data.token)
          throw new Error(
            data.error ||
              (response.status === 503
                ? "Este deploy não recebeu a configuração de acesso do Firebase."
                : "Não foi possível entrar."),
          );
        await setPersistence(auth, browserSessionPersistence);
        await signInWithCustomToken(auth, data.token);
      }
      setSession(profile);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      loginLock.current = false;
      setLoadingProfile(null);
    }
  }

  async function logout() {
    if (!demo) await signOut(auth);
    setSession(null);
    setError("");
  }

  if (session)
    return <FinanceCenterView actor={session} demo={demo} onLogout={logout} />;

  return (
    <div className="login-page">
      <main className="login-form">
        <div className="login-profile-panel">
          <div className="identity-header">
            <FinanceBrand />
            <Engraving />
          </div>
          <h1>Quem está entrando?</h1>
          <p>Escolha o perfil que vai registrar as movimentações.</p>
          <div className="profile-picker" role="group" aria-label="Quem está entrando" aria-busy={!!loadingProfile}>
            {(["voce", "esposa"] as const).map(profile => {
              const name = profile === "voce" ? "Rhuan" : "Anne";
              const active = loadingProfile === profile;
              return <button key={profile} type="button" disabled={!!loadingProfile}
                aria-label={active ? "Entrando…" : "Entrar como " + name}
                onClick={() => loginAs(profile)}>
                <span aria-hidden="true">{name[0]}</span>
                <strong>{active ? "Entrando…" : name}</strong>
                {active ? <LoaderCircle className="finance-spinner" size={19}/> : <ArrowRight size={19}/>}
              </button>;
            })}
          </div>
          {error && (
            <div className="notice danger" role="alert">
              {error}
            </div>
          )}
          {demo ? (
            <p className="demo-login-note">
              Demonstração com dados fictícios.
            </p>
          ) : (
            <a href="?demo=1" className="text-button">
              Conhecer a demonstração
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
