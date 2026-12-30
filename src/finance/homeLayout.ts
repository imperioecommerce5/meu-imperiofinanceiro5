export const homeModuleLabels = {
  calendar: "Calendário financeiro",
  summary: "Resumo do mês e patrimônio",
  surplus: "Saldo sem distribuição",
  evolution: "Evolução da família",
} as const;
export type HomeModule = keyof typeof homeModuleLabels;
export type HomeLayout = { order: HomeModule[]; hidden: HomeModule[]; pots: string[] };
export const defaultHomeLayout = (): HomeLayout => ({
  order: ["calendar", "summary", "surplus", "evolution"], hidden: [], pots: [],
});
const known = (v:unknown): v is HomeModule => typeof v==="string" && Object.hasOwn(homeModuleLabels,v);
const unique = <T>(items:T[]) => [...new Set(items)];
/** Local preference only. Never accepts balances/categories/allocations. */
export function normalizeHomeLayout(raw:unknown):HomeLayout {
  if (!raw || typeof raw!=="object") return defaultHomeLayout();
  const row=raw as Record<string,unknown>, fallback=defaultHomeLayout();
  const order=unique((Array.isArray(row.order)?row.order:[]).filter(known));
  const hidden=unique((Array.isArray(row.hidden)?row.hidden:[]).filter(known));
  const pots=unique((Array.isArray(row.pots)?row.pots:[]).filter((v):v is string=>typeof v==="string" && v.length>0 && v.length<=160)).slice(0,500);
  return {order:[...order,...fallback.order.filter(v=>!order.includes(v))],hidden,pots};
}
export function readHomeLayout(raw:string|null) {
  try{return normalizeHomeLayout(raw?JSON.parse(raw):null)}catch{return defaultHomeLayout()}
}
export function layoutKey(actor:string,demo:boolean) {
  return `imp-finance:home-layout:v1:${demo?"demo":"private"}:${actor}`;
}
export function arrangePots<T extends {id:string}>(pots:T[],ordered:string[]) {
  const rank=new Map(ordered.map((id,index)=>[id,index]));
  return [...pots].sort((a,b)=>(rank.get(a.id)??Number.MAX_SAFE_INTEGER)-(rank.get(b.id)??Number.MAX_SAFE_INTEGER));
}
export function moveItem<T extends string>(items:T[],id:T,target:T):T[] {
  const from=items.indexOf(id),to=items.indexOf(target);
  if(from<0||to<0||from===to)return items;
  const next=[...items];next.splice(from,1);next.splice(to,0,id);return next;
}
