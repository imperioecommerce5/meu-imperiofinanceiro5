import { strFromU8, unzipSync } from "fflate";
import {
  novoEstudo,
  type Estudo,
  type Produto,
  prateleira,
  setor,
  situacao,
  total,
} from "./core";

export const colunas =
  "Produto;Preço;Custo;Vendas 7d;Vendas 7d anteriores;Visitas próprias por dia;Conversão %;Taxas %;Margem alvo %;Despesas;Agência;Flex;Full;Nota";
export const pedidoImperinho = `Pesquise produtos em alta com dados do Avantpro para uma operação sem loja oficial. Compare Agência e Flex e simule Full separadamente. Meta de 2 unidades por dia com margem positiva. Devolva um CSV UTF-8 com separador ponto e vírgula e este cabeçalho exato:
${colunas}
Uma linha por oportunidade. Compare o mesmo conjunto de vendedores semelhantes nos dois períodos de sete dias. Preencha as vendas em unidades. Separe o tráfego diário e a conversão estimados para meu anúncio das vendas dos concorrentes. Use reais por unidade para custos e frete, percentuais de 0 a 100 para taxas, conversão e meta. Não repita o frete em Despesas. Explique na nota as hipóteses, os comparáveis, a data e a fonte. Deixe em branco qualquer dado que não souber. Não compre nem altere anúncios.`;
export function lerCSV(raw: string) {
  const text = raw.replace(/^\uFEFF/, "").trim();
  const head = text.split(/\r?\n/)[0];
  const sep = head.includes(";") ? ";" : head.includes("\t") ? "\t" : ",";
  let inQuotes = false,
    field = "",
    row: string[] = [];
  const rows: string[][] = [];
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (c === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (!inQuotes && (c === sep || c === "\n" || c === "\r")) {
      row.push(field.trim());
      field = "";
      if (c !== sep) {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else field += c;
    if (rows.length > 2000 || row.length > 500)
      throw Error("Reduza a planilha a até 2.000 linhas e 500 colunas.");
  }
  if (inQuotes) throw Error("Faltou fechar aspas no CSV.");
  return rows;
}
export function lerXlsx(bytes: Uint8Array) {
  let size = 0;
  const files = unzipSync(bytes, {
    filter(file) {
      if (
        !/^xl\/(sharedStrings|styles|worksheets\/sheet1)\.xml$/.test(file.name)
      )
        return false;
      size += file.originalSize;
      if (size > 12 * 1024 * 1024)
        throw Error(
          "Planilha extensa. Exporte somente os produtos selecionados em CSV.",
        );
      return true;
    },
  });
  function xml(k: string) {
    const data = files["xl/" + k + ".xml"];
    if (!data) throw Error("Planilha ilegível. Exporte a primeira aba em CSV.");
    const src = strFromU8(data);
    if (/<!DOCTYPE|<!ENTITY/i.test(src))
      throw Error("Formato de planilha incompatível.");
    const doc = new DOMParser().parseFromString(src, "application/xml");
    if (doc.querySelector("parsererror"))
      throw Error("Não foi possível abrir a planilha.");
    return doc;
  }
  // O Excel grava 18% como 0,18. Só converta quando a célula tiver formato percentual.
  const percent = new Set<number>();
  if (files["xl/styles.xml"]) {
    const styles = xml("styles"),
      formats = new Set(["9", "10"]);
    styles.querySelectorAll("numFmt").forEach((n) => {
      if (n.getAttribute("formatCode")?.includes("%"))
        formats.add(n.getAttribute("numFmtId") ?? "");
    });
    styles.querySelectorAll("cellXfs > xf").forEach((xf, i) => {
      if (formats.has(xf.getAttribute("numFmtId") ?? "-")) percent.add(i);
    });
  }
  const strings = files["xl/sharedStrings.xml"]
    ? Array.from(
        xml("sharedStrings").querySelectorAll("si"),
        (s) => s.textContent ?? "",
      )
    : [];
  return Array.from(xml("worksheets/sheet1").querySelectorAll("row"))
    .slice(0, 2000)
    .map((row) => {
      const values: string[] = [];
      for (const cell of Array.from(row.querySelectorAll("c"))) {
        const col = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0] ?? "";
        const index =
          col.split("").reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
        const type = cell.getAttribute("t"),
          text = cell.querySelector("v")?.textContent ?? "";
        if (index >= 0 && index < 500)
          values[index] =
            type === "s"
              ? strings[Number(text)] || ""
              : type === "inlineStr"
                ? (cell.querySelector("is")?.textContent ?? "")
                : text && percent.has(Number(cell.getAttribute("s")))
                  ? String(Math.round(Number(text) * 1e6) / 1e4)
                  : text;
      }
      return values;
    });
}
const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const nomes = [
  "produto",
  "titulo",
  "anuncio",
  "nome",
  "nomedoproduto",
  "titulodoanuncio",
  "descricaodoproduto",
];
export function estudos(rows: string[][], date: string) {
  const start = rows.findIndex((row) =>
    row.some((x) => nomes.includes(key(x))),
  );
  if (start < 0)
    throw Error(
      "Inclua uma coluna Produto, Título ou Anúncio. Baixe o modelo para conferir os nomes.",
    );
  const h = rows[start].map(key);
  const items: Estudo[] = [];
  for (const [n, row] of rows.slice(start + 1).entries()) {
    const field = (...aliases: string[]) =>
      row[h.findIndex((c) => aliases.includes(c))]?.trim() || "";
    const nome = field(...nomes);
    if (!nome) continue;
    const number = (...aliases: string[]) => {
      let value = field(...aliases).replace(/R\$|\s|%/gi, "");
      if (!value || /^(?:-|—|n\/a|nd)$/i.test(value)) return null;
      if (value.includes(","))
        value = value.replace(/\./g, "").replace(",", ".");
      if (!/^\d+(\.\d+)?$/.test(value))
        throw Error(
          `Confira a coluna ${aliases[0]} na linha ${start + n + 2}.`,
        );
      return Number(value);
    };
    const cash = (...aliases: string[]) => {
      const v = number(...aliases);
      return v == null ? null : Math.round(v * 100);
    };
    items.push({
      ...novoEstudo(date),
      nome: nome.slice(0, 140),
      fonte: "Importação",
      preco: cash(
        "preco",
        "precodevenda",
        "precor",
        "valor",
        "precodoproduto",
        "precoatual",
        "precodoanuncio",
      ),
      custo: cash("custo", "custounitario"),
      atual: number("vendas7d", "vendas7dias", "vendasultimos7dias"),
      anterior: number("vendas7danteriores", "vendas7diasanteriores"),
      visitas: number("visitaspropriaspordia"),
      conversao: number("conversao", "conversaopropria"),
      taxa: number("taxas"),
      meta: number("margemalvo"),
      despesas: cash("despesas"),
      fretes: ["agencia", "flex", "full"].map((x) => cash(x)),
      nota: field("nota", "link", "url").slice(0, 450),
    });
    if (items.length > 100)
      throw Error("Selecione até 100 oportunidades por importação.");
  }
  if (!items.length) throw Error("Nenhuma oportunidade encontrada.");
  return items;
}
export async function importar(file: File, date: string) {
  if (file.size > 4 * 1024 * 1024) throw Error("Use um arquivo de até 4 MB.");
  if (!/\.(xlsx|csv)$/i.test(file.name))
    throw Error("Escolha um arquivo CSV ou XLSX.");
  const rows = /\.xlsx$/i.test(file.name)
    ? lerXlsx(new Uint8Array(await file.arrayBuffer()))
    : lerCSV(await file.text());
  return estudos(rows, date);
}

export function estoqueCSV(produtos: Produto[]) {
  const safe = (v: string) =>
    '"' + (/^[=+\-@\t\r\n]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
  const reais = (v: number) => (v / 100).toFixed(2).replace(".", ",");
  const rows = produtos.map((p) =>
    [
      safe(p.sku),
      safe(p.nome),
      setor(p.pos),
      prateleira(p.pos),
      p.local,
      p.full,
      total(p),
      p.minimo,
      situacao(p),
      p.custo===null?"":reais(p.custo),
      reais(p.preco),
      p.custo===null?"":reais(p.custo * total(p)),
    ].join(";"),
  );
  return (
    "\uFEFFSKU;Produto;Setor;Posição;Local;Full;Total;Mínimo;Situação;Custo;Venda;Valor em estoque\r\n" +
    rows.join("\r\n")
  );
}
