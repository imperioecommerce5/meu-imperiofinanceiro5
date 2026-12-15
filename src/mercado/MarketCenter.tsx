import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Warehouse,
  ShoppingBag,
  Radar,
  Plus,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Upload,
  CheckCircle2,
  Boxes,
} from "lucide-react";
import {
  aplicar,
  vazio,
  type Central,
  type Operacao,
  type Produto,
} from "./core";
import { exemplo } from "./demo";
import { Galpao } from "./Galpao";
import { HistoricoView } from "./HistoricoView";
import { Forms, type Modal } from "./Forms";
import { RadarPage, Orders, Results } from "./Panels";
import { real, IconButton } from "./ui";
import "./market.css";
const tabs = [
  ["Galpão", Warehouse, "Galpão virtual"],
  ["Radar", Radar, "Radar de produtos"],
  ["Pedidos", ShoppingBag, "Pedidos"],
  ["Resultados", ChartNoAxesCombined, "Resultados"],
] as const;
type Props = {
  stored?: Central;
  actor: string;
  demo: boolean;
  date: string;
  reserve: number;
  status: string;
  saving: boolean;
  error: string;
  hidden: boolean;
  toggle: () => void;
  back: (reserve?: boolean) => void;
  persist: (before: Central | undefined, next: Central) => Promise<void>;
};
export default function MarketCenter({
  stored,
  demo,
  date,
  actor,
  reserve,
  status,
  saving,
  error,
  hidden,
  toggle,
  back,
  persist,
}: Props) {
  const [page, setPage] = useState(0), [abaHistorico,setAbaHistorico]=useState(true),
    [id, setId] = useState(""),
    [grupo, setGrupo] = useState(0),
    [channel, setChannel] = useState(0);
  const [modal, show] = useState<Modal | null>(null),
    [notice, notify] = useState("");
  const d = useMemo(
    () => stored ?? (demo ? exemplo(date) : vazio()),
    [stored, demo, date],
  );
  const cash = (n: number | null) =>
    hidden && n != null ? "R$ ••••" : real(n);
  function go(i: number) {
    setPage(i);
    window.scrollTo(0, 0);
  }
  function focus(p: Produto) {
    setId(p.id);
    setGrupo(Math.floor(p.pos / 9));
    go(0);
  }
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => notify(""), 3200);
      return () => clearTimeout(t);
    }
  }, [notice]);
  async function save(op: Operacao) {
    const next = aplicar(d, op, date, actor);
    await persist(stored, next);
    if (op.tipo === "produto") focus(op.item);
    if (op.tipo === "excluir") setId("");
    show(null);
    notify(
      {
        produto: "Produto salvo",
        excluir: "Cadastro excluído",
        estoque: "Estoque atualizado",
        pedido: "Venda registrada e estoque atualizado",
        liberar: "Recebimento registrado",
        cancelar: "Venda cancelada e estoque devolvido",
        analisar: "Radar atualizado",
        descartar: "Análise removida",
        importarHistorico: "Histórico Mercado Livre atualizado",
      }[op.tipo],
    );
  }
  const novo = (p?: Produto, pos?: number) => show({ tipo: "produto", p, pos });
  const mover = (p?: Produto) => show({ tipo: "estoque", p });
  const vender = (p?: Produto) => show({ tipo: "pedido", p });
  const selected = d.produtos.find((x) => x.id === id);
  return (
    <div className="ml-center">
      <header className="m-top">
        <div className="m-wrap m-topin">
          <div className="m-brand">
            <span>
              <Boxes size={25} strokeWidth={2.05} />
            </span>
            <div>
              <b>Mercado Livre</b>
              <small>MEU IMPÉRIO</small>
            </div>
          </div>
          <nav aria-label="Seções da central">
            {tabs.map(([name, Icon], i) => (
              <button
                key={name}
                aria-current={page === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon size={18} />
                {name}
              </button>
            ))}
          </nav>
          <div className="m-actions">
            <IconButton
              label={hidden ? "Mostrar valores" : "Ocultar valores"}
              icon={hidden ? EyeOff : Eye}
              action={toggle}
            />
            <button className="m-btn m-back" onClick={() => back()}>
              <ArrowLeft size={16} />
              Financeiro
            </button>
          </div>
        </div>
      </header>
      <main className="m-wrap m-main">
        <div className="m-row m-heading">
          <div>
            <h1>{tabs[page][2]}</h1>
            <div className="m-state">
              <i
                className={"m-dot " + (demo ? "gold" : error ? "red" : "mint")}
              />
              {saving
                ? "Salvando…"
                : demo
                  ? "Demonstração · Dados fictícios"
                  : status === "Salvo"
                    ? "Dados salvos"
                    : status}
            </div>
          </div>
          <div className="m-actions">
            {page === 0 && (
              <>
                {!!d.produtos.length && (
                  <button className="m-btn" onClick={() => mover(selected)}>
                    <ArrowLeftRight size={16} />
                    Movimentar
                  </button>
                )}
                <button className="m-btn primary" onClick={() => novo()}>
                  <Plus size={19} />
                  Novo produto
                </button>
              </>
            )}
            {page === 1 && (
              <>
                <button
                  className="m-btn"
                  onClick={() => show({ tipo: "importar" })}
                >
                  <Upload size={17} />
                  Importar
                </button>
                <button
                  className="m-btn primary"
                  onClick={() => show({ tipo: "estudo" })}
                >
                  <Plus size={18} />
                  Nova análise
                </button>
              </>
            )}
            {page > 1 && (
              <button
                className="m-btn primary"
                onClick={() => (d.produtos.length ? vender() : novo())}
              >
                <Plus size={18} />
                {d.produtos.length ? "Registrar venda" : "Novo produto"}
              </button>
            )}
          </div>
        </div>
        {error && !modal && (
          <p role="alert" className="m-error">
            {error}
          </p>
        )}
        {page > 1 && !demo && <div className="m-switch" aria-label="Origem dos dados">
          <button className={abaHistorico?"active":""} aria-pressed={abaHistorico} onClick={()=>setAbaHistorico(true)}>Histórico Mercado Livre</button>
          <button className={!abaHistorico?"active":""} aria-pressed={!abaHistorico} onClick={()=>setAbaHistorico(false)}>Lançamentos manuais</button>
        </div>}
        {page > 1 && !demo && abaHistorico ? (
          <HistoricoView key={page} historico={d.historicoML} resultados={page===3} cash={cash} saving={saving}
            importar={(h)=>save({tipo:"importarHistorico",historico:h})}/>
        ) : page === 0 ? (
          <Galpao
            {...{
              d,
              date,
              cash,
              novo,
              mover,
              vender,
              reserve,
              id,
              setId,
              grupo,
              setGrupo,
            }}
            openReserve={() => back(true)}
          />
        ) : page === 1 ? (
          <RadarPage
            d={d}
            cash={cash}
            show={show}
            channel={channel}
            change={setChannel}
          />
        ) : page === 2 ? (
          <Orders d={d} cash={cash} show={show} />
        ) : (
          <Results d={d} date={date} cash={cash} product={focus} />
        )}
      </main>
      {modal && (
        <Forms
          key={modal.tipo}
          {...{ m: modal, d, date, show, busy: saving, save, cash, channel }}
          close={() => show(null)}
        />
      )}
      {notice && (
        <div role="status" className="m-toast">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}
    </div>
  );
}
