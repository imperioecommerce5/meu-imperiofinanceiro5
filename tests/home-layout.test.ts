import { test } from "node:test";
import assert from "node:assert/strict";
import { arrangePots,defaultHomeLayout,layoutKey,moveItem,normalizeHomeLayout,readHomeLayout } from "../src/finance/homeLayout";
import { balances, empty, entry, MARKETPLACE_ID, recurringOccurrence } from "../src/finance/model";
import { calendarMovementsForMonth, projectAvailable, recordBillPayment } from "../src/finance/planning";

test("preferências locais aceitam apenas módulos opcionais e ordenam potes sem mutar dados",()=>{
  const sanitized=normalizeHomeLayout({order:["summary","wat","summary"],hidden:["balance","potes","calendar"],pots:["b","b","missing","a"],balance:0});
  assert.deepEqual(sanitized.order,["summary","calendar","surplus","evolution"]);
  assert.deepEqual(sanitized.hidden,["calendar"]);
  const pots=[{id:"a",value:40},{id:"b",value:60},{id:"new",value:1}];
  const before=JSON.stringify(pots);
  assert.deepEqual(arrangePots(pots,sanitized.pots).map(p=>p.id),["b","a","new"]);
  assert.equal(JSON.stringify(pots),before);
  assert.deepEqual(moveItem(sanitized.order,"summary","surplus"),["calendar","surplus","summary","evolution"]);
  assert.deepEqual(readHomeLayout("{bad"),defaultHomeLayout());
  assert.notEqual(layoutKey("voce",true),layoutKey("voce",false));
  assert.notEqual(layoutKey("voce",false),layoutKey("esposa",false));
});
const asOf="2026-12-30",target="2027-02-28";
test("previsão soma apenas entradas futuras confirmadas disponíveis e compromissos cadastrados, sem reservas ou dupla dedução",()=>{
  const f=empty();f.configured=true;
  const initial=entry({id:"initial",kind:"income",description:"Saldo",date:asOf,cents:150000},[]);
  initial.allocations={free:100000,nosso_patrimonio:30000,patrimonio_manuela:10000,[MARKETPLACE_ID]:10000};
  const future=entry({id:"future",kind:"income",description:"Entrada agendada",date:"2027-01-05",cents:50000},[]);
  future.allocations={free:30000,nosso_patrimonio:20000};
  const expense=entry({id:"expense",kind:"expense",description:"Gasto agendado",date:"2027-01-06",cents:7000,pot:"free"},[]);
  const moved=entry({id:"transfer",kind:"transfer",description:"Transferência para reserva",date:"2027-01-06",cents:5000,pot:"free",destination:"nosso_patrimonio"},[]);
  const overdue=entry({id:"overdue",kind:"expense",description:"Vencida",date:"2026-12-28",status:"pending",cents:2000,pot:"free"},[]);
  const pendingIncome=entry({id:"maybe",kind:"income",description:"Indefinida",date:"2027-01-07",status:"pending",cents:50000},[]);
  const beyond=entry({id:"later",kind:"expense",description:"Depois",date:"2027-03-01",status:"pending",cents:9000},[]);
  const deleted={...entry({id:"deleted",kind:"expense",description:"Excluída",date:asOf,status:"pending",cents:9900},[]),deleted:true};
  const r={id:"rent",name:"Conta recorrente",active:true,cents:10000,count:3,start:asOf,pot:"free"};
  f.recurrences=[r];
  f.entries=[initial,future,expense,moved,overdue,pendingIncome,beyond,deleted,recurringOccurrence(r,0,f.pots)];
  const jan=recurringOccurrence(r,1,f.pots);
  // Pay January in advance; actual balance already reflects it today.
  const paid=recordBillPayment(f,jan,asOf);
  const before=JSON.stringify(paid);
  const projection=projectAvailable(paid,asOf,target)!;
  assert.equal(balances(paid,asOf).free,90000);
  assert.deepEqual([projection.available,projection.scheduledIn,projection.scheduledOut,projection.commitments,projection.total],[90000,30000,12000,22000,86000]);
  assert.equal(JSON.stringify(paid),before);
  assert.equal(projectAvailable(paid,asOf,"2026-12-29"),null);
  const calendar=calendarMovementsForMonth(paid,"2027-01",asOf);
  assert.equal(calendar.filter(item=>item.entry.id===jan.id).length,1);
  assert.equal(calendar.find(item=>item.entry.id===jan.id)?.state,"paid");
  assert.equal(calendar.find(item=>item.entry.id===jan.id)?.day,jan.date);
});
test("previsão negativa é exibível e falta de configuração não vira zero inventado",()=>{
  const f=empty();assert.equal(projectAvailable(f,asOf,target),null);
  f.configured=true;
  f.entries=[entry({id:"debt",kind:"expense",description:"Conta",date:target,status:"pending",cents:5200},[])];
  assert.equal(projectAvailable(f,asOf,target)?.total,-5200);
});
