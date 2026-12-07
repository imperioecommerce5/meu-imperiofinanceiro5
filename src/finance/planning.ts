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
