import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

const view = fs.readFileSync("src/components/FinanceCenterView.tsx", "utf8");
const tile = view.slice(view.indexOf("function PotTile({"), view.indexOf("function MarketplaceDialog({"));

test("potes do início e da aba usam o mesmo componente", () => {
  assert.equal(view.match(/<PotTile /g)?.length, 2);
  assert.match(tile, /<PotSymbol symbol=\{potSymbol\(p\)\} \/>/);
  assert.match(tile, /shortcut-ring/);
});

test("reservas sem meta não recebem porcentagem inventada", () => {
  assert.match(tile, /p\.reserve \? goalTarget/);
  assert.match(tile, /pct \?\? 0/);
});
