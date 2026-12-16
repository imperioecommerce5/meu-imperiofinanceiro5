import { useEffect, useRef, useState, useMemo } from "react";
import {
  Download,
  Rotate3D,
  RotateCcw,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Box,
  Layers,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ArrowLeftRight,
  SlidersHorizontal,
  ShoppingBag,
  Pencil,
  MapPin,
  PackageOpen,
  TriangleAlert,
  Wallet,
  Boxes,
  Package,
  Warehouse,
} from "lucide-react";
import {
  type Produto,
  type Central,
  prateleira,
  setor,
  situacao,
  total,
  resumo,
} from "./core";
import {
  Metric,
  Empty,
  SearchBox,
  Figura,
  IconButton,
  num,
  dataBR,
  tag,
  findText,
  type Cash,
} from "./ui";
import { montar, epocaGalpao } from "./scene";
import { estoqueCSV } from "./importar";

export function Galpao3D({
  produtos,
  inicio,
  selected,
  selecionar,
  mudar,
  setores,
}: {
  produtos: Produto[];
  inicio: number;
  selected: Produto | undefined;
  selecionar: (n: number) => void;
  mudar: (n: number) => void;
  setores: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof montar> | null>(null),
    cb = useRef(selecionar),
    tooltip = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false),
    [max, setMax] = useState(false),
    [map, setMap] = useState(false);
  const flat = failed || map;
  const [epoca, setEpoca] = useState(() => epocaGalpao());
  useEffect(() => {
    const refresh = () => setEpoca(epocaGalpao());
    const timer = window.setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh);};
  }, []);
  useEffect(() => {
    if (flat) return;
    const el = canvas.current!;
    const fallback = () => setFailed(true);
    el.addEventListener("webglcontextlost", fallback);
    try {
      api.current = montar(
        el,
        produtos,
        inicio,
        (n) => cb.current(n),
        (pos, x, y) => {
          const tip = tooltip.current;
          if (!tip) return;
          tip.hidden = pos === -1;
          if (tip.hidden) return;
          const p = produtos.find((p) => p.pos === pos);
          tip.textContent =
            pos === -2
              ? "Movimentar estoque"
              : !p
                ? prateleira(pos) + " · Cadastrar produto"
                : `${prateleira(p.pos)} · ${p.nome} · ${total(p)} un.`;
          tip.style.left =
            Math.max(
              8,
              Math.min(el.clientWidth - tip.offsetWidth - 8, x + 14),
            ) + "px";
          tip.style.top = Math.max(8, y - 45) + "px";
        },
        epoca,
      );
    } catch {
      fallback();
    }
    return () => {
      el.removeEventListener("webglcontextlost", fallback);
      api.current?.dispose();
      api.current = null;
    };
  }, [produtos, inicio, flat, epoca]);
  useEffect(() => {
    api.current?.focus(selected?.pos ?? null);
  }, [selected?.pos, produtos, inicio, flat, epoca]);
  useEffect(() => {
    if (!max) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMax(false);
    };
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [max]);
  function pick(n: number) {
    setMax(false);
    selecionar(n);
  }
  cb.current = pick;
  return (
    <section
      className={"m-card m-map m-galpao-claro" + (max ? " m-max" : "")}
      aria-label="Mapa do galpão"
    >
      <div className="m-mapbar">
        <div className="m-row">
          <div className="m-sector">
            <Layers size={16} />
            <select
              aria-label="Setor"
              value={inicio / 9}
              onChange={(e) => mudar(+e.target.value)}
            >
              {Array.from({ length: setores }, (_, i) => (
                <option key={i} value={i}>
                  Setor {setor(i * 9)}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </div>
          {produtos.length > 0 && (
            <span className="m-occupancy">{produtos.length} de 9 posições</span>
          )}
        </div>
        <div className="m-row">
          {!failed && (
            <button
              className="m-pill"
              type="button"
              onClick={() => setMap(!map)}
            >
              <Box size={16} />
              {flat ? "Ver em 3D" : "Ver mapa"}
            </button>
          )}
          <IconButton
            icon={max ? Minimize2 : Maximize2}
            action={() => setMax(!max)}
            label={max ? "Reduzir galpão" : "Ampliar galpão"}
          />
        </div>
      </div>
      {flat ? (
        <div className="m-flat">
          {[0, 1, 2].map((n) => (
            <div key={n}>
              <b>Estante {"ABC"[n]}</b>
              {[2, 1, 0].map((i) => {
                const pos = inicio + 3 * n + i,
                  p = produtos.find((v) => v.pos === pos);
                return (
                  <button
                    key={i}
                    className={p && selected === p ? "chosen" : ""}
                    onClick={() => pick(pos)}
                  >
                    {p ? <Figura p={p} /> : <Plus size={20} />}
                    <small>
                      {prateleira(pos)} · {p ? total(p) + " un." : "Livre"}
                    </small>
                    <b>{p?.nome || "Adicionar"}</b>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <>
          <canvas
            aria-label="Galpão 3D. Arraste para girar. Use os botões de zoom ou a roda do mouse. Selecione as caixas ou use a lista de produtos."
            ref={canvas}
          />
          <div hidden ref={tooltip} className="m-tooltip" />
          <div className="m-controls">
            <IconButton
              icon={Plus}
              label="Aproximar"
              action={() => api.current?.zoom(0.25)}
            />
            <IconButton
              icon={Minus}
              label="Afastar"
              action={() => api.current?.zoom(-0.25)}
            />
            <IconButton
              icon={RotateCcw}
              label="Restaurar câmera"
              action={() => api.current?.reset()}
            />
          </div>
        </>
      )}
      <footer className="m-mapfooter">
        {flat ? (
          <span>Selecione uma posição</span>
        ) : (
          <span>
            <Rotate3D size={17} />
            Arraste para girar <i /> <span className="m-wheelhint">Roda do mouse para zoom</span> <i className="m-wheelhint" />{" "}
            {produtos.length ? "Toque nas caixas" : "Toque na estante"}
          </span>
        )}
        <div>
          <span>
            <i className="m-dot mint" />
            Em estoque
          </span>
          <span>
            <i className="m-dot orange" />
            Repor
          </span>
          <span>
            <i className="m-dot red" />
            Esgotado
          </span>
        </div>
      </footer>
    </section>
  );
}

export function Galpao({
  d,
  date,
  cash,
  reserve,
  openReserve,
  custoProduto,
  novo,
  mover,
  vender,
  id,
  setId,
  grupo,
  setGrupo,
}: {
  d: Central;
  date: string;
  cash: Cash;
  reserve: number;
  openReserve: () => void;
  custoProduto: (p:Produto) => void;
  novo: (p?: Produto, pos?: number) => void;
  mover: (p?: Produto) => void;
  vender: (p?: Produto) => void;
  id: string;
  setId: (v: string) => void;
  grupo: number;
  setGrupo: (n: number) => void;
}) {
  const [q, query] = useState(""),
    [f, filter] = useState("Todos"),
    [filters, show] = useState(false);
  const side = useRef<HTMLElement>(null);
  const details = useRef<HTMLElement>(null);
  const p = d.produtos.find((p) => p.id === id);
  const qtd = d.produtos.reduce((a, p) => a + total(p), 0),
    full = d.produtos.reduce((a, p) => a + p.full, 0),
    baixo = d.produtos.filter((p) => total(p) <= p.minimo);
  const faltamCustos = d.produtos.some(p=>total(p)>0 && p.custo===null);
  const valor = faltamCustos ? null : d.produtos.reduce((a, p) => a + total(p) * (p.custo ?? 0), 0);
  const setores = Math.max(
    1,
    ...d.produtos.map((p) => Math.floor(p.pos / 9) + 1),
  );
  const inicio = Math.min(grupo, setores - 1) * 9;
  const itens = useMemo(
    () => d.produtos.filter((p) => p.pos >= inicio && p.pos < inicio + 9),
    [d.produtos, inicio],
  );
  const lista = d.produtos
    .filter(
      (p) =>
        (f === "Todos" ||
          (f === "Sem custo"
            ? p.custo == null
            : f === "Reposição"
            ? total(p) <= p.minimo
            : f === "Full"
              ? p.full > 0
              : situacao(p) === f)) &&
        findText(
          [p.nome, p.sku, prateleira(p.pos), setor(p.pos)].join(" "),
        ).includes(findText(q.trim())),
    )
    .sort((a, b) => a.pos - b.pos);
  const movimentos = d.movimentos.filter((m) => m.produto === id);
  const r = resumo(d, date, id, 7);
  function focusSide() {
    if (window.innerWidth < 900)
      requestAnimationFrame(() =>
        side.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
  }
  function focarProduto(prod: Produto) {
    setGrupo(Math.floor(prod.pos / 9));
    setId(prod.id);
    requestAnimationFrame(() => {
      details.current?.focus({ preventScroll: true });
      details.current?.scrollIntoView({ block: "nearest" });
    });
  }
  function selecionar(n: number) {
    if (n === -2) {
      if (d.produtos.length) mover(p);
      else novo();
      return;
    }
    const prod = d.produtos.find((p) => p.pos === n);
    if (!prod) {
      novo(undefined, n);
      return;
    }
    focarProduto(prod);
  }
  return (
    <>
      <section className="m-metrics">
        <Metric
          icon={Boxes}
          title="Em estoque"
          value={num(qtd) + " un."}
          sub={num(qtd - full) + " local · " + num(full) + " Full"}
        />
        <Metric
          icon={Package}
          title="Valor em estoque"
          value={cash(valor)}
          sub="A preço de custo"
          tone="blue"
        />
        <Metric
          icon={TriangleAlert}
          title="Para repor"
          value={baixo.length + (baixo.length === 1 ? " produto" : " produtos")}
          tone="orange"
          sub={baixo.filter((p) => !total(p)).length + " sem estoque"}
          onClick={() => {
            setId("");
            query("");
            filter("Reposição");
            show(true);
            focusSide();
          }}
        />
        <Metric
          icon={Wallet}
          title="Reserva Mercado Livre"
          value={cash(reserve)}
          sub="Ver movimentações"
          tone="mint"
          onClick={openReserve}
        />
      </section>
      <div className="m-grid">
        <Galpao3D
          produtos={itens}
          inicio={inicio}
          selected={p}
          selecionar={selecionar}
          setores={setores}
          mudar={(n) => {
            setGrupo(n);
            setId("");
          }}
        />
        <aside ref={side} className="m-card m-side m-stock-list" aria-label="Cadastro de produtos">
          <div className="m-row">
            <h2>
              Produtos <span className="m-count">{lista.length}</span>
            </h2>
            <div className="m-actions">
              {d.produtos.length > 0 && (
                <IconButton
                  label="Exportar estoque CSV"
                  icon={Download}
                  action={() => {
                    const url = URL.createObjectURL(
                      new Blob([estoqueCSV(d.produtos)], {
                        type: "text/csv;charset=utf-8",
                      }),
                    );
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = "Estoque-" + date + ".csv";
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                />
              )}
              <button
                className={
                  "m-icon " + (f !== "Todos" || filters ? "gold" : "")
                }
                aria-label="Filtrar produtos"
                onClick={() => show(!filters)}
              >
                <SlidersHorizontal size={17} />
              </button>
            </div>
          </div>
          <SearchBox
            query={q}
            set={query}
            placeholder="Buscar produto, SKU ou posição"
          />
          {(filters || f !== "Todos") && (
            <div className="m-chips">
              {["Todos", "Reposição", "Esgotado", "Full", "Sem custo"].map((s) => (
                <button
                  type="button"
                  className={s === f ? "active" : ""}
                  key={s}
                  onClick={() => filter(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <div className="m-scroll">
            {lista.map((prod) => (
              <div className={"m-stock-row" + (p?.id === prod.id ? " selected" : "")} key={prod.id}>
                <button
                  type="button"
                  className="m-item"
                  aria-label={`Ver estoque e histórico de ${prod.nome} (${prod.sku})`}
                  aria-expanded={p?.id === prod.id}
                  onClick={() => focarProduto(prod)}
                >
                  <Figura p={prod} />
                  <span className="m-itemname">
                    <b>{prod.nome}</b>
                    <small>
                      {prod.sku} <em>·</em> {setores > 1 ? "S" + setor(prod.pos) + " / " : ""}
                      {prateleira(prod.pos)}
                    </small>
                  </span>
                  <span className="m-qty">
                    <i className={"m-dot " + tag(prod)} title={situacao(prod)} />
                    {num(total(prod))}<small>un.</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
                <div className="m-stock-actions">
                  <button
                    type="button"
                    className="m-btn"
                    aria-label={`Editar ${prod.nome} (${prod.sku})`}
                    onClick={() => novo(prod)}
                  >
                    <Pencil size={13} /> Editar
                  </button>
                  <button
                    type="button"
                    className="m-btn"
                    aria-label={`${prod.custo == null ? "Adicionar" : "Editar"} custo de ${prod.nome} (${prod.sku})`}
                    onClick={() => custoProduto(prod)}
                  >
                    {prod.custo == null ? "Adicionar custo" : `Custo: ${cash(prod.custo)}`}
                  </button>
                </div>
              </div>
            ))}
            {!lista.length && (
              <Empty
                title={
                  d.produtos.length
                    ? "Nenhum produto encontrado"
                    : "Galpão vazio"
                }
              >
                {d.produtos.length ? (
                  <button
                    className="m-btn"
                    onClick={() => {
                      query("");
                      filter("Todos");
                    }}
                  >
                    Limpar filtros
                  </button>
                ) : (
                  <>
                    <small>
                      Toque em uma prateleira livre ou cadastre seu primeiro
                      produto.
                    </small>
                    <button
                      className="m-btn primary"
                      onClick={() => novo()}
                    >
                      <Plus size={16} /> Cadastrar produto
                    </button>
                    <a
                      className="m-text"
                      href="?demo=1#mercado"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Explorar com exemplos <ArrowRight size={14} />
                    </a>
                  </>
                )}
              </Empty>
            )}
          </div>
        </aside>
        {p && (
          <section ref={details} tabIndex={-1} className="m-card m-side m-stock-details" aria-label={`Acompanhamento de ${p.nome}`}>
            <div className="m-row">
              <button className="m-text" onClick={() => { setId(""); side.current?.scrollIntoView({ block: "nearest" }); }}>
                <ArrowLeft size={16} />
                Produtos
              </button>
              <button className="m-text" onClick={() => novo(p)}>
                <Pencil size={15} />
                Editar
              </button>
            </div>
            <div className="m-scroll m-details" key={p.id}>
              <div className="m-item">
                <Figura p={p} />
                <div>
                  <h2>{p.nome}</h2>
                  <small>{p.sku}</small>
                </div>
              </div>
              <div className="m-row">
                <span className="m-text">
                  <MapPin size={14} />
                  Setor {setor(p.pos)} · {prateleira(p.pos)}
                </span>
                <span className={"m-badge " + tag(p)}>{situacao(p)}</span>
              </div>
              <div className="m-stock">
                <span>
                  <Warehouse size={16} />
                  Local <b>{num(p.local)}</b>
                </span>
                <span>
                  <PackageOpen size={16} />
                  Full <b>{num(p.full)}</b>
                </span>
              </div>
              <div className="m-pair">
                <button className="m-btn" onClick={() => mover(p)}>
                  <ArrowLeftRight size={16} />
                  Movimentar
                </button>
                <button
                  className="m-btn primary"
                  disabled={!total(p)}
                  onClick={() => vender(p)}
                >
                  <ShoppingBag size={16} />
                  Vender
                </button>
              </div>
              <p className="m-row">
                Custo / venda
                <b>
                  {cash(p.custo)} / {cash(p.preco)}
                </b>
              </p>
              <button className="m-btn" onClick={()=>custoProduto(p)}>{p.custo===null?"Informar custo":"Editar custo"}</button>
              <p className="m-row">
                Estoque mínimo<b>{p.minimo} un.</b>
              </p>
              <p className="m-row">
                Média dos últimos 7 dias<b>{num(r.qtd / 7, 1)} un./dia</b>
              </p>
              <h3>Histórico</h3>
              {!movimentos.length && <small>Sem movimentações.</small>}
              {movimentos.map((m) => (
                <div className="m-history" key={m.id}>
                  <div>
                    <b>{m.tipo}</b>
                    <small>
                      {dataBR(m.data)} · {m.por} {m.nota && "· " + m.nota}
                    </small>
                  </div>
                  <b className={m.local + m.full < 0 ? "orange" : "mint"}>
                    {m.local + m.full === 0 ? (
                      <span>
                        {Math.abs(m.local)} <ArrowRight size={13} />
                      </span>
                    ) : (
                      (m.local + m.full > 0 ? "+" : "") +
                      num(m.local + m.full)
                    )}
                  </b>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
