import { actorName, money, type Entry, type Pot } from "./model";
import { isProductionEntry } from "./productionIntegration";
export const normalizeSearch = (value:string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
export function entryMatches(e: Entry, query: string, pots: Pot[]): boolean {
  const relevant = new Set([e.pot,e.destination,...Object.keys(e.allocations)]);
  const haystack = normalizeSearch([e.id,e.description,e.date,e.kind,e.status==="paid"?"confirmado pago":"pendente",actorName(e.createdBy),actorName(e.updatedBy),...pots.filter(p=>relevant.has(p.id)).map(p=>p.name)].join(" "));
  return normalizeSearch(query).split(/\s+/).every(token=>haystack.includes(token));
}
export function canArchive(e: Entry, closedMonths: string[]) {
  return !e.deleted && !isProductionEntry(e) && !closedMonths.some(m=>e.date.slice(0,7)<=m);
}
export function csvForEntries(entries: Entry[], potName:(id:string)=>string) {
  return "Data;Tipo;Descrição;Valor;Status;Pote;Criado por\n"+entries.map(e=>[e.date,e.kind,e.description,money(e.cents),e.deleted?"Excluído":e.status==="paid"?"Pago":"Pendente",potName(e.pot),actorName(e.createdBy)].map(v=>'"'+String(v).replace(/"/g,'""').replace(/^[=+@\-\t\r]/,"'")+'"').join(";")).join("\n");
}

/** Reject a stale open edit without silently overwriting another device. */
export function assertUnchanged<T extends {id:string}>(original: T, current: T | undefined): void {
  const fingerprint=(value:unknown):string=>JSON.stringify(value,(_,v)=>v && typeof v==="object" && !Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
  if (!current || fingerprint(original) !== fingerprint(current))
    throw new Error("Este registro foi alterado em outro dispositivo. Sua edição não foi gravada. Feche e reabra para conferir a versão atual.");
}
export const LEDGER_PAGE_SIZE = 40;
export function pageSlice<T>(rows:T[], page:number, size=LEDGER_PAGE_SIZE) {
  const pages=Math.max(1,Math.ceil(rows.length/size));
  const current=Math.max(1,Math.min(page,pages));
  return {rows:rows.slice((current-1)*size,current*size),page:current,pages};
}
export function filteredLedgerTotals(entries:Entry[], asOf:string) {
  const confirmed=entries.filter(e=>!e.deleted && e.status==="paid" && e.date<=asOf);
  return {
    income:confirmed.filter(e=>e.kind==="income").reduce((sum,e)=>sum+e.cents,0),
    expense:confirmed.filter(e=>e.kind==="expense").reduce((sum,e)=>sum+e.cents,0),
  };
}
