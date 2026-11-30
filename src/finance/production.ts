import { cents, safeSum } from './finance-overview';
export type Status = 'submitted' | 'approved' | 'rejected' | 'received';
export type Activity = { id:string; date:string; platform:string; title:string; seconds:number; expectedCents:number|null; status:Status; receiptId?:string };
export type Allocation = { potId:string; cents:number };
export type Receipt = { id:string; date:string; activityIds:string[]; netCents:number; allocations:Allocation[]; distributed:boolean };
export type Timer = { platform:string; title:string; date:string; elapsedSeconds:number; startedAt:number|null };
export type Production = { version:1; weeklyMinutes:number[]; weights?:Record<string,number>; overrides:Record<string,number>; platforms:string[]; activities:Activity[]; receipts:Receipt[]; timer:Timer|null };
export type Pot = { id:string; name:string };
export type Action =
 | {type:'goal'; date:string; minutes:number}
 | {type:'weekly'; minutes:number[]}
 | {type:'platform'; name:string}
 | {type:'weights'; weights:Record<string,number>}
 | {type:'activity'; activity:Activity}
 | {type:'status'; id:string; status:'submitted'|'approved'|'rejected'}
 | {type:'timer'; timer:Timer|null}
 | {type:'finishTimer'; activity:Activity}
 | {type:'receive'; receipt:Receipt}
 | {type:'distribute'; receiptId:string; allocations:Allocation[]};
export const initialProduction = ():Production => ({version:1,weeklyMinutes:[0,0,0,0,0,0,0],overrides:{},platforms:['HUB Capture'],activities:[],receipts:[],timer:null});
export function localDate(d = new Date()):string { return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d); }
export function validDate(d:string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('Data inválida.'); const parsed=new Date(d+'T12:00:00Z'); if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10)!==d) throw new Error('Data inválida.'); return d; }
function minutes(n:number) { if(!Number.isInteger(n)||n<0||n>1440) throw new Error('Meta inválida: 0 a 1440 minutos.'); return n; }
function validateActivity(a:Activity) { validDate(a.date); if(!a.id||!a.platform.trim()||!a.title.trim()||!Number.isSafeInteger(a.seconds)||a.seconds<=0||a.seconds>86400||a.status!=='submitted'||a.receiptId) throw new Error('Atividade inválida.'); if(a.expectedCents!==null)cents(a.expectedCents); }
export function daily(p:Production, date:string) { validDate(date); const goalSeconds=(p.overrides[date] ?? p.weeklyMinutes[new Date(date+'T12:00:00Z').getUTCDay()] ?? 0)*60; const workedSeconds=p.activities.filter(a=>a.date===date).reduce((s,a)=>s+a.seconds,0); return {goalSeconds,workedSeconds,remainingSeconds:Math.max(0,goalSeconds-workedSeconds),progress:goalSeconds?Math.min(1,workedSeconds/goalSeconds):0}; }
export function duration(s:number) { const n=Math.max(0,Math.floor(s)); return `${Math.floor(n/3600)}h ${String(Math.floor(n%3600/60)).padStart(2,'0')}m`; }
export function timerSeconds(t:Timer, now=Date.now()) {return t.elapsedSeconds+(t.startedAt===null?0:Math.max(0,Math.floor((now-t.startedAt)/1000)));}
/** Percentuais em pontos-base (10000 = 100%). Método dos maiores restos. */
export function split(netCents:number, weights:{potId:string; bps:number}[]):Allocation[] {
  cents(netCents); if(!weights.length||new Set(weights.map(w=>w.potId)).size!==weights.length||weights.some(w=>!w.potId||!Number.isInteger(w.bps)||w.bps<0||w.bps>10000)||weights.reduce((s,w)=>s+w.bps,0)!==10000) throw new Error('A distribuição deve totalizar exatamente 100%.');
  const parts=weights.map((w,i)=>{const product=BigInt(netCents)*BigInt(w.bps);return {potId:w.potId,cents:Number(product/10000n),rem:Number(product%10000n),i};});
  const left=netCents-parts.reduce((s,w)=>s+w.cents,0); const ranked=[...parts].sort((a,b)=>b.rem-a.rem||a.i-b.i); for(let i=0;i<left;i++)ranked[i].cents++;
  return parts.filter(w=>w.cents>0).map(({potId,cents})=>({potId,cents}));
}
function validateAllocations(a:Allocation[], amount:number, pots:Pot[]) { if(new Set(a.map(x=>x.potId)).size!==a.length||a.some(x=>!pots.some(p=>p.id===x.potId)||x.cents<=0)||safeSum(a.map(x=>x.cents))!==amount)throw new Error('Distribuição inválida.'); }
/** Executar no servidor ou na transação do estado familiar, sempre sobre a revisão mais recente. */
export function reduceProduction(p:Production, a:Action, pots:Pot[]):Production {
 switch(a.type){
  case 'goal': return {...p,overrides:{...p.overrides,[validDate(a.date)]:minutes(a.minutes)}};
  case 'weekly': if(a.minutes.length!==7)throw new Error('Informe os sete dias.'); return {...p,weeklyMinutes:a.minutes.map(minutes)};
  case 'weights': {const list=Object.entries(a.weights).map(([potId,bps])=>({potId,bps})); if(list.some(w=>!pots.some(p=>p.id===w.potId)))throw new Error('Pote inválido.'); split(10000,list); return {...p,weights:a.weights};}
  case 'platform': {const name=a.name.trim(); if(!name||name.length>100)throw new Error('Plataforma inválida.'); if(p.platforms.some(x=>x.toLowerCase()===name.toLowerCase()))return p; return {...p,platforms:[...p.platforms,name]};}
  case 'activity': case 'finishTimer': {validateActivity(a.activity); if(p.activities.some(x=>x.id===a.activity.id))throw new Error('Atividade já registrada.'); if(a.type==='finishTimer'&&!p.timer)throw new Error('Cronômetro já encerrado.'); return {...p,activities:[...p.activities,a.activity],timer:a.type==='finishTimer'?null:p.timer};}
  case 'status': {const activity=p.activities.find(x=>x.id===a.id); if(!activity||activity.status==='received')throw new Error('Atividade não editável.'); return {...p,activities:p.activities.map(x=>x.id===a.id?{...x,status:a.status}:x)};}
  case 'timer': {const t=a.timer; if(t&&(!t.platform.trim()||!t.title.trim()||!Number.isSafeInteger(t.elapsedSeconds)||t.elapsedSeconds<0||t.elapsedSeconds>86400||(t.startedAt!==null&&(!Number.isSafeInteger(t.startedAt)||t.startedAt<0))))throw new Error('Cronômetro inválido.'); if(t)validDate(t.date); return {...p,timer:t};}
  case 'receive': {const r=a.receipt; validDate(r.date); if(!r.id||!cents(r.netCents)||!r.activityIds.length||new Set(r.activityIds).size!==r.activityIds.length||p.receipts.some(x=>x.id===r.id))throw new Error('Recebimento inválido ou duplicado.'); if(r.activityIds.some(id=>!p.activities.some(x=>x.id===id&&x.status==='approved')))throw new Error('Selecione somente atividades aprovadas e ainda não recebidas.'); if(r.distributed)validateAllocations(r.allocations,r.netCents,pots); else if(r.allocations.length)throw new Error('Distribuição inconsistente.'); return {...p,receipts:[...p.receipts,r],activities:p.activities.map(x=>r.activityIds.includes(x.id)?{...x,status:'received',receiptId:r.id}:x)};}
  case 'distribute': {const r=p.receipts.find(x=>x.id===a.receiptId); if(!r||r.distributed)throw new Error('Recebimento já distribuído ou inexistente.'); validateAllocations(a.allocations,r.netCents,pots); return {...p,receipts:p.receipts.map(x=>x.id===r.id?{...x,allocations:a.allocations,distributed:true}:x)};}
 }
}
/** Contrato do adaptador: junto ao reduceProduction, gravar estes efeitos no mesmo commit atômico. */
export function financeEffects(a:Action) {
 if(a.type==='receive')return {income:{id:'production:'+a.receipt.id,amountCents:a.receipt.netCents,date:a.receipt.date,source:'Produção Anne'},allocations:a.receipt.allocations,allocationId:a.receipt.distributed?'distribution:'+a.receipt.id:null};
 if(a.type==='distribute')return {income:null,allocations:a.allocations,allocationId:'distribution:'+a.receiptId};
 return {income:null,allocations:[],allocationId:null};
}
export function monthly(p:Production, month:string){const a=p.activities.filter(x=>x.date.startsWith(month+'-'));const r=p.receipts.filter(x=>x.date.startsWith(month+'-'));return {seconds:a.reduce((s,x)=>s+x.seconds,0),receivedCents:safeSum(r.map(x=>x.netCents)),approvedCents:safeSum(a.filter(x=>x.status==='approved').map(x=>x.expectedCents??0)),submittedCents:safeSum(a.filter(x=>x.status==='submitted').map(x=>x.expectedCents??0)),unknown:a.filter(x=>x.expectedCents===null&&['approved','submitted'].includes(x.status)).length};}

