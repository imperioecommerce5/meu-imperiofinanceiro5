import { cadastrarCatalogo, identidadeML, validarAnunciosML, type CatalogoML, type IdentidadeML } from "./catalogoML";
import { lerHistorico, juntarHistorico, type HistoricoML } from "./historico";
// O galpão registra unidades e centavos. Nenhuma operação produz um lançamento familiar.
export const canais = ["Agência", "Flex", "Full"] as const;
export type Canal = (typeof canais)[number];
export type Produto = {
  id: string;
  nome: string;
  sku: string;
  local: number;
  full: number;
  pos: number;
  custo: number | null;
  preco: number;
  minimo: number;
  icone: string;
  mercadoLivre?: IdentidadeML;
};
export type Fluxo =
  | "Entrada"
  | "Saída"
  | "Enviar ao Full"
  | "Retirar do Full"
  | "Venda"
  | "Cancelamento";
export type Movimento = {
  id: string;
  produto: string;
  tipo: Fluxo;
  local: number;
  full: number;
  data: string;
  por: string;
  nota: string;
};
export type Pedido = {
  id: string;
  ref: string;
  produto: string;
  data: string;
  canal: Canal;
  qtd: number;
  bruto: number;
  custo: number | null;
  descontos: number;
  status: "A liberar" | "Liberado" | "Cancelado";
};
export type Estudo = {
  id: string;
  nome: string;
  fonte: string;
  data: string;
  preco: number | null;
  custo: number | null;
  atual: number | null;
  anterior: number | null;
  visitas: number | null;
  conversao: number | null;
  taxa: number | null;
  meta: number | null;
  despesas: number | null;
  fretes: (number | null)[];
  nota: string;
};
export type Central = {
  revision?: string;
  produtos: Produto[];
  movimentos: Movimento[];
  pedidos: Pedido[];
  estudos: Estudo[];
  historicoML?: HistoricoML;
};
export type Operacao =
  | { tipo: "produto"; item: Produto }
  | { tipo: "custoProduto"; id: string; custo: number | null }
  | { tipo: "catalogoML"; catalogo: CatalogoML }
  | { tipo: "excluir"; id: string }
  | {
      tipo: "estoque";
      id: string;
      acao: Exclude<Fluxo, "Venda" | "Cancelamento">;
      qtd: number;
      full: boolean;
      nota: string;
    }
  | { tipo: "pedido"; pedido: Pedido }
  | { tipo: "cancelar" | "liberar"; id: string }
  | { tipo: "analisar"; itens: Estudo[] }
  | { tipo: "descartar"; id: string }
  | { tipo: "importarHistorico"; historico: HistoricoML };

export const vazio = (): Central => ({
  produtos: [],
  pedidos: [],
  movimentos: [],
  estudos: [],
});
export const novoEstudo = (data: string): Estudo => ({
  id: crypto.randomUUID(),
  nome: "",
  fonte: "Manual",
  data,
  preco: null,
  custo: null,
  atual: null,
  anterior: null,
  visitas: null,
  conversao: null,
  taxa: null,
  meta: null,
  despesas: null,
  fretes: [null, null, null],
  nota: "",
});
export const total = (p: Produto) => p.local + p.full;
export const situacao = (p: Produto) =>
  !total(p) ? "Esgotado" : total(p) <= p.minimo ? "Repor" : "Em estoque";
export const prateleira = (pos: number) =>
  String.fromCharCode(65 + Math.floor((pos % 9) / 3)) + "-0" + ((pos % 3) + 1);
export const setor = (pos: number) =>
  String(Math.floor(pos / 9) + 1).padStart(2, "0");
