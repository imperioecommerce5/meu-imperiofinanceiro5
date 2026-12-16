import { useMemo, useState } from "react";
import {
  CircleDollarSign,
  ShoppingBag,
  Target,
  TrendingUp,
  ChevronDown,
  Clock,
  Boxes,
  BadgeCheck,
  Trash2,
  Pencil,
  PackagePlus,
  Plus,
  Bot,
  Package,
  ArrowRight,
} from "lucide-react";
import {
  canais,
  avaliar,
  type Central,
  type Produto,
  total,
} from "./core";
import {
  Metric,
  Figura,
  Empty,
  num,
  dataBR,
  pct,
  SearchBox,
  findText,
  type Cash,
} from "./ui";
import { Comparar, type Show } from "./Forms";
import { consolidarVendas, medirVendas } from "./vendasCentral";
import { situacaoPedido, situacoesPedido } from "./orderStatus";

export function RadarPage({
  d,
  cash,
  show,
  channel,
  change,
}: {
  d: Central;
  cash: Cash;
  show: Show;
  channel: number;
  change: (i: number) => void;
}) {
  const [opened, open] = useState(""),
    [f, filter] = useState("Todos");
  const ordem = ["Testar", "Acompanhar", "Descartar"];
  const items = d.estudos
    .map((e) => ({ e, ...avaliar(e, channel) }))
    .sort(
      (a, b) =>
        ordem.indexOf(a.decisao) - ordem.indexOf(b.decisao) ||
        (b.crescimento ?? -999) - (a.crescimento ?? -999),
    );
  const lista = items.filter((item) => f === "Todos" || item.decisao === f);
  return (
    <section className="m-stack">
      <div className="m-card m-row m-brief">
        <div>
          <h2>Pesquisa com o Avantpro</h2>
          <p>
            Importe dados ou preencha uma análise. A projeção usa visitas e
            conversão do seu anúncio.
          </p>
        </div>
        <button className="m-btn" onClick={() => show({ tipo: "imperinho" })}>
          <Bot size={18} />
          Pedir ao Imperinho
        </button>
      </div>
      <div className="m-row m-toolbar">
        <div className="m-chips">
          {["Todos", ...ordem].map((s) => (
            <button
              key={s}
              className={f === s ? "active" : ""}
              onClick={() => filter(s)}
            >
              {s} ·{" "}
              {
                items.filter((item) => s === "Todos" || item.decisao === s)
                  .length
              }
            </button>
          ))}
        </div>
        <div className="m-switch">
          {canais.map((c, i) => (
            <button
              key={c}
              className={i === channel ? "active" : ""}
              onClick={() => change(i)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="m-card">
        {lista.map(
          ({ e, decisao, crescimento, margem, teto, projecao }, idx) => {
            const ativo = opened === e.id;
            return (
              <article className="m-candidate" key={e.id}>
                <button
                  className="m-candidateLine"
                  onClick={() => open(ativo ? "" : e.id)}
                  aria-expanded={ativo}
                >
                  <span className="m-seq">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="m-mainname">
                    <b>{e.nome}</b>
                    <small>
                      {e.fonte} · {dataBR(e.data)}
                    </small>
                  </span>
                  <span>
                    <small>Variação 7d</small>
                    <b
                      className={
                        crescimento == null
                          ? ""
                          : crescimento > 0
                            ? "mint"
                            : "orange"
                      }
                    >
                      {crescimento && crescimento > 0 ? "+" : ""}
                      {pct(crescimento)}
                    </b>
                  </span>
                  <span>
                    <small>Projeção/dia</small>
                    <b>{num(projecao, 2)} un.</b>
                  </span>
                  <span>
                    <small>Compra máx.</small>
                    <b>{teto != null && teto < 0 ? "Inviável" : cash(teto)}</b>
                  </span>
                  <span>
                    <small>Margem</small>
                    <b>{pct(margem)}</b>
                  </span>
                  <span
                    className={
                      "m-badge " +
                      (decisao === "Testar"
                        ? "mint"
                        : decisao === "Descartar"
                          ? "red"
                          : "gold")
                    }
                  >
                    {decisao}
                  </span>
                  <ChevronDown
                    size={17}
                    style={{ transform: ativo ? "rotate(180deg)" : "" }}
                  />
                </button>
                {ativo && (
                  <div className="m-expanded">
                    <div>
                      <h3>Comparação de envios</h3>
                      <Comparar e={e} cash={cash} />
                    </div>
                    <div>
                      <p>
                        Vendas comparáveis em 7 dias <b>{num(e.atual)} un.</b> ·
                        Semana anterior <b>{num(e.anterior)} un.</b>
                      </p>
                      <p>
                        Visitas/dia × conversão{" "}
                        <b>
                          {num(e.visitas, 1)} × {pct(e.conversao)}
                        </b>
                      </p>
                      <p>
                        Custo <b>{cash(e.custo)}</b> · Venda{" "}
                        <b>{cash(e.preco)}</b> · Meta <b>{pct(e.meta)}</b>
                      </p>
                      {e.nota && <p>{e.nota}</p>}
                      <div className="m-actions">
                        <button
                          className="m-btn"
                          onClick={() => show({ tipo: "estudo", e })}
                        >
                          <Pencil size={15} />
                          Editar
                        </button>
                        <button
                          className="m-btn primary"
                          onClick={() => show({ tipo: "produto", estudo: e })}
                        >
                          <PackagePlus size={16} />
                          Cadastrar
                        </button>
                        <button
                          aria-label="Remover análise"
                          className="m-icon red"
                          onClick={() => show({ tipo: "descartar", e })}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          },
        )}
        {!lista.length && (
          <Empty
            title={
              items.length
                ? "Nenhum item neste filtro"
                : "Importe sua primeira pesquisa"
            }
          >
            <button className="m-btn" onClick={() => show({ tipo: "estudo" })}>
              <Plus size={16} />
              Nova análise
            </button>
          </Empty>
        )}
      </div>
      <details className="m-card m-guide">
        <summary>Como a central avalia a meta de 2 unidades por dia?</summary>
        <p>
          Testar exige projeção de 2 ou mais unidades por dia, ao menos 14
          unidades nos comparáveis em 7 dias, crescimento com base anterior
          positiva e custo dentro do limite, com contribuição positiva. A
          estimativa considera uma unidade por conversão.
        </p>
        <p>
          O limite de compra desconta do preço as taxas, despesas, logística e
          margem desejada. Custo acima do limite ou contribuição negativa indica
          descarte. Os demais casos ficam em acompanhamento. Acompanhe o estoque
          e a competição antes de comprar. Nenhuma estimativa garante vendas.
        </p>
      </details>
    </section>
  );
}

export function Orders({
  d,
  cash,
  show,
}: {
  d: Central;
  cash: Cash;
  show: Show;
}) {
  const [q, set] = useState(""),
    [f, filter] = useState("Todos"),
    [repasse, setRepasse] = useState("Todos");
  const {produtos,vendas}=useMemo(()=>consolidarVendas(d),[d]);
  const lista = vendas
    .map((v) => ({ ...v, entrega: situacaoPedido(v.situacaoOriginal ?? v.status, v.cancelado) }))
    .filter((v) => f === "Todos" || v.entrega === f)
    .filter((v) => repasse === "Todos" ||
      (repasse === "Não informado" ? !["Liberado", "A liberar"].includes(v.status) : repasse === v.status))
    .filter((v) =>
      findText(
        [
          v.ref,
          produtos.get(v.produto)?.nome,
          produtos.get(v.produto)?.sku,
          v.canal,
        ].join(" "),
      ).includes(findText(q)),
    )
    .sort((a, b) => b.data.localeCompare(a.data));
  const todos = vendas.filter((v) => !v.cancelado),
    pend = todos.filter((v) => v.status === "A liberar");
  return (
    <section className="m-stack">
      <div className="m-metrics">
        <Metric
          icon={ShoppingBag}
          title="Pedidos ativos"
          value={num(todos.length)}
        />
        <Metric
          icon={Clock}
          title="A liberar"
          value={cash(pend.reduce((a, v) => a + (v.liquido ?? 0), 0))}
          tone="orange"
        />
        <Metric
          icon={BadgeCheck}
          title="Liberado"
          value={cash(
            todos
              .filter((v) => v.status === "Liberado")
              .reduce((a, v) => a + (v.liquido ?? 0), 0),
          )}
          tone="mint"
        />
        <Metric
          icon={Boxes}
          title="Unidades vendidas"
          value={num(todos.reduce((a, v) => a + v.qtd, 0))}
          tone="blue"
        />
      </div>
      <div className="m-row m-toolbar">
        <SearchBox
          query={q}
          set={set}
          placeholder="Pedido, SKU, produto ou envio"
        />
        <div className="m-order-filters">
          <label>Situação do pedido
            <select aria-label="Situação do pedido" value={f} onChange={e => filter(e.target.value)}>
              <option value="Todos">Todos os pedidos</option>
              {situacoesPedido.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Repasse
            <select aria-label="Repasse" value={repasse} onChange={e => setRepasse(e.target.value)}>
              <option value="Todos">Todos os repasses</option>
              <option>A liberar</option><option>Liberado</option><option>Não informado</option>
            </select>
          </label>
          {(f !== "Todos" || repasse !== "Todos" || q) && (
            <button className="m-btn" onClick={() => { filter("Todos"); setRepasse("Todos"); set(""); }}>
              Limpar filtros
            </button>
          )}
        </div>
      </div>
      <small role="status">{num(lista.length)} {lista.length === 1 ? "linha encontrada" : "linhas encontradas"}</small>
      <div className="m-card m-order-list">
        {lista.length ? (
          <div className="m-table"><table className="m-card-table" role="table" aria-label="Pedidos">
            <thead role="rowgroup">
              <tr role="row">
                {[
                  "Pedido",
                  "Produto",
                  "Envio",
                  "Bruto",
                  "Após descontos",
                  "Contribuição",
                  "Situação",
                  "Repasse",
                  "Ações",
                ].map((s) => (
                  <th scope="col" key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {lista.map((v) => {
                const p = produtos.get(v.produto)!;
                const manual = v.manual;
                return (
                  <tr role="row" key={v.id}>
                    <td role="cell" className="m-order-ref">
                      <b>{v.ref}</b>
                      <small>{v.data.split("-").reverse().join("/")}</small>
                    </td>
                    <td role="cell" className="m-card-table-title">
                      <b>{p.nome}</b>
                      <small>
                        {num(v.qtd)} un. · {p.sku}
                      </small>
                    </td>
                    <td role="cell" data-label="Envio">{v.canal}</td>
                    <td role="cell" data-label="Bruto">{cash(v.bruto)}</td>
                    <td role="cell" data-label="Após descontos">{cash(v.liquido)}</td>
                    <td role="cell" data-label="Contribuição">{cash(v.contribuicao)}</td>
                    <td role="cell" data-label="Situação">
                      <span className={"m-badge " + (v.entrega === "Entregue" ? "mint" :
                        ["Cancelado","Não entregue"].includes(v.entrega) ? "red" :
                        v.entrega === "A caminho" ? "blue" : v.entrega === "Sem rastreio" ? "" : "gold")}
                        title={v.situacaoOriginal ?? undefined}>
                        {v.entrega}
                      </span>
                    </td>
                    <td role="cell" data-label="Repasse">
                      {["A liberar", "Liberado"].includes(v.status) ? v.status : "—"}
                    </td>
                    <td role="cell" className="m-order-actions" data-empty={!manual || v.cancelado || undefined}>
                      <div className="m-actions">
                        {manual && v.status === "A liberar" && (
                          <button
                            className="m-text mint"
                            onClick={() => show({ tipo: "liberar", v: manual })}
                          >
                            Liberar
                          </button>
                        )}
                        {manual && !v.cancelado && (
                          <button
                            className="m-text"
                            onClick={() => show({ tipo: "cancelar", v: manual })}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        ) : (
          <Empty title="Nenhum pedido para exibir" />
        )}
      </div>
      <small>
        Pedidos do Mercado Livre e lançamentos manuais. Quando o relatório não informa o repasse ou o custo, esses valores não são presumidos.
      </small>
    </section>
  );
}

export function Results({
  d,
  cash,
  date,
  product,
}: {
  d: Central;
  cash: Cash;
  date: string;
  product: (p: Produto) => void;
}) {
  const defaults = ["faturamento","contribuicao","media","meta"];
  const storageKey = "imperio.ml.resultados.indicadores.v1";
  const [period,set]=useState(7), [id,choose]=useState(""), [channel,setChannel]=useState(""),
    [payment,setPayment]=useState(""), [expanded,expand]=useState(false),
    [picked,pick]=useState<string[]>(()=>{try{const v=JSON.parse(localStorage.getItem(storageKey)??"null");
      return Array.isArray(v)?v.filter(k=>typeof k==="string"):defaults;}catch{return defaults;}});
  const dados=useMemo(()=>consolidarVendas(d),[d]);
  const vendas=useMemo(()=>dados.vendas.filter(v=>(!channel||v.canal===channel)&&(!payment||v.status===payment)),[dados,channel,payment]);
  const produtos=useMemo(()=>Array.from(dados.produtos.values()),[dados]);
  const r=useMemo(()=>medirVendas(vendas,date,period,id),[vendas,date,period,id]), max=Math.max(3,...r.volumes.map(v=>v.qtd));
  const listas=useMemo(()=>produtos.filter(p=>!id||p.id===id).map(p=>({p,...medirVendas(vendas,date,period,p.id)}))
    .filter(x=>x.qtd>0).sort((a,b)=>b.qtd-a.qtd||b.bruto-a.bruto||a.p.nome.localeCompare(b.p.nome,"pt-BR")),
    [produtos,vendas,date,period,id]);
  const metrics = [
    {id:"faturamento",title:"Faturamento",value:cash(r.bruto),icon:CircleDollarSign,tone:undefined},
    {id:"contribuicao",title:"Contribuição",value:cash(r.custosCompletos?r.resultado:null),icon:TrendingUp,tone:"mint"},
    {id:"media",title:"Vendas por dia",value:num(r.qtd/period,2)+" un.",icon:Package,tone:"blue"},
    {id:"meta",title:id?"Dias com 2+ un.":"Produtos com média ≥ 2",value:(id?r.meta:listas.filter(v=>v.qtd>=period*2).length)+" / "+(id?period:channel||payment?listas.length:produtos.length),icon:Target,tone:"orange"},
    {id:"unidades",title:"Unidades vendidas",value:num(r.qtd)+" un.",icon:Package,tone:"blue"},
    {id:"pedidos",title:"Pedidos válidos",value:num(r.pedidos),icon:ShoppingBag,tone:"blue"},
    {id:"ticket",title:"Ticket médio por pedido",value:cash(r.pedidos&&r.brutosCompletos?Math.round(r.bruto/r.pedidos):null),icon:CircleDollarSign,tone:undefined},
    {id:"margem",title:"Margem de contribuição",value:pct(r.bruto&&r.custosCompletos&&r.brutosCompletos?r.resultado/r.bruto*100:null),icon:TrendingUp,tone:"mint"},
    {id:"repasses",title:"Repasses liberados",value:cash(r.liberado),icon:CircleDollarSign,tone:"mint"},
    {id:"pendente",title:"A liberar",value:cash(r.pendente),icon:Clock,tone:"orange"},
  ] as const;
  function select(keys: string[]) {pick(keys);try{localStorage.setItem(storageKey,JSON.stringify(keys));}catch{}}
  const filter=(label:string,value:string,setValue:(v:string)=>void,options: [string,string][]) => <label className="result-filter">
    <span>{label}</span><select aria-label={label} value={value} onChange={e=>setValue(e.target.value)}>
      {options.map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>;
  // Retain daily detail on desktop; summarize into at most seven date bands on narrow screens.
  const bandDays = Math.max(1, Math.ceil(period / 7));
  const bands = r.volumes.filter((_, i) => i % bandDays === 0).map((first, i) => {
    const band = r.volumes.slice(i * bandDays, (i + 1) * bandDays);
    const qtd = band.reduce((sum, day) => sum + day.qtd, 0);
    return { key: first.data, qtd, label: dataBR(first.data),
      range: band.length > 1 ? `${dataBR(first.data)} a ${dataBR(band[band.length - 1].data)}` : dataBR(first.data) };
  });
  const bandMax = Math.max(3, ...bands.map(band => band.qtd));
  const active=[produtos.find(p=>p.id===id)?.nome,channel,payment].filter(Boolean);
  return (
    <section className="m-stack">
      <div className="m-card result-controls">
        <div className="m-row result-head"><div><h2>Resumo dos resultados</h2>
          <small>Os filtros valem para os indicadores, o gráfico e a lista.</small></div>
          <button className="m-btn" aria-expanded={expanded} aria-controls="result-metric-picker" onClick={()=>expand(!expanded)}>Escolher indicadores</button>
        </div>
        <div className="result-filters">
          {filter("Período",String(period),n=>set(Number(n)),[7,14,30,60,90].map(n=>[String(n),`Últimos ${n} dias`]))}
          {filter("Produto",id,choose,[["","Todos os produtos"],...produtos.map(p=>[p.id,p.nome] as [string,string])])}
          {filter("Envio",channel,setChannel,[["","Todas as modalidades"],...canais.map(x=>[x,x] as [string,string])])}
          {filter("Repasse",payment,setPayment,[["","Todos os repasses"],["Liberado","Liberado"],["A liberar","A liberar"]])}
        </div>
        <div className="m-row result-head"><small>{period} dias · {active.join(" · ")||"Sem filtros adicionais"}</small>
          <button className="m-btn" disabled={period===7&&!active.length} onClick={()=>{set(7);choose("");setChannel("");setPayment("");}}>Limpar filtros</button></div>
        {expanded&&<fieldset className="result-picker" id="result-metric-picker"><legend>Indicadores visíveis</legend>
          <div className="result-checks">{metrics.map(m=><label key={m.id}><input type="checkbox" checked={picked.includes(m.id)}
            onChange={e=>select(e.target.checked?[...picked,m.id]:picked.filter(k=>k!==m.id))}/>{m.title}</label>)}</div>
          <div className="m-actions"><button className="m-btn" onClick={()=>select(defaults)}>Restaurar padrão</button>
            <button className="m-btn primary" onClick={()=>expand(false)}>Concluir</button></div>
        </fieldset>}
      </div>
      {picked.length?<div className="m-metrics result-indicators">{metrics.filter(m=>picked.includes(m.id)).map(m=>
        <Metric key={m.id} title={m.title} value={m.value} tone={m.tone} icon={m.icon}/>)}</div>:
        <p className="result-empty">Nenhum indicador selecionado. Use Escolher indicadores para exibir os cards.</p>}
      <div className="m-card m-graph">
        <div className="m-row">
          <h2>Unidades vendidas</h2>
          <b className="gold">{r.qtd} un.</b>
        </div>
        <div className="m-bars result-bars result-bars-daily" aria-label="Unidades por dia" style={{gridTemplateColumns:`repeat(${period},minmax(${period>30?10:18}px,1fr))`}}>
          {r.volumes.map((v, i) => (
            <div key={i} title={dataBR(v.data) + " · " + v.qtd + " un."}>
              <b>{v.qtd}</b>
              <i style={{ height: Math.max(1, (110 * v.qtd) / max) }} />
              <small>
                {period === 7 || i % Math.max(2,Math.ceil(period/7)) === 0
                  ? dataBR(v.data)
                  : " "}
              </small>
            </div>
          ))}
        </div>
        <div className="result-mobile-graph">
          <div className="m-bars result-bars-portrait" role="list" aria-label={bandDays === 1 ? "Unidades por dia" : "Unidades por intervalo"}>
            {bands.map(({ key, qtd, label, range }) => (
              <div key={key} role="listitem" aria-label={`${range}: ${num(qtd)} un.`} title={`${range}: ${num(qtd)} un.`}>
                <b>{num(qtd)}</b><i style={{height: Math.max(1, (110 * qtd) / bandMax)}}/><small>{label}</small>
              </div>
            ))}
          </div>
          {bandDays > 1 && <small>Colunas de até {bandDays} dias · data inicial abaixo de cada coluna</small>}
        </div>
      </div>
      <section className="m-card result-products" aria-labelledby="result-products-title">
        <div className="m-row result-head result-products-head">
          <div><h2 id="result-products-title">Produtos vendidos <span className="m-count">{listas.length}</span></h2>
            <small>Somente produtos com vendas válidas nos filtros selecionados.</small></div>
        </div>
        {listas.length ? (
          <div className="m-table" tabIndex={0} role="region" aria-label="Resultados por produto">
          <table role="table" aria-labelledby="result-products-title">
            <thead role="rowgroup">
              <tr role="row">
                {[
                  "Produto",
                  "Unidades",
                  "Faturamento",
                  "Média/dia",
                  "Dias com 2+",
                  "Cobertura do estoque",
                  "Margem",
                  "Contribuição",
                ].map((s) => (
                  <th key={s} role="columnheader" scope="col">{s}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {listas.map(({ p, qtd, meta, bruto, resultado, custosCompletos, brutosCompletos }) => (
                <tr role="row" key={p.id}>
                  <td role="cell">
                    {p.estoque ? <button className="m-text" onClick={() => p.estoque && product(p.estoque)}>
                      <Figura p={p.estoque} />
                      <span><b>{p.nome}</b><small>{p.sku}</small></span>
                      <ArrowRight size={14} />
                    </button> : <span className="result-product-name"><b>{p.nome}</b>{p.sku && <small>{p.sku}</small>}</span>}
                  </td>
                  <td role="cell" data-label="Unidades">{qtd}</td>
                  <td role="cell" data-label="Faturamento">{cash(brutosCompletos ? bruto : null)}</td>
                  <td role="cell" data-label="Média/dia" className={qtd >= period * 2 ? "mint" : ""}>
                    {num(qtd / period, 2)}
                  </td>
                  <td role="cell" data-label="Dias com 2+">
                    {meta} / {period}
                  </td>
                  <td role="cell" data-label="Cobertura do estoque">
                    {!channel && !payment && qtd && p.estoque ? num((total(p.estoque) * period) / qtd, 1) + " dias" : "—"}
                  </td>
                  <td role="cell" data-label="Margem">{pct(bruto && custosCompletos && brutosCompletos ? (resultado / bruto) * 100 : null)}</td>
                  <td role="cell" data-label="Contribuição">{cash(custosCompletos ? resultado : null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        ) : (
          <Empty title="Nenhum produto com vendas neste filtro">
            <small>Amplie o período ou ajuste os outros filtros para ver mais produtos.</small>
            {period < 90 && <button className="m-btn" onClick={()=>set(90)}>Ver últimos 90 dias</button>}
          </Empty>
        )}
      </section>
      <small>
        Período até hoje, com os dias sem venda. Faturamento é o valor bruto das vendas no recorte. Se faltar o valor bruto de alguma venda do produto, aparece “—”. Contribuição é o faturamento
        menos custo das unidades e descontos registrados. Pedidos cancelados
        ficam fora dos cálculos. Nas vendas vinculadas do Mercado Livre, contribuição é o líquido do relatório menos o custo unitário cadastrado × quantidade; margem é a contribuição dividida pelo bruto. Sem custo ou líquido informado, aparece “—”.
      </small>
    </section>
  );
}
