import { actorName, money, type Entry, type Pot } from "./model";
import { isProductionEntry } from "./productionIntegration";
export const normalizeSearch = (value:string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
export function entryMatches(e: Entry, query: string, pots: Pot[]): boolean {
  const relevant = new Set([e.pot,e.destination,...Object.keys(e.allocations)]);
  const haystack = normalizeSearch([e.description,e.date,e.kind,e.status==="paid"?"confirmado pago":"pendente",actorName(e.createdBy),actorName(e.updatedBy),...pots.filter(p=>relevant.has(p.id)).map(p=>p.name)].join(" "));
  return normalizeSearch(query).split(/\s+/).every(token=>haystack.includes(token));
}
export function canArchive(e: Entry, closedMonths: string[]) {
  return !e.deleted && !isProductionEntry(e) && !closedMonths.some(m=>e.date.slice(0,7)<=m);
}
export function csvForEntries(entries: Entry[], potName:(id:string)=>string) {
  return "Data;Tipo;Descrição;Valor;Status;Pote;Criado por\n"+entries.map(e=>[e.date,e.kind,e.description,money(e.cents),e.deleted?"Excluído":e.status==="paid"?"Pago":"Pendente",potName(e.pot),actorName(e.createdBy)].map(v=>'"'+String(v).replace(/"/g,'""').replace(/^[=+@\-\t\r]/,"'")+'"').join(";")).join("\n");
}
