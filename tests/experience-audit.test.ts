import { test } from "node:test";
import assert from "node:assert/strict";
import { demoData } from "../src/finance/useFinance";
import { entry, today } from "../src/finance/model";
import { assertUnchanged, entryMatches, pageSlice, filteredLedgerTotals } from "../src/finance/experience";

test("UX: código da movimentação é pesquisável sem mexer nos dados",()=>{
 const f=demoData(),e=f.entries[0];assert.ok(entryMatches(e,"DEMO-INCOME",f.pots));assert.ok(entryMatches(e,"APORTE MES",f.pots));assert.equal(entryMatches(e,"outro produto",f.pots),false);
});
test("UX: edição concorrente é rejeitada quando registro mudou ou desapareceu",()=>{
 const f=demoData(),e=f.entries[0];assert.doesNotThrow(()=>assertUnchanged(e,structuredClone(e)));
 assert.throws(()=>assertUnchanged(e,{...e,cents:e.cents+1}),/outro dispositivo/);
 assert.throws(()=>assertUnchanged(e,undefined),/outro dispositivo/);
});
test("UX: paginação limita renderização e mantém seleção do recorte inteiro",()=>{
 const rows=Array.from({length:101},(_,i)=>i);assert.deepEqual(pageSlice(rows,2),{page:2,pages:3,rows:rows.slice(40,80)});assert.equal(pageSlice(rows,99).page,3);assert.equal(pageSlice(rows,3).rows.length,21);assert.deepEqual(pageSlice([],3),{rows:[],page:1,pages:1});
});
test("UX: totais filtrados ignoram pendências, transferências, exclusões e futuro",()=>{
 const f=demoData(),asOf=today();const template=f.entries[0];const rows=[...f.entries,{...template,id:"deleted",deleted:true},{...template,id:"future",date:"2099-01-01"},entry({id:"transfer",kind:"transfer",cents:100,date:asOf,description:"Transferência",pot:"free",destination:"nosso_patrimonio"},f.pots)];
 assert.deepEqual(filteredLedgerTotals(rows,asOf),{income:1000000,expense:32750});
});
