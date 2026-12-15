import { useState, type FormEvent } from "react";
import { Trash2, Download, FileUp, ClipboardCopy } from "lucide-react";
import {
  type Operacao,
  type Central,
  type Produto,
  type Estudo,
  type Fluxo,
  type Canal,
  type Pedido,
  canais,
  total,
  setor,
  prateleira,
  vaga,
  avaliar,
  novoEstudo,
} from "./core";
import { Dialog, NumberBox, simbolos, read, type Cash, num, pct } from "./ui";
import { colunas, importar, pedidoImperinho } from "./importar";
import { lerCatalogoML, type CatalogoML } from "./catalogoML";

export type Modal =
  | { tipo: "produto"; p?: Produto; pos?: number; estudo?: Estudo }
  | { tipo: "custoProduto"; p: Produto }
  | { tipo: "catalogoML" }
  | { tipo: "estoque" | "pedido"; p?: Produto }
  | { tipo: "estudo"; e?: Estudo }
  | { tipo: "importar" | "imperinho" }
  | { tipo: "liberar" | "cancelar"; v: Pedido }
  | { tipo: "descartar"; e: Estudo }
  | { tipo: "excluir"; p: Produto };
export type Show = (m: Modal) => void;
type Props = {
  d: Central;
  date: string;
  m: Modal;
  show: Show;
  busy: boolean;
  close: () => void;
  save: (op: Operacao) => Promise<void>;
  cash: Cash;
  channel: number;
};
export function Forms({
  m,
  d,
  date,
  show,
  busy,
  close,
  save,
  cash,
  channel,
}: Props) {
  const [error, err] = useState("");
  const [pick, select] = useState(
    ("p" in m ? m.p?.id : undefined) ?? d.produtos[0]?.id,
  );
  const [acao, act] =
    useState<Exclude<Fluxo, "Venda" | "Cancelamento">>("Entrada");
  const [canal, modo] = useState<Canal>("Agência");
  const [qt, qtd] = useState(1),
    [pv, price] = useState<number | null>(null),
    [desconto, tax] = useState(0);
  const [e, update] = useState<Estudo>(() =>
    m.tipo === "estudo" && m.e ? m.e : novoEstudo(date),
  );
  const [items, setItems] = useState<Estudo[]>([]),
    [reading, wait] = useState(false),
    [copied, copy] = useState(false);
  const [before] = useState(d.revision);
  const [catalogo,setCatalogo]=useState<CatalogoML|null>(null);
  async function run(op: Operacao) {
    if (before !== d.revision) {
      err(
        "Os dados mudaram em outra janela. Feche e confira os novos valores.",
      );
      return;
    }
    try {
      err("");
      await save(op);
    } catch (ex) {
      err((ex as Error).message);
    }
  }
  const props = { busy: busy || reading, close, error };
  if (m.tipo === "catalogoML") {
    return <Dialog {...props} wide title="Importar catálogo ML" label="Confirmar cadastro"
      submit={catalogo?()=>run({tipo:"catalogoML",catalogo}):undefined}>
      <p>Vincule produtos pelo ID do anúncio e da variação. A atualização mantém os custos já cadastrados e não altera o saldo de estoque.</p>
      <label className="m-upload"><FileUp size={23} />{reading?"Lendo arquivo…":"Escolher arquivo JSON do catálogo"}
        <input type="file" accept=".json,application/json" disabled={reading} onChange={async e=>{
          const file=e.target.files?.[0];e.target.value="";if(!file)return;
          setCatalogo(null);err("");wait(true);
          try{
            if(file.size>2*1024*1024)throw Error("O arquivo precisa ter até 2 MB.");
            setCatalogo(lerCatalogoML(JSON.parse(await file.text())));
          }catch(ex){err((ex as Error).message);}finally{wait(false);}
        }} />
      </label>
      {catalogo&&<><p><b>{catalogo.produtos.length} produtos e variações</b> prontos para cadastrar ou atualizar.</p>
        <div className="m-table"><table className="m-card-table" role="table" aria-label="Prévia do catálogo">
          <thead role="rowgroup"><tr role="row"><th scope="col">SKU</th><th scope="col">Produto</th><th scope="col">Anúncio</th></tr></thead>
          <tbody role="rowgroup">{catalogo.produtos.map(p=><tr role="row" key={p.sku}>
            <td role="cell" data-label="SKU">{p.sku}</td>
            <td role="cell" className="m-card-table-title">{p.nome}</td>
            <td role="cell" data-label="Anúncio">{p.anuncio}</td>
          </tr>)}</tbody>
        </table></div></>}
    </Dialog>;
  }
  if (m.tipo === "custoProduto") {
    const p=m.p;
    return <Dialog {...props} title="Custo do produto" label="Salvar custo" submit={ev=>{
      const {str,cents}=read(ev);
      run({tipo:"custoProduto",id:p.id,custo:str("custo")?cents("custo"):null});
    }}>
      <p><b>{p.nome}</b> · {p.sku}</p>
      <NumberBox title="Custo unitário (R$)" name="custo" kind="cash" value={p.custo} optional />
      <small>Deixe em branco se ainda não souber. Para vendas do Mercado Livre vinculadas a este SKU, o cálculo usa o líquido do pedido menos o custo por unidade × quantidade. Se o custo variou no passado, o resultado histórico usa o custo cadastrado hoje.</small>
    </Dialog>;
  }
  if (m.tipo === "produto") {
    const { p, estudo } = m;
    const pos = m.pos ?? p?.pos ?? vaga(d);
    const count = Math.max(
      Math.floor(pos / 9) + 1,
      ...d.produtos.map((v) => Math.floor(v.pos / 9) + 1),
    );
    function submit(ev: FormEvent<HTMLFormElement>) {
      const { str, n, cents } = read(ev);
      run({
        tipo: "produto",
        item: {
          id: p?.id || crypto.randomUUID(),
          nome: str("nome"),
          sku: str("sku"),
          icone: str("icone"),
          custo: str("custo") ? cents("custo") : null,
          ...(p?.mercadoLivre?{mercadoLivre:p.mercadoLivre}:{}),
          preco: cents("preco"),
          minimo: n("minimo"),
          local: n("local"),
          full: n("full"),
          pos: n("pos"),
        },
      });
    }
    return (
      <Dialog
        {...props}
        title={p ? "Editar produto" : "Novo produto"}
        submit={submit}
        label={p ? "Salvar alterações" : "Cadastrar produto"}
      >
        <label>
          Nome do produto
          <input
            name="nome"
            required
            maxLength={100}
            defaultValue={p?.nome || estudo?.nome}
            placeholder="Ex. Mini caminhão articulado"
          />
        </label>
        <div className="m-pair">
          <label>
            SKU
            <input
              name="sku"
              required
              maxLength={40}
              placeholder="Ex. CAM-01"
              defaultValue={p?.sku}
            />
          </label>
          <label>
            Ícone
            <select name="icone" defaultValue={p?.icone || "caixa"}>
              {Object.entries(simbolos).map(([key, v]) => (
                <option value={key} key={key}>
                  {v[2]}
                </option>
              ))}
            </select>
          </label>
          <NumberBox
            title="Custo unitário (R$)"
            name="custo"
            kind="cash"
            value={p?.custo ?? estudo?.custo ?? null}
            optional
          />
          <NumberBox
            title="Venda unitária (R$)"
            name="preco"
            kind="cash"
            value={p?.preco ?? estudo?.preco ?? null}
            min={0.01}
          />
          <label>
            Setor e posição
            <select name="pos" defaultValue={pos}>
              {Array.from({ length: 9 * (count + 1) }, (_, idx) => idx)
                .filter(
                  (n) => n === pos || !d.produtos.some((x) => x.pos === n),
                )
                .map((n) => (
                  <option key={n} value={n}>
                    S{setor(n)} · {prateleira(n)}
                  </option>
                ))}
            </select>
          </label>
          <NumberBox
            title="Estoque mínimo"
            name="minimo"
            value={p?.minimo ?? 2}
          />
          {!p && (
            <>
              <NumberBox
                title="Local (Agência e Flex)"
                name="local"
                value={0}
              />
              <NumberBox title="Estoque no Full" name="full" value={0} />
            </>
          )}
        </div>
        {p && !total(p) && !d.movimentos.some((v) => v.produto === p.id) && (
          <button
            className="m-text red"
            type="button"
            onClick={() => show({ tipo: "excluir", p })}
          >
            <Trash2 size={15} />
            Excluir cadastro
          </button>
        )}
        <small>
          {p
            ? "Para alterar quantidades, use Movimentar. O custo registrado em vendas manuais anteriores será mantido."
            : "O cadastro é interno. Estoque e vendas ficam separados do saldo familiar."}
        </small>
      </Dialog>
    );
  }
  if (m.tipo === "pedido" || m.tipo === "estoque") {
    const p = d.produtos.find((p) => p.id === pick) ?? d.produtos[0];
    const venda = m.tipo === "pedido",
      preco = pv ?? p.preco;
    function submit(ev: FormEvent<HTMLFormElement>) {
      const { str, n, cents } = read(ev);
      if (venda)
        run({
          tipo: "pedido",
          pedido: {
            id: crypto.randomUUID(),
            produto: p.id,
            canal,
            qtd: n("qt"),
            ref: str("ref"),
            bruto: cents("preco") * n("qt"),
            descontos: cents("desc"),
            data: str("data"),
            custo: 0,
            status: "A liberar",
          },
        });
      else
        run({
          tipo: "estoque",
          acao,
          qtd: n("qt"),
          id: p.id,
          full: str("local") === "Full",
          nota: str("nota"),
        });
    }
    return (
      <Dialog
        {...props}
        title={venda ? "Registrar venda" : "Movimentar estoque"}
        submit={submit}
        label={venda ? "Registrar venda" : "Confirmar movimento"}
      >
        <label>
          Produto
          <select
            value={p.id}
            onChange={(ev) => {
              select(ev.target.value);
              price(null);
            }}
          >
            {d.produtos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome} · {p.sku}
              </option>
            ))}
          </select>
        </label>
        <div className="m-stock">
          <span>
            Local <b>{p.local}</b>
          </span>
          <span>
            Full <b>{p.full}</b>
          </span>
        </div>
        {venda ? (
          <>
            <div className="m-pair">
              <label>
                Nº do pedido
                <input
                  required
                  name="ref"
                  maxLength={48}
                  placeholder="Ex. 200001…"
                />
              </label>
              <label>
                Data da venda
                <input
                  required
                  name="data"
                  type="date"
                  max={date}
                  defaultValue={date}
                />
              </label>
            </div>
            <div className="m-pair">
              <label>
                Envio
                <select
                  value={canal}
                  onChange={(ev) => modo(ev.target.value as Canal)}
                >
                  {canais.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <NumberBox
                name="qt"
                min={1}
                title="Unidades"
                value={1}
                change={(n) => qtd(n ?? 0)}
              />
              <NumberBox
                name="preco"
                min={0.01}
                title="Preço unitário (R$)"
                kind="cash"
                key={p.id}
                value={p.preco}
                change={price}
              />
              <NumberBox
                name="desc"
                title="Descontos totais (R$)"
                kind="cash"
                value={0}
                change={(n) => tax(n ?? 0)}
              />
            </div>
            <small>
              Some tarifas, impostos, frete e outros custos do pedido em
              descontos. A venda baixa o estoque{" "}
              {canal === "Full" ? "do Full" : "local"}.
            </small>
            <div className="m-stock">
              <span>
                A liberar <b>{cash(preco * qt - desconto)}</b>
              </span>
              <span>
                Contribuição <b>{cash(p.custo===null?null:(preco - p.custo) * qt - desconto)}</b>
              </span>
            </div>
          </>
        ) : (
          <>
            <label>
              Movimento
              <select
                value={acao}
                onChange={(ev) => act(ev.target.value as typeof acao)}
              >
                {["Entrada", "Saída", "Enviar ao Full", "Retirar do Full"].map(
                  (t) => (
                    <option key={t}>{t}</option>
                  ),
                )}
              </select>
            </label>
            <div className="m-pair">
              <NumberBox name="qt" title="Quantidade" min={1} value={1} />
              {["Entrada", "Saída"].includes(acao) ? (
                <label>
                  Estoque
                  <select name="local">
                    <option>Local</option>
                    <option>Full</option>
                  </select>
                </label>
              ) : (
                <p className="m-note">
                  {acao === "Enviar ao Full" ? "Local → Full" : "Full → Local"}
                </p>
              )}
            </div>
            <label>
              Observação
              <input
                name="nota"
                maxLength={160}
                placeholder="Ex. Recebimento do fornecedor"
              />
            </label>
            <small>
              O registro atualiza somente a central. Nenhum envio será
              solicitado.
            </small>
          </>
        )}
      </Dialog>
    );
  }
  if (m.tipo === "estudo") {
    const input = (
      field:
        | "preco"
        | "custo"
        | "atual"
        | "anterior"
        | "taxa"
        | "meta"
        | "despesas"
        | "visitas"
        | "conversao",
      title: string,
      kind: "int" | "cash" | "decimal" = "cash",
    ) => (
      <NumberBox
        title={title}
        kind={kind}
        optional
        max={kind === "decimal" && field !== "visitas" ? 100 : undefined}
        name={field}
        value={e[field]}
        change={(v) => update({ ...e, [field]: v })}
      />
    );
    return (
      <Dialog
        {...props}
        wide
        title={m.e ? "Análise do produto" : "Nova oportunidade"}
        label="Salvar análise"
        submit={() =>
          run({ tipo: "analisar", itens: [{ ...e, nome: e.nome.trim() }] })
        }
      >
        <label>
          Produto
          <input
            required
            maxLength={140}
            value={e.nome}
            onChange={(ev) => update({ ...e, nome: ev.target.value })}
          />
        </label>
        <h3>Vendas dos concorrentes comparáveis</h3>
        <div className="m-pair">
          {input("atual", "Últimos 7 dias (un.)", "int")}
          {input("anterior", "7 dias anteriores (un.)", "int")}
        </div>
        <h3>Hipóteses para o seu anúncio</h3>
        <div className="m-pair">
          {input("visitas", "Visitas próprias por dia", "decimal")}
          {input("conversao", "Conversão estimada (%)", "decimal")}
          {input("preco", "Venda (R$)")}
          {input("custo", "Compra (R$)")}
          {input("taxa", "Tarifas e impostos (%)", "decimal")}
          {input("meta", "Margem alvo (%)", "decimal")}
        </div>
        {input("despesas", "Outras despesas por unidade, sem frete (R$)")}
        <div className="m-trio">
          {canais.map((c, i) => (
            <NumberBox
              optional
              key={c}
              title={c + " (R$/un.)"}
              value={e.fretes[i]}
              kind="cash"
              name={c}
              change={(v) =>
                update({
                  ...e,
                  fretes: e.fretes.map((x, j) => (i === j ? v : x)),
                })
              }
            />
          ))}
        </div>
        <small>
          Inclua o custo logístico de cada modalidade. Deixe em branco o que
          ainda não souber. Para custo zero, digite 0.
        </small>
        <Comparar e={e} cash={cash} />
        <label>
          Fonte e observações
          <textarea
            maxLength={450}
            value={e.nota}
            onChange={(ev) => update({ ...e, nota: ev.target.value })}
            placeholder="Cole o link do Avantpro e registre suas hipóteses."
          />
        </label>
      </Dialog>
    );
  }
  if (m.tipo === "imperinho")
    return (
      <Dialog {...props} title="Pedir pesquisa ao Imperinho">
        <p>
          Copie a mensagem e envie na conversa do Imperinho. Depois, importe o
          CSV recebido e confira os dados.
        </p>
        <textarea
          readOnly
          rows={10}
          value={pedidoImperinho}
          onFocus={(ev) => ev.target.select()}
        />
        <button
          className="m-btn primary"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(pedidoImperinho);
              copy(true);
            } catch {
              err("Selecione o texto acima para copiar.");
            }
          }}
        >
          <ClipboardCopy size={17} />
          {copied ? "Mensagem copiada" : "Copiar mensagem"}
        </button>
      </Dialog>
    );
  if (m.tipo === "importar")
    return (
      <Dialog
        {...props}
        wide
        title="Importar do Avantpro"
        label={"Importar " + items.length}
        submit={
          items.length
            ? () => run({ tipo: "analisar", itens: items })
            : undefined
        }
      >
        <p>
          Use a primeira aba do XLSX ou um CSV com cabeçalho. Confira as colunas
          reconhecidas. O modelo traz os campos para completar a análise.
        </p>
        <div className="m-row">
          <a
            className="m-text gold"
            download="Modelo-Radar.csv"
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent("\uFEFF" + colunas + "\r\n")
            }
          >
            <Download size={16} />
            Baixar modelo
          </a>
          <small>Até 100 produtos · 4 MB</small>
        </div>
        <label className="m-upload">
          <FileUp size={23} />
          {reading ? "Lendo arquivo…" : "Escolher CSV ou XLSX"}
          <input
            type="file"
            accept=".csv,.xlsx"
            disabled={reading}
            onChange={async (ev) => {
              const file = ev.target.files?.[0];
              if (!file) return;
              ev.target.value = "";
              wait(true);
              setItems([]);
              err("");
              try {
                setItems(await importar(file, date));
              } catch (ex) {
                err((ex as Error).message);
              } finally {
                wait(false);
              }
            }}
          />
        </label>
        {items.length > 0 && (
          <>
            <small>
              Revise antes de importar. Os traços são dados ausentes. Os
              produtos entram somente no Radar.
            </small>
            <div className="m-table">
              <table className="m-card-table" role="table" aria-label="Prévia de análises">
                <thead role="rowgroup">
                  <tr role="row">
                    <th scope="col">Produto</th>
                    <th scope="col">Venda</th>
                    <th scope="col">Custo</th>
                    <th scope="col">7 dias</th>
                    <th scope="col">Anterior</th>
                    <th scope="col">Projeção/dia</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {items.map((i) => (
                    <tr role="row" key={i.id}>
                      <td role="cell" className="m-card-table-title">{i.nome}</td>
                      <td role="cell" data-label="Venda">{cash(i.preco)}</td>
                      <td role="cell" data-label="Custo">{cash(i.custo)}</td>
                      <td role="cell" data-label="7 dias">{num(i.atual)}</td>
                      <td role="cell" data-label="Anterior">{num(i.anterior)}</td>
                      <td role="cell" data-label="Projeção/dia">{num(avaliar(i, channel).projecao, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Dialog>
    );
  const title =
    m.tipo === "excluir"
      ? "Excluir produto?"
      : m.tipo === "descartar"
        ? "Remover análise?"
        : m.tipo === "cancelar"
          ? "Cancelar registro de venda?"
          : "Marcar como liberado?";
  const text =
    "v" in m
      ? m.tipo === "cancelar"
        ? `O pedido ${m.v.ref} sairá dos resultados. ${m.v.qtd} un. voltarão ao estoque ${m.v.canal === "Full" ? "do Full" : "local"}. A ação é interna.`
        : `Confirme que você recebeu ${cash(m.v.bruto - m.v.descontos)} para o pedido ${m.v.ref}. A reserva financeira permanece inalterada.`
      : `${"p" in m ? m.p?.nome : "e" in m ? m.e.nome : ""} será removido da central.`;
  return (
    <Dialog
      {...props}
      title={title}
      submit={() => {
        if ("v" in m) run({ tipo: m.tipo, id: m.v.id });
        else if (m.tipo === "descartar") run({ tipo: m.tipo, id: m.e.id });
        else if (m.tipo === "excluir") run({ tipo: m.tipo, id: m.p.id });
      }}
      label="Confirmar"
    >
      <p>{text}</p>
    </Dialog>
  );
}
export function Comparar({ e, cash }: { e: Estudo; cash: Cash }) {
  return (
    <div className="m-compare">
      <p className="m-row">
        Projeção por dia <b>{num(avaliar(e, 0).projecao, 2)} un.</b>
      </p>
      <div className="m-table">
        <table className="m-card-table" role="table" aria-label="Comparação de envios">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col">Envio</th>
              <th scope="col">Compra máx.</th>
              <th scope="col">Contribuição</th>
              <th scope="col">Margem</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {canais.map((c, j) => {
              const a = avaliar(e, j);
              return (
                <tr key={c} role="row">
                  <td className="m-card-table-title" role="cell">{c}</td>
                  <td role="cell" data-label="Compra máx.">
                    {a.teto != null && a.teto < 0 ? "Inviável" : cash(a.teto)}
                  </td>
                  <td role="cell" data-label="Contribuição">{cash(a.sobra)}</td>
                  <td role="cell" data-label="Margem">{pct(a.margem)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
