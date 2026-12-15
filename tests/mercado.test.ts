import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { zipSync, strToU8 } from "fflate";
import {
  aplicar,
  vazio,
  avaliar,
  prateleira,
  setor,
  situacao,
  vaga,
  validar,
  resumo,
  contribuicao,
  total,
  type Produto,
  type Pedido,
  type Operacao,
  type Central,
} from "../src/mercado/core";
import { exemplo } from "../src/mercado/demo";
import {
  estudos,
  lerCSV,
  lerXlsx,
  colunas,
  estoqueCSV,
} from "../src/mercado/importar";
import {
  migrate,
  balances,
  attributeChanges,
  empty,
  resetFinance,
  validateFinance,
} from "../src/finance/model";
const dia = "2026-12-15";
const p: Produto = {
  id: "cx",
  sku: "SKU-1",
  nome: "Produto",
  local: 12,
  full: 0,
  minimo: 4,
  pos: 0,
  custo: 991,
  preco: 5000,
  icone: "caixa",
};
const v: Pedido = {
  id: "v1",
  data: dia,
  ref: "PED-1",
  produto: p.id,
  canal: "Agência",
  qtd: 4,
  bruto: 20000,
  descontos: 2515,
  custo: 0,
  status: "A liberar",
};
const exec = (op: Operacao, d: Central = vazio()) =>
  aplicar(d, op, dia, "Vendedor");
const base = () => exec({ tipo: "produto", item: p });
const sale = (pedido: Pedido = v, d = base()) =>
  exec({ tipo: "pedido", pedido }, d);
const mover = (
  d: Central,
  acao: "Entrada" | "Saída" | "Enviar ao Full" | "Retirar do Full",
  qtd: number,
  full = false,
) => exec({ tipo: "estoque", acao, qtd, full, id: p.id, nota: "Teste" }, d);

