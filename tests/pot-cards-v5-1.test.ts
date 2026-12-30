import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
const view = fs.readFileSync("src/components/FinanceCenterView.tsx", "utf8");
const card = view.slice(view.indexOf("function PotCard({"), view.indexOf("function NewPotCard("));
test("Início e Potes compartilham o mesmo cartão circular com imagem 3D",()=>{
  assert.equal((view.match(/<PotCard pot=/g)||[]).length,2);
  assert.match(card,/shortcut-ring/);
  assert.match(card,/<PotSymbol symbol={potSymbol\(p\)}/);
  assert.match(view,/className="home-pots manage-pots"/);
});
test("O progresso e legendas usam os saldos e metas reais em ambas as telas",()=>{
  assert.match(card,/const target=p.reserve\?goalTarget:balance\+spent/);
  assert.match(card,/balance\/target\*100/);
  assert.match(card,/pct===null\?\(p.reserve\?"Reserva":"Sem saldo"\)/);
  assert.match(card,/Protegido/);
});
test("Gerenciamento preserva edição, novo pote, ordem e aporte",()=>{
  assert.match(view,/arrangePots\(pots,homeLayout.pots\)/);
  assert.match(view,/managed-pot-edit/);
  assert.equal((view.match(/<NewPotCard disabled=/g)||[]).length,2);
  assert.match(view,/Aportar do saldo livre/);
});
