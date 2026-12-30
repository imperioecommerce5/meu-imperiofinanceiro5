import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const view = fs.readFileSync(path.join(root, "src/components/FinanceCenterView.tsx"), "utf8");
const css = fs.readFileSync(path.join(root, "src/finance/dashboard-v5-2.css"), "utf8");
const home = view.slice(view.indexOf('{view === "home" && ('), view.indexOf('{view === "ledger" && ('));
const ledger = view.slice(view.indexOf('{view === "ledger" && ('), view.indexOf('{view === "pots" && ('));

test("V5.2: home compacto mantém saldo e contas a pagar e patrimônios lado a lado", () => {
  assert.match(home, /im-stage im-finance/);
  assert.match(home, /BalanceWallet hidden={hidden} balance={b\.free}/);
  assert.match(home, /Contas a pagar/);
  assert.match(home, /pending\.reduce/);
  assert.match(home, /cents={b\.free}/);
  assert.doesNotMatch(home, /cents={b\.account}/);
  assert.match(home, /data-patrimony/);
  assert.match(home, /nosso_patrimonio.*patrimonio_manuela/);
  const studio = fs.readFileSync(path.join(root, "src/finance/imp-studio.css"), "utf8");
  assert.match(studio, /\.im-stats\s*\{[^}]*grid-template-columns:\s*repeat\(2/);
});

test("Reserva empresarial antiga não ocupa a home, e segue acessível nas configurações se houver saldo", () => {
  assert.doesNotMatch(home, /home-v52-marketplace-row|Reserva Mercado Livre|type: "marketplace"/);
  assert.match(view, /b\.marketplace !== 0[\s\S]*?Reserva empresarial anterior[\s\S]*?Consultar saldo e histórico/);
  assert.match(view, /contributionPolicy\(f, false\)/);
  assert.doesNotMatch(view, /className="setup-marketplace-first"|className="marketplace-allocation-card"/);
});

test("V5.2: a home não duplica os potes, o resumo mensal ou o extrato", () => {
  assert.equal((home.match(/<PotCard /g)||[]).length, 1);
  assert.equal((home.match(/className="pot-shortcuts"/g)||[]).length, 1);
  assert.doesNotMatch(home, /Movimento do mês/);
  assert.doesNotMatch(home, /Últimas movimentações/);
  assert.match(home, /Próximos pagamentos/);
  assert.match(home, /onClick=\{\(\) => pay\(e\)\}/);
});

test("V5.2: extrato tem filtros, agrupamento diário e detalhes expandidos", () => {
  assert.match(ledger, /ledger-v52-toolbar/);
  assert.match(ledger, /ledger-v52-day-heading/);
  assert.match(ledger, /ledgerDayTitle\(date\)/);
  assert.match(view, /aria-expanded={expanded}/);
  assert.match(view, /expandedEntryId === e\.id/);
  assert.match(view, /e\.kind === "transfer"[\s\S]*?Transferência interna/);
  assert.match(view, /e\.kind === "income" \? "\+ " : e\.kind === "expense" \? "− " : ""/);
  assert.match(ledger, /exportFile\(/);
});

test("V5.2: mudanças são de UI e mantêm os ícones 3D anteriores", () => {
  assert.match(view, /<PotSymbol symbol="market" \/>/);
  assert.match(view, /<PotSymbol symbol=\{id === "patrimonio_manuela" \? "baby" : "pig"\} \/>/);
  assert.match(view, /className="home-pots manage-pots"/);
  assert.match(css, /\.ledger-v52-amount\.transfer/);
});

test("Central de vendas aposentada com histórico empresarial preservado", () => {
  assert.doesNotMatch(view, /market-center-link|openCentral|<MarketCenter/);
  assert.match(ledger, /Reserva empresarial \(histórico\)/);
  const config = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  assert.equal((config.crons ?? []).some((job: {path:string}) => /mercado-livre/.test(job.path)), false);
  assert.equal(fs.readdirSync(path.join(root,"api")).some(name=>name.startsWith("mercado-livre")), false);
});
