import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  CircleDollarSign,
  ShoppingBag,
  Boxes,
  ChevronRight,
  PackagePlus,
  CircleAlert,
  Upload,
} from "lucide-react";
import { total, prateleira, setor, type Central, type Produto } from "./core";
import { consolidarVendas, medirVendas } from "./vendasCentral";
import { dataBR, Figura, Metric, num, type Cash } from "./ui";
import { Galpao3D } from "./Galpao";
import type { Modal } from "./Forms";
import "./overview.css";

export function Overview({
  d,
  cash,
  focus,
  go,
  action,
  date,
}: {
  d: Central;
  cash: Cash;
  focus: (p: Produto) => void;
  go: (i: number) => void;
  action: (m: Modal) => void;
  date: string;
}) {
  const [period, set] = useState(7);
  const { vendas } = useMemo(() => consolidarVendas(d), [d]);
  const r = useMemo(
    () => medirVendas(vendas, date, period),
    [vendas, date, period],
  );
  const low = d.produtos
    .filter((p) => total(p) <= p.minimo)
    .sort((a, b) => total(a) - total(b));
  const first = useMemo(
    () => d.produtos.filter((p) => p.pos < 9),
    [d.produtos],
  );
  const stock = d.produtos.reduce((t, p) => t + total(p), 0);
  const missing = d.produtos.filter((p) => p.custo == null);
  const peak = Math.max(1, ...r.volumes.map((v) => v.qtd));
  return (
    <div className="m-stack m-overview">
      {!d.produtos.length && (
        <div className="m-card invite">
          <div>
            <h2>Comece pelo seu catálogo</h2>
            <p>
              Importe seu catálogo do Mercado Livre ou registre seu primeiro
              produto.
            </p>
          </div>
          <div className="m-actions">
            <button
              className="m-btn"
              onClick={() => action({ tipo: "produto" })}
            >
              <PackagePlus size={18} />
              Cadastrar
            </button>
            <button
              className="m-btn primary"
              onClick={() => action({ tipo: "catalogoML" })}
            >
              <Upload size={17} />
              Importar catálogo
            </button>
          </div>
        </div>
      )}
      <section className="m-metrics">
        <Metric
          title="Faturamento"
          value={cash(r.brutosCompletos ? r.bruto : null)}
          sub={"Últimos " + period + " dias"}
          icon={CircleDollarSign}
          tone="mint"
          onClick={() => go(3)}
        />
        <Metric
          title="Itens em pedidos"
          value={num(r.pedidos)}
          sub={num(r.qtd) + " unidades vendidas"}
          icon={ShoppingBag}
          tone="blue"
          onClick={() => go(2)}
        />
        <Metric
          title="No galpão"
          value={num(stock) + " un."}
          sub={d.produtos.length + " produtos"}
          icon={Boxes}
          onClick={() => go(0)}
        />
        <Metric
          title="Contribuição"
          value={cash(r.custosCompletos ? r.resultado : null)}
          sub={
            r.custosCompletos
              ? "Após custo e descontos"
              : "Faltam custos ou repasses"
          }
          icon={TrendingUp}
          tone="mint"
          onClick={() => go(3)}
        />
      </section>
      <div className="m-overview-grid">
        <section className="m-card panorama">
          <div className="m-row card-top">
            <div>
              <h2>Galpão virtual</h2>
              <small>Selecione uma posição para abrir o produto.</small>
            </div>
            <button className="m-btn" onClick={() => go(0)}>
              Abrir galpão
              <ArrowUpRight size={16} />
            </button>
          </div>
          <Galpao3D
            produtos={first}
            inicio={0}
            selected={undefined}
            selecionar={(i) => {
              const p = first.find((a) => a.pos === i);
              if (p) focus(p);
              else if (i >= 0) action({ tipo: "produto", pos: i });
              else go(0);
            }}
            setores={1}
            mudar={() => go(0)}
          />
        </section>
        <div className="home-side">
          <section className="m-card sales-card">
            <div className="m-row">
              <h2>Vendas por dia</h2>
              <div className="switcher">
                {[7, 14, 30].map((i) => (
                  <button
                    key={i}
                    className={i === period ? "on" : ""}
                    aria-pressed={i === period}
                    onClick={() => set(i)}
                  >
                    {i}d
                  </button>
                ))}
              </div>
            </div>
            <p>
              <b>{num(r.qtd)}</b> unidades
            </p>
            <div
              className="sales-bars"
              role="img"
              aria-label={
                "Unidades vendidas por dia: " +
                r.volumes.map((v) => dataBR(v.data) + ": " + v.qtd).join("; ")
              }
            >
              {r.volumes.map((v, i) => (
                <div
                  key={v.data}
                  title={dataBR(v.data) + " · " + v.qtd + " un."}
                >
                  <div>
                    <i style={{ height: (v.qtd / peak) * 100 + "%" }}>
                      {period <= 14 && v.qtd > 0 && <span>{v.qtd}</span>}
                    </i>
                  </div>
                  <small>
                    {period === 7 ||
                    i === 0 ||
                    i === period - 1 ||
                    i === Math.floor(period / 2)
                      ? dataBR(v.data)
                      : " "}
                  </small>
                </div>
              ))}
            </div>
          </section>
          <section className="m-card priorities">
            <div className="m-row">
              <h2>Estoque em atenção</h2>
              <span className="counter">{low.length}</span>
            </div>
            {low.length ? (
              low.slice(0, 3).map((p) => (
                <button
                  className="m-row low-row"
                  onClick={() => focus(p)}
                  key={p.id}
                >
                  <Figura p={p} />
                  <div>
                    <b>{p.nome}</b>
                    <small>
                      Setor {setor(p.pos)} · {prateleira(p.pos)}
                    </small>
                  </div>
                  <span className={total(p) ? "orange" : "red"}>
                    {total(p) + " un."}
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))
            ) : (
              <p className="all-good">
                <CheckCircle2 size={18} />
                {d.produtos.length
                  ? "Estoque acima dos mínimos."
                  : "Os alertas aparecerão aqui."}
              </p>
            )}
            <button className="m-text" onClick={() => go(0)}>
              Ver todo o estoque <ArrowRight size={15} />
            </button>
          </section>
        </div>
      </div>
      {missing.length > 0 && (
        <button
          className="info-note"
          onClick={() => action({ tipo: "custoProduto", p: missing[0] })}
        >
          <CircleAlert size={18} />
          {missing.length} produto(s) sem custo. Informar o próximo{" "}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}