export function validateProduction(p:Production) {
 if(!p||p.version!==1||!Array.isArray(p.weeklyMinutes)||p.weeklyMinutes.length!==7||!Array.isArray(p.activities)||!Array.isArray(p.receipts)||!Array.isArray(p.platforms)||!p.overrides)throw new Error('Dados de produção inválidos.');
 p.weeklyMinutes.forEach(minutes); Object.entries(p.overrides).forEach(([d,m])=>{validDate(d);minutes(m);});
 if(p.weights)split(10000,Object.entries(p.weights).map(([potId,bps])=>({potId,bps})));
 const ids=new Set<string>();for(const a of p.activities){validateActivity({...a,status:'submitted',receiptId:undefined});if(ids.has(a.id)||!['submitted','approved','rejected','received'].includes(a.status))throw new Error('Atividade inválida ou duplicada.');ids.add(a.id);}
 const receiptIds=new Set<string>();const paid=new Set<string>();for(const r of p.receipts){validDate(r.date);if(!r.id||receiptIds.has(r.id)||!cents(r.netCents)||!Array.isArray(r.activityIds)||!r.activityIds.length||!Array.isArray(r.allocations)||typeof r.distributed!=='boolean')throw new Error('Recebimento inválido.');receiptIds.add(r.id);for(const id of r.activityIds){if(paid.has(id)||!p.activities.some(a=>a.id===id&&a.receiptId===r.id&&a.status==='received'))throw new Error('Recebimento incompatível com atividade.');paid.add(id);}if(r.distributed){validateAllocations(r.allocations,r.netCents,r.allocations.map(a=>({id:a.potId,name:a.potId})));}else if(r.allocations.length)throw new Error('Distribuição inválida.');}
 if(p.activities.some(a=>a.status==='received'?!paid.has(a.id):!!a.receiptId))throw new Error('Atividade sem recebimento correspondente.');
 if(p.timer)reduceProduction(p,{type:'timer',timer:p.timer},[]);
}