export function vaga(d: Central) {
  const ocupadas = new Set(d.produtos.map((p) => p.pos));
  let pos = 0;
  while (ocupadas.has(pos)) pos++;
  return pos;
}
export function diasAtras(hoje: string, n: number) {
  const data = new Date(hoje + "T12:00:00Z");
  data.setUTCDate(data.getUTCDate() - n);
  return data.toISOString().slice(0, 10);
}
const valido = (n: number) => Number.isSafeInteger(n) && n >= 0;
const unidades = (n: number) => valido(n) && n <= 999999;
const valor = (n: number) => valido(n) && n <= 1e12;
const falha = (msg: string): never => {
  throw new Error(msg);
};
const norm = (s: string) => s.trim().toLocaleLowerCase("pt-BR");
function unicos(list: string[]) {
  return (
    list.every((x) => x.trim()) && new Set(list.map(norm)).size === list.length
  );
}
function validarEstudo(e: Estudo) {
  if (
    typeof e.nota !== "string" ||
    typeof e.fonte !== "string" ||
    typeof e.data !== "string" ||
    !e.nome.trim() ||
    !Array.isArray(e.fretes) ||
    e.fretes.length !== 3 ||
    [e.preco, e.custo, e.atual, e.anterior, e.despesas, ...e.fretes].some(
      (v) => v !== null && !valor(v),
    ) ||
    [e.conversao, e.taxa, e.meta, e.visitas].some(
      (v) => v !== null && (!Number.isFinite(v) || v < 0),
    ) ||
    [e.conversao, e.taxa, e.meta].some((v) => v !== null && v > 100) ||
    e.preco === 0 ||
    (e.taxa ?? 0) + (e.meta ?? 0) >= 100
  )
    falha(
      "Confira o produto, os valores e os percentuais. Taxas e meta devem somar menos de 100%.",
    );
}
export function validar(d: Central) {
  const { produtos, estudos, pedidos, movimentos } = d;
  if (d.historicoML) lerHistorico(d.historicoML);
  if (![produtos, pedidos, estudos, movimentos].every(Array.isArray))
    falha("Dados da Central Mercado Livre inválidos.");
  if (!unicos(produtos.map((p) => p.sku)))
    falha("Use um SKU diferente para cada produto.");
  if (
    !unicos(produtos.map((p) => p.id)) ||
    new Set(produtos.map((p) => p.pos)).size !== produtos.length
  )
    falha("Produto ou endereço repetido.");
  if (!unicos(pedidos.map((p) => p.ref)))
    falha("Esse número de pedido já foi usado.");
  if (!unicos(pedidos.map((p) => p.id)) || !unicos(estudos.map((p) => p.id)))
    falha("Registro duplicado.");
  const ids = new Set(produtos.map((p) => p.id));
  validarAnunciosML(produtos);
  if (!unicos(produtos.flatMap(p=>p.mercadoLivre ? [identidadeML(p.mercadoLivre)] : []))) falha("Anúncio e variação repetidos.");
  for (const p of produtos) {
    if (
      typeof p.icone !== "string" ||
      !p.nome.trim() ||
      !p.sku.trim() ||
      !unidades(p.pos) ||
      (p.custo !== null && !valor(p.custo)) ||
      !valor(p.preco) ||
      p.preco <= 0 ||
      ![p.local, p.full, p.minimo].every(unidades)
    )
      falha("Confira o nome, o SKU, os preços e as quantidades do produto.");
  }
  for (const v of pedidos)
    if (
      typeof v.data !== "string" ||
      !ids.has(v.produto) ||
      !canais.includes(v.canal) ||
      !unidades(v.qtd) ||
      v.qtd < 1 ||
      !valor(v.bruto) ||
      !v.bruto ||
      (v.custo !== null && !valor(v.custo)) ||
      !valor(v.descontos) ||
      !["Cancelado", "Liberado", "A liberar"].includes(v.status)
    )
      falha("Confira o valor, os custos e as unidades do pedido.");
  for (const m of movimentos)
    if (
      typeof m.nota !== "string" ||
      typeof m.data !== "string" ||
      typeof m.por !== "string" ||
      !Number.isSafeInteger(m.local) ||
      !Number.isSafeInteger(m.full) ||
      !ids.has(m.produto)
    )
      falha("Movimentação inválida.");
  estudos.forEach(validarEstudo);
}
export function aplicar(
  antes: Central,
  op: Operacao,
  data: string,
  por: string,
): Central {
  const d = structuredClone(antes);
  const obter = (id: string) =>
    d.produtos.find((p) => p.id === id) ?? falha("Produto não encontrado.");
  function mover(
    p: Produto,
    tipo: Fluxo,
    local: number,
    full: number,
    nota: string,
    dia = data,
  ) {
    if (p.local + local < 0 || p.full + full < 0)
      falha(
        "Estoque insuficiente neste local. Confira a quantidade e a modalidade.",
      );
    p.local += local;
    p.full += full;
    d.movimentos.unshift({
      id: crypto.randomUUID(),
      produto: p.id,
      tipo,
      local,
      full,
      nota,
      data: dia,
      por,
    });
  }
  switch (op.tipo) {
    case "catalogoML": cadastrarCatalogo(d, op.catalogo); break;
    case "custoProduto": obter(op.id).custo=op.custo; break;
    case "produto": {
      const p = op.item,
        antigo = d.produtos.find((x) => x.id === p.id);
      if (antigo)
        Object.assign(antigo, { ...p, local: antigo.local, full: antigo.full });
      else {
        const novo = { ...p, local: 0, full: 0 };
        d.produtos.push(novo);
        if (total(p)) mover(novo, "Entrada", p.local, p.full, "Saldo inicial");
      }
      break;
    }
    case "excluir": {
      if (
        total(obter(op.id)) ||
        d.movimentos.some((m) => m.produto === op.id) ||
        d.pedidos.some((m) => m.produto === op.id)
      )
        falha("Um produto com saldo ou histórico não pode ser excluído.");
      d.produtos = d.produtos.filter((p) => p.id !== op.id);
      break;
    }
    case "estoque": {
      if (!unidades(op.qtd) || !op.qtd)
        falha("Use uma quantidade inteira e positiva.");
      const n = op.acao === "Saída" ? -op.qtd : op.qtd;
      const t =
        op.acao === "Enviar ao Full"
          ? op.qtd
          : op.acao === "Retirar do Full"
            ? -op.qtd
            : 0;
      mover(
        obter(op.id),
        op.acao,
        t ? -t : op.full ? 0 : n,
        t || (op.full ? n : 0),
        op.nota,
      );
      break;
    }
    case "pedido": {
      const v = op.pedido,
        p = obter(v.produto);
      if (
        !/^\d{4}-\d\d-\d\d$/.test(v.data) ||
        v.data > data ||
        diasAtras(v.data, 0) !== v.data
      )
        falha("Informe a data da venda até hoje.");
      d.pedidos.unshift({ ...v, custo: p.custo === null ? null : p.custo * v.qtd, status: "A liberar" });
      mover(
        p,
        "Venda",
        v.canal === "Full" ? 0 : -v.qtd,
        v.canal === "Full" ? -v.qtd : 0,
        v.ref,
        v.data,
      );
      break;
    }
    case "liberar":
    case "cancelar": {
      const v =
        d.pedidos.find((x) => x.id === op.id) ?? falha("Pedido inexistente.");
      if (v.status === "Cancelado") falha("Pedido já cancelado.");
      if (op.tipo === "liberar") v.status = "Liberado";
      else {
        v.status = "Cancelado";
        mover(
          obter(v.produto),
          "Cancelamento",
          v.canal === "Full" ? 0 : v.qtd,
          v.canal === "Full" ? v.qtd : 0,
          v.ref,
        );
      }
      break;
    }
    case "analisar": {
      const ids = new Set(op.itens.map((e) => e.id));
      d.estudos = [...op.itens, ...d.estudos.filter((e) => !ids.has(e.id))];
      break;
    }
    case "importarHistorico":
      d.historicoML = juntarHistorico(d.historicoML, op.historico);
      break;
    case "descartar":
      d.estudos = d.estudos.filter((e) => e.id !== op.id);
      break;
  }
  validar(d);
  d.revision = crypto.randomUUID();
  return d;
}
export const contribuicao = (v: Pedido) => v.custo === null ? null : v.bruto - v.custo - v.descontos;
export function resumo(d: Central, dia: string, produto?: string, janela = 30) {
  const inicio = diasAtras(dia, janela - 1);
  const lista = d.pedidos.filter(
    (v) =>
      v.status !== "Cancelado" &&
      v.data >= inicio &&
      v.data <= dia &&
      (!produto || v.produto === produto),
  );
  const volumes = Array.from({ length: janela }, (_, i) => ({
    data: diasAtras(dia, janela - i - 1),
    qtd: 0,
  }));
  const porData = new Map(volumes.map((a) => [a.data, a]));
  let bruto = 0,
    resultado = 0,
    qtd = 0,
    pendente = 0;
  for (const v of lista) {
    bruto += v.bruto;
    resultado += contribuicao(v) ?? 0;
    qtd += v.qtd;
    if (v.status === "A liberar") pendente += v.bruto - v.descontos;
    const ponto = porData.get(v.data);
    if (ponto) ponto.qtd += v.qtd;
  }
  return {
    bruto,
    resultado,
    qtd,
    pendente,
    volumes,
    meta: volumes.filter((v) => v.qtd >= 2).length,
  };
}
export function avaliar(e: Estudo, i: number) {
  const {
    preco,
    custo,
    visitas,
    conversao,
    atual,
    anterior,
    meta,
    despesas,
    taxa,
  } = e;
  const frete = e.fretes[i];
  const projecao =
    visitas != null && conversao != null ? (visitas * conversao) / 100 : null;
  const crescimento =
    atual != null && anterior != null && anterior > 0
      ? (atual / anterior - 1) * 100
      : null;
  const livre =
    preco && taxa != null && despesas != null && frete != null
      ? (preco * (100 - taxa)) / 100 - despesas - frete
      : null;
  const margem =
    livre != null && custo != null && preco
      ? ((livre - custo) / preco) * 100
      : null;
  const teto =
    livre != null && meta != null && preco
      ? Math.floor(livre - (preco * meta) / 100 + 1e-8)
      : null;
  const sobra =
    livre != null && custo != null ? Math.round(livre - custo) : null;
  const decisao =
    (sobra != null && sobra < 0) ||
    (teto != null && custo != null && custo > teto)
      ? "Descartar"
      : teto != null &&
          custo != null &&
          sobra != null &&
          sobra > 0 &&
          projecao != null &&
          projecao >= 2 &&
          atual != null &&
          atual >= 14 &&
          crescimento != null &&
          crescimento > 0
        ? "Testar"
        : "Acompanhar";
  return { projecao, crescimento, teto, sobra, margem, decisao };
}
