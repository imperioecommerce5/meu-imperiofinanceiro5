import test from "node:test";
import assert from "node:assert/strict";
import {
  balances,
  empty,
  entry,
  generateRecurring,
  MARKETPLACE_ID,
} from "../src/finance/model";
import {
  alertStage,
  billsForMonth,
  familyPlanning,
  recordBillPayment,
} from "../src/finance/planning";

const asOf = "2026-12-30";
function household() {
  const f = empty();
  const income = entry(
    { kind: "income", description: "Recebimento", date: asOf, cents: 300000 },
    [],
  );
  income.allocations = {
    free: 250000,
    nosso_patrimonio: 20000,
    patrimonio_manuela: 10000,
    [MARKETPLACE_ID]: 20000,
  };
  f.entries = [
    income,
    entry(
      {
        kind: "expense",
        description: "Conta",
        date: asOf,
        status: "pending",
        cents: 160000,
      },
      [],
    ),
  ];
  return f;
}

test("saúde usa saldo líquido das reservas e compromissos, em centavos", () => {
  const f = household();
  const plan = familyPlanning(f, asOf);
  assert.equal(plan.available, 250000);
  assert.equal(plan.margin, 90000);
  assert.equal(plan.health, "stable");
  f.entries[1].cents = 235000;
  assert.equal(familyPlanning(f, asOf).health, "recovery");
  f.entries[1].cents = 250001;
  assert.equal(familyPlanning(f, asOf).health, "attention");
  f.entries[1].cents = 1;
  f.entries[1].date = "2026-12-29";
  assert.equal(familyPlanning(f, asOf).health, "attention");
  f.entries[1].deleted = true;
  assert.equal(familyPlanning(f, asOf).pending.length, 0);
});
test("avisos distinguem vencida, hoje, três e sete dias na virada de ano", () => {
  for (const [date, stage] of [
    ["2026-12-29", "overdue"],
    [asOf, "today"],
    ["2027-01-02", "soon"],
    ["2027-01-03", "week"],
    ["2027-01-06", "week"],
    ["2027-01-07", null],
  ]) {
    assert.equal(alertStage(date!, asOf), stage);
  }
});
test("parcela futura visível na agenda e nos avisos pode ser antecipada uma única vez", () => {
  const f = household();
  f.recurrences = [
    {
      id: "rent",
      name: "Aluguel",
      active: true,
      cents: 50000,
      count: 2,
      start: "2027-01-02",
      pot: "free",
    },
  ];
  const before = JSON.stringify(f);
  const january = billsForMonth(f, "2027-01");
  assert.equal(january.length, 1);
  const bill = january[0];
  assert.equal(familyPlanning(f, asOf).alerts[1].id, bill.id);
  assert.equal(JSON.stringify(f), before);
  const paid = recordBillPayment(f, bill, asOf);
  assert.equal(paid.entries.at(-1)?.dueDate, "2027-01-02");
  assert.equal(balances(paid, asOf).account, 250000);
  assert.equal(billsForMonth(paid, "2027-01").length, 0);
  assert.equal(
    generateRecurring(paid, "2027-01-31").entries.length,
    paid.entries.length,
  );
  assert.throws(() => recordBillPayment(paid, bill, asOf), /já foi paga/);
  assert.equal(billsForMonth(f, "2027-03").length, 0);
});
test("confirmação revalida valor, exclusão, mês fechado e destino protegido", () => {
  const f = household();
  const selected = { ...f.entries[1] };
  f.entries[1].cents++;
  assert.throws(() => recordBillPayment(f, selected, asOf), /mudaram/);
  f.entries[1].cents = selected.cents;
  f.closedMonths = ["2026-12"];
  assert.throws(() => recordBillPayment(f, selected, asOf), /Reabra/);
  f.closedMonths = [];
  f.entries[1].pot = MARKETPLACE_ID;
  assert.throws(() => recordBillPayment(f, f.entries[1], asOf), /reservas/);
  f.entries[1].deleted = true;
  assert.throws(() => recordBillPayment(f, f.entries[1], asOf), /excluída/);
});
