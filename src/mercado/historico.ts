export type LinhaML = {
  id: string;
  data: string;
  produto: string;
  anuncio: string;
  variacao?: string;
  sku?: string;
  qtd: number;
  bruto: number | null;
  liquido: number | null;
  modalidade: string;
  situacao: string;
  cancelado: boolean;
};
export type HistoricoML = {
  de: string;
  ate: string;
  origem: "Mercado Livre";
  linhas: LinhaML[];
};
const date = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const integer = (value: unknown, min = 0): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && Math.abs(value) < 1e12;
const money = (value: unknown) => value === null || integer(value, -1e12);
const text = (v: unknown, n: number, empty = false): v is string =>
  typeof v === "string" && v.length <= n && (empty || !!v.trim());
export function lerHistorico(input: unknown): HistoricoML {
  if (!input || typeof input !== "object") throw Error("Arquivo de histórico inválido.");
  const { de, ate, linhas, origem } = input as HistoricoML;
  if (!date(de) || !date(ate) || de > ate || origem !== "Mercado Livre" || !Array.isArray(linhas) || linhas.length > 3000)
    throw Error("Confira a origem, as datas e o limite do histórico.");
  const seen = new Set<string>();
  return { de, ate, origem, linhas: linhas.map((r) => {
    if (!r || typeof r.id !== "string" || !/^\d{8,30}$/.test(r.id) || !date(r.data) || r.data < de || r.data > ate ||
      !text(r.produto,180) || !text(r.anuncio,35,true) || !integer(r.qtd,1) || r.qtd > 10000 ||
      !money(r.bruto) || !money(r.liquido) || !text(r.modalidade,45) || !text(r.situacao,140) ||
      (r.variacao!==undefined&&!text(r.variacao,140,true)) || (r.sku!==undefined&&!text(r.sku,80,true)) ||
      typeof r.cancelado !== "boolean" || seen.has(r.id))
      throw Error("Há uma venda repetida ou com dados inválidos.");
    seen.add(r.id);
    const { id,data,produto,anuncio,qtd,bruto,liquido,modalidade,situacao,cancelado } = r;
    return { id,data,produto,anuncio,qtd,bruto,liquido,modalidade,situacao,cancelado, ...(r.variacao?{variacao:r.variacao}:{}), ...(r.sku?{sku:r.sku}:{}) };
  }) };
}
export function juntarHistorico(before: HistoricoML | undefined, incoming: HistoricoML): HistoricoML {
  const recent = lerHistorico(incoming);
  if (!before) return recent;
  const byId = new Map(lerHistorico(before).linhas.map((r) => [r.id, r]));
  for (const r of recent.linhas) byId.set(r.id, r);
  return lerHistorico({
    origem:"Mercado Livre",
    de: before.de < recent.de ? before.de : recent.de,
    ate: before.ate > recent.ate ? before.ate : recent.ate,
    linhas: Array.from(byId.values()).sort((a,b)=>b.data.localeCompare(a.data)),
  });
}
