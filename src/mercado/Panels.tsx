import { useState } from "react";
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
  contribuicao,
  resumo,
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
    [f, filter] = useState("Todos");
  const produtos = new Map(d.produtos.map((p) => [p.id, p]));
  const lista = d.pedidos
    .filter((v) => f === "Todos" || v.status === f)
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
  const todos = d.pedidos.filter((v) => v.status !== "Cancelado"),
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
          value={cash(pend.reduce((a, v) => a + v.bruto - v.descontos, 0))}
          tone="orange"
        />
        <Metric
          icon={BadgeCheck}
          title="Liberado"
          value={cash(
            todos
              .filter((v) => v.status === "Liberado")
              .reduce((a, v) => a + v.bruto - v.descontos, 0),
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
        <div className="m-chips">
          {["Todos", "A liberar", "Liberado", "Cancelado"].map((s) => (
            <button
              key={s}
              className={s === f ? "active" : ""}
              onClick={() => filter(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="m-card m-table">
        {lista.length ? (
          <table>
            <thead>
              <tr>
                {[
                  "Pedido",
                  "Produto",
                  "Envio",
                  "Bruto",
                  "Após descontos",
                  "Contribuição",
                  "Status",
                  "Ações",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.map((v) => {
                const p = produtos.get(v.produto)!;
                return (
                  <tr key={v.id}>
                    <td>
                      <b>{v.ref}</b>
                      <small>{v.data.split("-").reverse().join("/")}</small>
                    </td>
                    <td>
                      <b>{p.nome}</b>
                      <small>
                        {num(v.qtd)} un. · {p.sku}
                      </small>
                    </td>
                    <td>{v.canal}</td>
                    <td>{cash(v.bruto)}</td>
                    <td>{cash(v.bruto - v.descontos)}</td>
                    <td>{cash(contribuicao(v))}</td>
                    <td>
                      <span
                        className={
                          "m-badge " +
                          (v.status === "Liberado"
                            ? "mint"
                            : v.status === "A liberar"
                              ? "gold"
                              : "red")
                        }
                      >
                        {v.status}
                      </span>
                    </td>
                    <td>
                      <div className="m-actions">
                        {v.status === "A liberar" && (
                          <button
                            className="m-text mint"
                            onClick={() => show({ tipo: "liberar", v })}
                          >
                            Liberar
                          </button>
                        )}
                        {v.status !== "Cancelado" && (
                          <button
                            className="m-text"
                            onClick={() => show({ tipo: "cancelar", v })}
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
          </table>
        ) : (
          <Empty title="Nenhum pedido para exibir" />
        )}
      </div>
      <small>
        Registros manuais da central. Marcar como liberado atualiza o controle
        de recebimentos. O saldo familiar e a reserva ficam separados.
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
  const [period, set] = useState(7),
    [id, choose] = useState("");
  const r = resumo(d, date, id, period),
    max = Math.max(3, ...r.volumes.map((v) => v.qtd));
  const listas = d.produtos
    .filter((p) => !id || p.id === id)
    .map((p) => ({ p, ...resumo(d, date, p.id, period) }))
    .sort((a, b) => b.resultado - a.resultado);
  return (
    <section className="m-stack">
      <div className="m-row m-toolbar">
        <select
          aria-label="Filtrar produto"
          value={id}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Todos os produtos</option>
          {d.produtos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
        <div className="m-switch">
          {[7, 14, 30].map((n) => (
            <button
              key={n}
              className={period === n ? "active" : ""}
              onClick={() => set(n)}
            >
              {n} dias
            </button>
          ))}
        </div>
      </div>
      <div className="m-metrics">
        <Metric
          icon={CircleDollarSign}
          title="Faturamento"
          value={cash(r.bruto)}
        />
        <Metric
          icon={TrendingUp}
          title="Contribuição"
          value={cash(r.resultado)}
          tone="mint"
        />
        <Metric
          icon={Package}
          title="Vendas por dia"
          value={num(r.qtd / period, 2) + " un."}
          tone="blue"
        />
        <Metric
          icon={Target}
          title={id ? "Dias com 2+ un." : "Produtos com média ≥ 2"}
          value={
            (id ? r.meta : listas.filter((v) => v.qtd >= period * 2).length) +
            " / " +
            (id ? period : listas.length)
          }
          tone="orange"
        />
      </div>
      <div className="m-card m-graph">
        <div className="m-row">
          <h2>Unidades vendidas</h2>
          <b className="gold">{r.qtd} un.</b>
        </div>
        <div className="m-bars">
          {r.volumes.map((v, i) => (
            <div key={i} title={dataBR(v.data) + " · " + v.qtd + " un."}>
              <b>{v.qtd}</b>
              <i style={{ height: Math.max(1, (110 * v.qtd) / max) }} />
              <small>
                {period === 7 || i % (period === 30 ? 5 : 2) === 0
                  ? dataBR(v.data)
                  : " "}
              </small>
            </div>
          ))}
        </div>
      </div>
      <div className="m-card m-table">
        {listas.length ? (
          <table>
            <thead>
              <tr>
                {[
                  "Produto",
                  "Unidades",
                  "Média/dia",
                  "Dias com 2+",
                  "Cobertura do estoque",
                  "Margem",
                  "Contribuição",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listas.map(({ p, qtd, meta, bruto, resultado }) => (
                <tr key={p.id}>
                  <td>
                    <button className="m-text" onClick={() => product(p)}>
                      <Figura p={p} />
                      {p.nome}
                      <ArrowRight size={14} />
                    </button>
                  </td>
                  <td>{qtd}</td>
                  <td className={qtd >= period * 2 ? "mint" : ""}>
                    {num(qtd / period, 2)}
                  </td>
                  <td>
                    {meta} / {period}
                  </td>
                  <td>
                    {qtd ? num((total(p) * period) / qtd, 1) + " dias" : "—"}
                  </td>
                  <td>{pct(bruto ? (resultado / bruto) * 100 : null)}</td>
                  <td>{cash(resultado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="Adicione produtos para acompanhar os resultados" />
        )}
      </div>
      <small>
        Período até hoje, com os dias sem venda. Contribuição é o faturamento
        menos custo das unidades e descontos registrados. Pedidos cancelados
        ficam fora dos cálculos.
      </small>
    </section>
  );
}
