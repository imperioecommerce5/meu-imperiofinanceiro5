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
  LayoutDashboard,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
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
import { Overview } from "./Overview";
import { Forms, type Modal } from "./Forms";
import { RadarPage, Orders, Results } from "./Panels";
import { real, IconButton } from "./ui";
import "./market.css";
const tabs = [
  ["Visão geral", LayoutDashboard, "Visão geral"],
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
  const [railCompact, setRailCompact] = useState(() => {
    try { return window.localStorage.getItem("mercado-menu-compacto") === "1"; }
    catch { return false; }
  });
  function toggleRail() {
    const next = !railCompact;
    setRailCompact(next);
    try { window.localStorage.setItem("mercado-menu-compacto", next ? "1" : "0"); }
    catch { /* A preferência vale nesta sessão. */ }
  }
  const [page, setPage] = useState(-1),
    [id, setId] = useState(""),
    [grupo, setGrupo] = useState(0),
    [channel, setChannel] = useState(0);
  const [modal, show] = useState<Modal | null>(null),
    [notice, notify] = useState("");
  const [conexao,setConexao]=useState<{configured:boolean;connected:boolean;lastUpdate?:string|null}|null>(null);
  useEffect(()=>{
    if(demo)return;
    const scope=new AbortController();
    const read=()=>{if(document.visibilityState!=="hidden")void fetch("/api/mercado-livre?status=1",{signal:scope.signal})
      .then(r=>r.ok?r.json():null).then(v=>{if(v&&!scope.signal.aborted)setConexao(v);}).catch(()=>{});};
    read(); const timer=window.setInterval(read,45000);
    return ()=>{scope.abort();window.clearInterval(timer);};
  },[demo]);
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
        custoProduto: "Custo salvo",
        catalogoML: "Catálogo ML salvo",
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
    <div className={"ml-center m-personal-seller" + (railCompact ? " m-rail-compact" : "")}>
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
          <button className="m-rail-switch" type="button" onClick={toggleRail}
            aria-expanded={!railCompact} aria-controls="mercado-central-secoes"
            aria-label={railCompact ? "Expandir menu lateral" : "Recolher menu lateral"}
            title={railCompact ? "Expandir menu lateral" : "Recolher menu lateral"}>
            {railCompact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            <span>Recolher menu</span>
          </button>
          <nav id="mercado-central-secoes" aria-label="Seções da central">
            {tabs.map(([name, Icon], i) => (
              <button
                key={name}
                aria-label={name}
                title={name}
                aria-current={page === i - 1 ? "page" : undefined}
                onClick={() => go(i - 1)}
              >
                <Icon size={18} />
                <span>{name}</span>
                {page === i - 1 && <ChevronRight className="m-nav-arrow" size={15} />}
              </button>
            ))}
          </nav>
          <div className="m-actions">
            <IconButton
              label={hidden ? "Mostrar valores" : "Ocultar valores"}
              icon={hidden ? EyeOff : Eye}
              action={toggle}
            />
            <button className="m-btn m-back" aria-label="Financeiro" title="Financeiro" onClick={() => back()}>
              <ArrowLeft size={16} />
              <span>Financeiro</span>
            </button>
          </div>
        </div>
      </header>
      <main className="m-wrap m-main">
        {(page === -1 || page > 1) && !demo && conexao && <div className="m-state" role="status">
          <i className={"m-dot "+(conexao.connected?"mint":"gold")}/>
          {conexao.connected
            ? conexao.lastUpdate ? "Mercado Livre conectado · Última atualização: "+new Date(conexao.lastUpdate).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}) : "Mercado Livre conectado · Aguardando atualização de pedidos"
            : conexao.configured ? "Mercado Livre · Autorização pendente" : "Mercado Livre · Conexão ao vivo ainda não configurada"}
        </div>}
        <div className="m-row m-heading">
          <div>
            <h1>{tabs[page + 1][2]}</h1>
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
            {page === -1 && (
              <button className="m-btn primary" onClick={() => go(0)}>
                <Warehouse size={18} /> Meu galpão
              </button>
            )}
            {page === 0 && (
              <>
                {!!d.produtos.length && (
                  <button className="m-btn" onClick={() => mover(selected)}>
                    <ArrowLeftRight size={16} />
                    Movimentar
                  </button>
                )}
                <button className="m-btn" onClick={()=>show({tipo:"catalogoML"})}>
                  <Upload size={16} />
                  Importar catálogo ML
                </button>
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
        {page === -1 ? (
          <Overview d={d} date={date} cash={cash} focus={focus} go={go} action={show} />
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
            custoProduto={p=>show({tipo:"custoProduto",p})}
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
