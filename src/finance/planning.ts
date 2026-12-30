import {
  balances,
  MARKETPLACE_ID,
  recurringOccurrence,
  type Entry,
  type Finance,
} from "./model";

export function daysUntil(date: string, asOf: string) {
  return (Date.parse(date) - Date.parse(asOf)) / 86_400_000;
}
export function dueLabel(date: string, asOf: string) {
  const days = daysUntil(date, asOf);
  if (days < 0) return `Vencida há ${-days} ${days === -1 ? "dia" : "dias"}`;
  if (days === 0) return "Vence hoje";
  return days === 1 ? "Vence amanhã" : `Vence em ${days} dias`;
}
export function alertStage(date: string, asOf: string) {
  const days = daysUntil(date, asOf);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= 3) return "soon";
  if (days <= 7) return "week";
  return null;
}
const monthNumber = (s: string) =>
  Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
const ordered = (a: Entry, b: Entry) =>
  a.date.localeCompare(b.date) ||
  a.description.localeCompare(b.description, "pt-BR") ||
  a.id.localeCompare(b.id);

function unpostedOccurrences(f: Finance, month: string) {
  if (f.closedMonths.some((closed) => month <= closed)) return [];
  const recorded = new Set(f.entries.map((e) => e.id));
  return f.recurrences.flatMap((r) => {
    const index = monthNumber(month) - monthNumber(r.start);
    if (
      !r.active ||
      index < 0 ||
      index >= (r.count || 1200) ||
      recorded.has(`rec-${r.id}-${index}`)
    )
      return [];
    return [recurringOccurrence(r, index, f.pots)];
  });
}
export function billsForMonth(f: Finance, month: string) {
  const posted = f.entries.filter(
    (e) =>
      !e.deleted &&
      e.kind === "expense" &&
      e.status === "pending" &&
      e.date.startsWith(month),
  );
  return [...posted, ...unpostedOccurrences(f, month)].sort(ordered);
}
export function familyPlanning(
  f: Finance,
  asOf: string,
  balance = balances(f, asOf),
) {
  const month = asOf.slice(0, 7);
  const horizon = new Date(Date.parse(asOf) + 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const pending = f.entries.filter(
    (e) => !e.deleted && e.kind === "expense" && e.status === "pending",
  );
  pending.push(...unpostedOccurrences(f, month));
  if (!horizon.startsWith(month)) {
    pending.push(
      ...unpostedOccurrences(f, horizon.slice(0, 7)).filter(
        (e) => e.date <= horizon,
      ),
    );
  }
  pending.sort(ordered);
  const total = pending.reduce((sum, e) => sum + e.cents, 0);
  const available = balance.account - balance.reserved;
  const margin = available - total;
  const alerts = pending.filter((e) => alertStage(e.date, asOf));
  const overdue = alerts.some((e) => e.date < asOf);
  const health =
    overdue || margin < 0
      ? "attention"
      : margin <= total * 0.1
        ? "recovery"
        : "stable";
  return {
    pending,
    alerts,
    total,
    available,
    margin,
    overdue,
    health,
  } as const;
}
export type FamilyPlanning = ReturnType<typeof familyPlanning>;

/** Re-resolve the selected installment on the snapshot used by the save transaction. */
export function recordBillPayment(
  f: Finance,
  selected: Entry,
  asOf: string,
): Finance {
  const original = f.entries.find((e) => e.id === selected.id);
  const bill =
    original ??
    unpostedOccurrences(f, selected.date.slice(0, 7)).find(
      (e) => e.id === selected.id,
    );
  if (
    !bill ||
    bill.deleted ||
    bill.kind !== "expense" ||
    bill.status !== "pending"
  )
    throw new Error("Esta conta já foi paga, excluída ou alterada.");
  if (
    bill.cents !== selected.cents ||
    bill.date !== selected.date ||
    bill.pot !== selected.pot
  )
    throw new Error(
      "Os dados da conta mudaram. Confira o vencimento e o valor antes de pagar.",
    );
  if (
    f.closedMonths.some(
      (m) => bill.date.slice(0, 7) <= m || asOf.slice(0, 7) <= m,
    )
  )
    throw new Error("Reabra o mês para registrar o pagamento.");
  if (
    bill.pot === MARKETPLACE_ID ||
    f.pots.some((p) => p.id === bill.pot && p.reserve)
  )
    throw new Error("Escolha uma origem fora das reservas protegidas.");
  if (
    bill.pot !== "free" &&
    (balances(f, asOf).buckets[bill.pot] || 0) < bill.cents
  )
    throw new Error(
      "O saldo do pote escolhido é insuficiente para este pagamento.",
    );
  const paid: Entry = {
    ...bill,
    dueDate: bill.date,
    date: asOf,
    status: "paid",
    updatedAt: new Date().toISOString(),
  };
  return {
    ...f,
    entries: original
      ? f.entries.map((e) => (e.id === bill.id ? paid : e))
      : [...f.entries, paid],
  };
}

export type CalendarMovement = {entry:Entry; day:string; state:"pending"|"scheduled"|"paid"};
/** Uses the due date to retain a paid bill in its original calendar day. */
export function calendarMovementsForMonth(f:Finance,month:string,asOf:string): CalendarMovement[] {
  const posted:CalendarMovement[]=f.entries.filter(e=>!e.deleted).map<CalendarMovement>(entry=>({
    entry,
    day:entry.kind==="expense" && entry.status==="paid" && entry.dueDate ? entry.dueDate : entry.date,
    state:entry.status==="pending"?"pending":entry.date>asOf?"scheduled":"paid",
  })).filter(e=>e.day.startsWith(month));
  const previews:CalendarMovement[]=unpostedOccurrences(f,month).map(entry=>({entry,day:entry.date,state:"pending"}));
  return [...posted,...previews].sort((a,b)=>a.day.localeCompare(b.day)||ordered(a.entry,b.entry));
}
export type BalanceProjection={
  available:number;scheduledIn:number;scheduledOut:number;commitments:number;total:number;scheduledCount:number;
};
/**
 * A read-only estimate: today's actual spendable amount (exactly home free),
 * plus explicitly confirmed future movements, less registered unpaid bills.
 * Recurrence IDs prevent counting a posted, cancelled or paid installment twice.
 * All arithmetic is integer cents; reserves never become starting cash.
 */
export function projectAvailable(f:Finance,asOf:string,target:string,balance=balances(f,asOf)):BalanceProjection|null {
  if(!f.configured||target<asOf)return null;
  const spendable=new Set(["free",...f.pots.filter(p=>!p.reserve&&p.id!==MARKETPLACE_ID).map(p=>p.id)]);
  let scheduledIn=0,scheduledOut=0,commitments=0,scheduledCount=0;
  const recorded=new Set<string>();
  for(const e of f.entries) {
    if(recorded.has(e.id))continue;
    recorded.add(e.id);
    if(e.deleted||e.date>target)continue;
    if(e.kind==="expense" && e.status==="pending"){commitments+=e.cents;scheduledCount++;continue}
    if(e.status!=="paid"||e.date<=asOf)continue;
    if(e.kind==="income"){
      scheduledIn+=Object.entries(e.allocations).reduce((sum,[id,v])=>sum+(spendable.has(id)?v:0),0);
      scheduledCount++;
    }else if(e.kind==="expense"){
      if(spendable.has(e.pot)){scheduledOut+=e.cents;scheduledCount++}
    }else if(e.kind==="transfer"&&spendable.has(e.pot)!==spendable.has(e.destination)){
      if(spendable.has(e.pot))scheduledOut+=e.cents;else scheduledIn+=e.cents;
      scheduledCount++;
    }
  }
  for(const r of f.recurrences) {
    if(!r.active)continue;
    const last=Math.min((r.count||1200)-1,monthNumber(target)-monthNumber(r.start));
    for(let i=0;i<=last;i++){
      const id=`rec-${r.id}-${i}`;
      if(recorded.has(id))continue;
      const candidate=recurringOccurrence(r,i,f.pots);
      if(candidate.date>target||f.closedMonths.some(m=>candidate.date.slice(0,7)<=m))continue;
      recorded.add(id);commitments+=candidate.cents;scheduledCount++;
    }
  }
  return {available:balance.free,scheduledIn,scheduledOut,commitments,total:balance.free+scheduledIn-scheduledOut-commitments,scheduledCount};
}
