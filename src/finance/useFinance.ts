import { storage } from "./storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  doc,
  onSnapshot,
  runTransaction,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import {
  Finance,
  empty,
  migrate,
  validateFinance,
  generateRecurring,
  entry,
  today,
  Actor,
  attributeChanges,
  uid,
} from "./model";
const KEY = "meu_imperio_finance_v2";
/**
 * O estado Finance é uma estrutura JSON. O Firebase não aceita `undefined`,
 * inclusive em lançamentos antigos e políticas históricas dos potes.
 * A serialização remove apenas propriedades opcionais `undefined`, sem
 * recalcular saldos, mexer em distribuições ou excluir movimentações.
 */
export function financeForFirestore(finance: Finance): Finance {
  const json = JSON.stringify(finance);
  if (!json) throw new Error("Não foi possível preparar o financeiro para salvar.");
  const prepared = JSON.parse(json) as Finance;
  validateFinance(prepared);
  return prepared;
}
export function demoData(): Finance {
  const f = empty();
  f.configured = true;
  f.entries = [
    entry(
      {
        id: "demo-income",
        kind: "income",
        description: "Aporte do mês",
        cents: 1000000,
        date: today(),
      },
      f.pots,
    ),
    entry(
      {
        id: "demo-expense",
        kind: "expense",
        description: "Compras da semana",
        cents: 32750,
        date: today(),
        pot: "supermercado",
      },
      f.pots,
    ),
    entry(
      {
        id: "demo-bill",
        kind: "expense",
        description: "Internet residencial",
        cents: 11990,
        date: today(),
        status: "pending",
        pot: "free",
      },
      f.pots,
    ),
  ];
  f.goals = [
    {
      id: "demo-goal",
      name: "Reserva de emergência",
      target: 2000000,
      pot: "nosso_patrimonio",
      opening: 0,
      deadline: `${Number(today().slice(0, 4)) + 1}-06-30`,
    },
  ];
  return f;
}
export function useFinance(demo: boolean, actor: Actor, asOf = today()) {
  const [data, setData] = useState<Finance | null>(null);
  const [status, setStatus] = useState("Carregando");
  const [error, setError] = useState("");
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const fresh = useRef(demo);
  const deferredSnapshot = useRef<Finance | null>(null);
  const retry = useCallback(() => {
    if (busy.current) return;
    setError("");
    setStatus("Reconectando");
    setRetryCount(n => n + 1);
  }, []);
  const ref = useRef<Finance | null>(null);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const receive = useCallback((f: Finance) => {
    ref.current = f;
    setData(f);
  }, []);
  useEffect(() => {
    if (demo) {
      const raw = storage.getItem("imperio_demo");
      try {
        receive(raw ? migrate({ financeV2: JSON.parse(raw) }) : demoData());
      } catch {
        receive(demoData());
      }
      setStatus("Demonstração local");
      return;
    }
    fresh.current = false;
    const restoreBackup = () => {
      if (ref.current) return;
      const backup = storage.getItem(KEY);
      if (!backup) return;
      try {
        const f = JSON.parse(backup) as Finance;
        validateFinance(f);
        receive(f);
      } catch { setError("O backup local não pôde ser lido."); }
    };
    // Firestore pode responder primeiro do cache, mesmo sem conexão.
    // Nunca confundir cache com uma leitura confirmada pelo servidor, nem
    // substituir dados recentes por um snapshot antigo.
    const offline = () => {
      fresh.current = false;
      setStatus("Sem conexão · dados desatualizados");
      if (!ref.current) setError("Sem conexão. Tente sincronizar novamente para acessar os dados.");
    };
    const online = () => { if (!busy.current) retry(); };
    const stop = onSnapshot(
      doc(db, "imperio_finance", "familia_imperio"),
      { includeMetadataChanges: true },
      (snap) => {
        try {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) {
            if (!snap.metadata.hasPendingWrites) {
              fresh.current = false;
              if (!busy.current) {
                if (!ref.current && snap.exists()) receive(migrate(snap.data()));
                else restoreBackup();
                setStatus("Aguardando sincronização · dados em cache");
                if (!ref.current) setError("Ainda não foi possível obter dados confirmados do servidor. Tente sincronizar novamente.");
              }
            }
            return;
          }
          const f = migrate(snap.exists() ? snap.data() : null);
          fresh.current = true;
          setLastSync(Date.now());
          if (busy.current) {
            deferredSnapshot.current = f;
          } else {
            receive(f);
            storage.setItem(KEY, JSON.stringify(f));
            setStatus("Salvo");
            setError("");
          }
        } catch (e) {
          fresh.current = false;
          setError((e as Error).message);
          setStatus("Falha ao carregar");
        }
      },
      () => {
        fresh.current = false;
        setStatus("Sem conexão com a nuvem");
        setError("Não foi possível acessar os dados atualizados. Reconecte para salvar; os valores exibidos podem estar desatualizados.");
        restoreBackup();
      },
    );
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      stop();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [demo, receive, retryCount, retry]);
  const save = useCallback(
    async (transform: (f: Finance) => Finance, backupBefore = false, expectedRevision?: number) => {
      if (!ref.current || busy.current)
        throw new Error("Aguarde o carregamento ou o salvamento atual.");
      if (!demo && (!fresh.current || !navigator.onLine))
        throw new Error("Sem sincronização com o servidor. Reconecte e confira os dados antes de salvar; sua edição foi mantida.");
      if (expectedRevision !== undefined && expectedRevision !== ref.current.revision)
        throw new Error("Os dados mudaram em outro dispositivo. Confira a versão atual antes de confirmar.");
      busy.current = true;
      setSaving(true);
      setStatus("Sincronizando");
      setError("");
      try {
        const expected = ref.current.revision;
        const backupId = uid();

        let saved: Finance;
        if (demo) {
          if (
            backupBefore &&
            !storage.setItem("imperio_last_reset", JSON.stringify(ref.current))
          )
            throw new Error(
              "Não foi possível guardar a cópia anterior. O reset foi cancelado.",
            );
          saved = attributeChanges(
            ref.current,
            transform(structuredClone(ref.current)),
            actor,
          );
          saved.revision = expected + 1;
          validateFinance(saved);
          if (!storage.setItem("imperio_demo", JSON.stringify(saved)))
            throw new Error("Não foi possível salvar nesta demonstração. A edição foi mantida.");
        } else {
          saved = await runTransaction(db, async (tx) => {
            const target = doc(db, "imperio_finance", "familia_imperio");
            const snap = await tx.get(target);
            const current = migrate(snap.exists() ? snap.data() : null);
            if (current.revision !== expected)
              throw new Error(
                "Os dados mudaram em outro dispositivo. Atualize a página e tente novamente.",
              );
            const next = attributeChanges(
              current,
              transform(structuredClone(current)),
              actor,
            );
            next.revision = current.revision + 1;
            validateFinance(next);
            // Evita erro do Firestore ao salvar campos opcionais undefined
            // presentes em dados históricos ou em lançamentos editados.
            const nextForFirestore = financeForFirestore(next);
            // Keep every legacy field as a rollback copy; only financeV2 is written.
            if (
              new TextEncoder().encode(
                JSON.stringify({
                  ...(snap.exists() ? snap.data() : {}),
                  financeV2: nextForFirestore,
                }),
              ).length > 850000
            )
              throw new Error(
                "O histórico está próximo do limite deste formato de armazenamento. Exporte um backup e solicite a migração para lançamentos individuais antes de continuar.",
              );
            if (backupBefore)
              tx.set(doc(db, "imperio_finance_backups", backupId), {
                financeV2: financeForFirestore(current),
                createdAt: serverTimestamp(),
                createdBy: actor,
              });
            tx.set(target, { financeV2: nextForFirestore }, { merge: true });
            return nextForFirestore;
          });
          storage.setItem(KEY, JSON.stringify(saved));
        }
        receive(saved);
        if (!demo) setLastSync(Date.now());
        setStatus(demo ? "Demonstração local" : fresh.current ? "Salvo" : "Sem conexão · confira a sincronização");
        return saved;
      } catch (e) {
        const message = (e as Error).message;
        setStatus("Falha ao salvar");
        setError(message);
        throw e;
      } finally {
        busy.current = false;
        setSaving(false);
        const pending = deferredSnapshot.current;
        deferredSnapshot.current = null;
        if (pending && (!ref.current || pending.revision > ref.current.revision)) {
          receive(pending);
          storage.setItem(KEY, JSON.stringify(pending));
        }
      }
    },
    [demo, receive, actor],
  );
  useEffect(() => {
    if (!data || saving || (!demo && status !== "Salvo")) return;
    const generated = generateRecurring(data, asOf);
    if (generated.entries.length !== data.entries.length)
      save((f) => generateRecurring(f, asOf)).catch(() => {});
  }, [data, saving, status, demo, save, asOf]);
  async function lastReset(): Promise<Finance> {
    if (demo) {
      const raw = storage.getItem("imperio_last_reset");
      if (!raw) throw new Error("Ainda não há cópia de reset para recuperar.");
      const f = JSON.parse(raw);
      validateFinance(f);
      return migrate({ financeV2: f });
    }
    const snap = await getDocs(
      query(
        collection(db, "imperio_finance_backups"),
        orderBy("createdAt", "desc"),
        limit(1),
      ),
    );
    if (snap.empty)
      throw new Error("Ainda não há cópia de reset para recuperar.");
    return migrate(snap.docs[0].data());
  }
  return { data, save, status, error, saving, lastReset, lastSync, retry };
}