test("Central • começa vazia na conta e usa dados de exemplo apenas na demo", () => {
  assert.deepEqual(vazio(), {
    produtos: [],
    pedidos: [],
    movimentos: [],
    estudos: [],
  });
  assert.equal(empty().marketCenter, undefined);
  const demo = exemplo(dia);
  validar(demo);
  assert.equal(vaga(demo), 9);
  assert.equal(setor(9), "02");
  assert.equal(prateleira(9), "A-01");
  assert.equal(prateleira(8), "C-03");
  for (const p of demo.produtos)
    assert.equal(
      total(p),
      demo.movimentos
        .filter((m) => m.produto === p.id)
        .reduce((t, m) => t + m.local + m.full, 0),
    );
});
test("Central • SKU e endereço exclusivos, sem perda de histórico na edição", () => {
  const d = base();
  assert.throws(
    () =>
      exec(
        {
          tipo: "produto",
          item: { ...p, id: "outra", sku: " sku-1 ", pos: 1 },
        },
        d,
      ),
    /SKU/,
  );
  assert.throws(
    () =>
      exec({ tipo: "produto", item: { ...p, id: "outra", sku: "OUTRO" } }, d),
    /endereço/,
  );
  const next = exec({ tipo: "produto", item: { ...p, pos: 2, local: 90 } }, d);
  assert.equal(next.produtos[0].local, 12);
  assert.equal(next.movimentos.length, 1);
  assert.throws(() => exec({ tipo: "excluir", id: p.id }, d));
  assert.equal(d.produtos[0].pos, 0);
});
test("Central • transferência não cria unidades, limites de reposição e de disponibilidade", () => {
  const d = mover(base(), "Enviar ao Full", 8);
  assert.equal(total(d.produtos[0]), 12);
  assert.equal(d.produtos[0].local, 4);
  assert.throws(() => mover(d, "Enviar ao Full", 5), /insuficiente/);
  assert.throws(() => mover(d, "Entrada", 0.5));
  assert.throws(() => mover(d, "Saída", 0));
  const n = mover(mover(d, "Retirar do Full", 3), "Saída", 3, true);
  assert.equal(n.produtos[0].local, 7);
  assert.equal(n.produtos[0].full, 2);
  assert.equal(situacao(mover(n, "Saída", 5).produtos[0]), "Repor");
  assert.equal(situacao(mover(base(), "Saída", 12).produtos[0]), "Esgotado");
});
test("Central • Flex e Agência usam saldo local e Full exige o seu próprio", () => {
  assert.throws(() => sale({ ...v, canal: "Full" }), /insuficiente/);
  const d = sale({ ...v, canal: "Flex" });
  assert.equal(d.produtos[0].local, 8);
  assert.equal(sale().produtos[0].local, 8);
  assert.throws(
    () => sale({ ...v, id: "v2", ref: " ped-1 " }, d),
    /número de pedido/,
  );
  assert.throws(() => sale({ ...v, data: "2026-12-16" }));
  assert.throws(() => sale({ ...v, qtd: -3 }));
  assert.equal(d.produtos[0].local, 8);
});
test("Central • custo histórico, liberação e cancelamento único no estoque de origem", () => {
  const d = sale({ ...v, canal: "Full" }, mover(base(), "Enviar ao Full", 5));
  const edit = exec({ tipo: "produto", item: { ...p, custo: 1200 } }, d);
  assert.equal(contribuicao(edit.pedidos[0]), 20000 - 2515 - 3964);
  assert.equal(resumo(edit, dia).pendente, 17485);
  const liberado = exec({ tipo: "liberar", id: v.id }, edit);
  assert.equal(resumo(liberado, dia).pendente, 0);
  const cancelado = exec({ tipo: "cancelar", id: v.id }, liberado);
  assert.equal(resumo(cancelado, dia).qtd, 0);
  assert.equal(cancelado.produtos[0].full, 5);
  assert.equal(cancelado.produtos[0].local, 7);
  assert.throws(() => exec({ tipo: "cancelar", id: v.id }, cancelado));
});
test("Central • dias sem venda são incluídos e um pico não conta como sete dias de meta", () => {
  const d = sale({ ...v, qtd: 14 }, mover(base(), "Entrada", 3));
  const r = resumo(d, dia, p.id, 7);
  assert.equal(r.qtd / 7, 2);
  assert.equal(r.meta, 1);
  assert.equal(r.volumes[0].qtd, 0);
  assert.equal(r.volumes[6].qtd, 14);
});
test("Radar • teto de compra, frete por modalidade e dados ausentes", () => {
  const e = {
    ...exemplo(dia).estudos[0],
    preco: 10000,
    custo: 5100,
    meta: 20,
    despesas: 500,
    taxa: 15,
    fretes: [500, 1200, null],
    atual: 25,
    anterior: 20,
    visitas: 50,
    conversao: 4,
  };
  const a = avaliar(e, 0);
  assert.equal(a.teto, 5500);
  assert.equal(a.sobra, 2400);
  assert.equal(a.margem, 24);
  assert.equal(a.projecao, 2);
  assert.equal(a.crescimento, 25);
  assert.equal(a.decisao, "Testar");
  assert.equal(avaliar(e, 1).decisao, "Descartar");
  assert.equal(avaliar(e, 2).teto, null);
  assert.equal(avaliar(e, 2).decisao, "Acompanhar");
  for (const k of [
    "anterior",
    "visitas",
    "conversao",
    "taxa",
    "meta",
    "despesas",
    "preco",
    "custo",
    "atual",
  ])
    assert.notEqual(avaliar({ ...e, [k]: null }, 0).decisao, "Testar");
  assert.equal(avaliar({ ...e, anterior: 0 }, 0).crescimento, null);
  assert.equal(
    avaliar({ ...e, atual: 5000, visitas: 0 }, 0).decisao,
    "Acompanhar",
  );
});
test("Radar • CSV pt-BR, vírgula decimal e cabeçalhos incompletos", () => {
  const src =
    "\uFEFF" +
    colunas +
    '\r\n"Produto; especial";R$ 1.200,99;45,60;30;20;75;3,5%;19;17;5;6;7;8;"Linha 1\nLinha 2"';
  const [e] = estudos(lerCSV(src), dia);
  assert.equal(e.nome, "Produto; especial");
  assert.equal(e.preco, 120099);
  assert.equal(e.custo, 4560);
  assert.equal(e.conversao, 3.5);
  assert.deepEqual(e.fretes, [600, 700, 800]);
  assert.equal(estudos(lerCSV("Titulo,Vendas\nItem,400"), dia)[0].atual, null);
  assert.throws(() => estudos(lerCSV("Custo;Venda\n15;30"), dia));
  assert.throws(() => estudos(lerCSV("Produto;Preço\nItem;—x"), dia));
});
test("Radar • XLSX com colunas esparsas e referências compartilhadas", () => {
  const dom = new JSDOM("");
  const xml = {
    "xl/styles.xml": strToU8(
      '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="10"/></cellXfs></styleSheet>',
    ),
    "xl/sharedStrings.xml": strToU8(
      "<sst><si><t>Produto</t></si><si><t>Preço</t></si></sst>",
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet><sheetData><row><c r="C1" t="inlineStr"><is><t>Conversão %</t></is></c><c r="A1" t="s"><v>0</v></c><c r="D1" t="s"><v>1</v></c></row><row><c r="A2" t="inlineStr"><is><t>Teste</t></is></c><c r="C2" s="1"><v>0.045</v></c><c r="D2"><v>84.52</v></c></row></sheetData></worksheet>',
    ),
  };
  try {
    globalThis.DOMParser = dom.window.DOMParser;
    const [e] = estudos(lerXlsx(zipSync(xml)), dia);
    assert.equal(e.nome, "Teste");
    assert.equal(e.preco, 8452);
    assert.equal(e.conversao, 4.5);
    assert.equal(e.custo, null);
  } finally {
    dom.window.close();
    Reflect.deleteProperty(globalThis, "DOMParser");
  }
});
test("Financeiro • migração, cópia e restauração preservam a central e os saldos originais", () => {
  const before = empty(),
    after = attributeChanges(
      before,
      { ...before, marketCenter: sale() },
      "voce",
    );
  assert.deepEqual(before.entries, after.entries);
  assert.deepEqual(before.marketplace, after.marketplace);
  assert.deepEqual(balances(before, dia), balances(after, dia));
  const backup = migrate({ financeV2: JSON.parse(JSON.stringify(after)) });
  validateFinance(backup);
  assert.deepEqual(backup.marketCenter, after.marketCenter);
  assert.deepEqual(resetFinance(backup).marketCenter, after.marketCenter);
});

test("Central • CSV de inventário guarda quantidades e campos de texto", () => {
  const [header, row] = lerCSV(
    estoqueCSV([{ ...p, nome: "=nome; teste", sku: 'A"1' }]),
  );
  assert.equal(header[0], "SKU");
  assert.equal(row[1], "'=nome; teste");
  assert.equal(row[0], 'A"1');
  assert.equal(row[6], "12");
  assert.equal(row[11], "118,92");
});
