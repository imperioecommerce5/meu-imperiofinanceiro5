import { cents, safeSum } from './finance-overview';
export const CAPTURE_ACTIVITIES = [
 'Alimentar o pet', 'Dobrar e pendurar roupas', 'Guardar brinquedos', 'Guardar mantimentos', 'Guardar roupas', 'Guardar utensílios da cozinha', 'Limpar a cozinha', 'Limpar o banheiro', 'Quarto limpo e organizado', 'Recolher o lixo', 'Regar plantas', 'Varrer a varanda',
] as const;
export type Status = 'submitted' | 'approved' | 'rejected' | 'received';
export type Activity = { id:string; date:string; platform:string; title:string; seconds:number; expectedCents:number|null; status:Status; receiptId?:string; approvedOn?:string };
export type Allocation = { potId:string; cents:number };
export type Receipt = { id:string; date:string; activityIds:string[]; netCents:number; allocations:Allocation[]; distributed:boolean; reversedOn?:string };
export type Timer = { platform:string; title:string; date:string; elapsedSeconds:number; startedAt:number|null };
export type Withdrawal = {id:string; date:string; potId:string; cents:number; parts:{activityId:string; cents:number}[]; legacyParts?:{receiptId:string; cents:number}[]; confirmed?:true; reversedOn?:string};
export type CaptureReceipt = {id:string;activityId:string;title?:string;date:string;cents:number;priorCents:number;reversedOn?:string};
export type Production = { version:1; weeklyMinutes:number[]; weights?:Record<string,number>; overrides:Record<string,number>; platforms:string[]; activities:Activity[]; receipts:Receipt[]; timer:Timer|null; withdrawals?:Withdrawal[]; carryDays?:Record<string,boolean>; captureReceipts?:CaptureReceipt[] };
export type Pot = { id:string; name:string };
export type Action =
 | {type:'goal'; date:string; minutes:number}
 | {type:'weekly'; minutes:number[]}
 | {type:'platform'; name:string}
 | {type:'weights'; weights:Record<string,number>}
 | {type:'activity'; activity:Activity}
 | {type:'approve'; id:string; cents:number}
 | {type:'editActivity'; id:string; title:string; platform:string; seconds:number}
 | {type:'approveBatch'; items:{id:string;cents:number}[]}
 | {type:'confirmBatch'; items:{id:string;activityId:string}[]; date:string}
 | {type:'status'; id:string; status:'submitted'|'approved'|'rejected'}
 | {type:'timer'; timer:Timer|null}
 | {type:'finishTimer'; activity:Activity}
 | {type:'receive'; receipt:Receipt}
 | {type:'distribute'; receiptId:string; allocations:Allocation[]}
 | {type:'withdraw'; id:string; date:string; potId:string; cents:number}
 | {type:'confirmReceipt'; id:string; activityId:string; date:string}
 | {type:'reverseReceipt'; id:string; date:string}
 | {type:'reverseWithdrawal'; id:string; date:string}
 | {type:'reverseLegacyReceipt'; id:string; date:string}
 | {type:'deleteActivity'; id:string}
 | {type:'activityValue'; id:string; cents:number}
 | {type:'carry'; date:string; enabled:boolean};
export const initialProduction = ():Production => ({version:1,weeklyMinutes:[0,0,0,0,0,0,0],overrides:{},platforms:['HUB Capture'],activities:[],receipts:[],timer:null});
const localDayFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
export function localDate(d = new Date()):string { const parts=localDayFormatter.formatToParts(d); const get=(key:string)=>parts.find(p=>p.type===key)!.value; return `${get('year')}-${get('month')}-${get('day')}`; }
export function validDate(d:string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('Data inválida.'); const parsed=new Date(d+'T12:00:00Z'); if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10)!==d) throw new Error('Data inválida.'); return d; }
function minutes(n:number) { if(!Number.isInteger(n)||n<0||n>1440) throw new Error('Meta inválida: 0 a 1440 minutos.'); return n; }
function validateActivity(a:Activity) { validDate(a.date); if(!a.id||!a.platform.trim()||!a.title.trim()||!Number.isSafeInteger(a.seconds)||a.seconds<=0||a.seconds>86400||a.status!=='submitted'||a.receiptId) throw new Error('Atividade inválida.'); if(a.expectedCents!==null)cents(a.expectedCents); }
export const isWeekend=(date:string)=>[0,6].includes(new Date(validDate(date)+'T12:00:00Z').getUTCDay());
export function shiftDate(date:string, delta:number){const d=new Date(validDate(date)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}
export function nextWorkday(date:string, direction=1){let d=shiftDate(date,direction);while(isWeekend(d))d=shiftDate(d,direction);return d;}
function baseGoal(p:Production,date:string){return (p.overrides[date]??p.weeklyMinutes[new Date(date+'T12:00:00Z').getUTCDay()]??0)*60;}
// A weekend is a workday for compensation only when a goal is configured or a previous carry is recorded.
function scheduledDay(p:Production,date:string){return !isWeekend(date)||baseGoal(p,date)>0||!!p.carryDays?.[date];}
export function nextGoalDay(p:Production,date:string,direction=1){let d=shiftDate(date,direction);while(!scheduledDay(p,d))d=shiftDate(d,direction);return d;}
function worked(p:Production,date:string){return p.activities.filter(a=>a.date===date).reduce((sum,a)=>sum+a.seconds,0);}
export function daily(p:Production,date:string){validDate(date);let incoming=0;
 if(scheduledDay(p,date)){const chain:string[]=[];let prev=nextGoalDay(p,date,-1);while(p.carryDays?.[prev]){chain.push(prev);prev=nextGoalDay(p,prev,-1);}for(const d of chain.reverse())incoming=Math.max(0,baseGoal(p,d)+incoming-worked(p,d));}
 const baseSeconds=baseGoal(p,date),goalSeconds=baseSeconds+incoming,workedSeconds=worked(p,date),deficitSeconds=Math.max(0,goalSeconds-workedSeconds),carried=!!p.carryDays?.[date];
 return {baseSeconds,incomingSeconds:incoming,goalSeconds,workedSeconds,deficitSeconds,carried,remainingSeconds:carried?0:deficitSeconds,progress:goalSeconds?Math.min(1,workedSeconds/goalSeconds):0};}
// Shared productivity thermometer for the daily ring and calendar.
export function goalIndicator(stats:Pick<ReturnType<typeof daily>,'goalSeconds'|'workedSeconds'|'carried'>,date:string,today=localDate()){
 const {goalSeconds,workedSeconds,carried}=stats;
 const percent=goalSeconds?Math.min(100,Math.floor(workedSeconds/goalSeconds*100)):0;
 const status=carried?'carried':!goalSeconds?'off':date>today?'future':workedSeconds>=goalSeconds?'done':workedSeconds>=goalSeconds/2?'partial':'missed';
 return {percent,status} as const;
}
export const activeWithdrawals=(p:Production)=>(p.withdrawals??[]).filter(w=>!w.reversedOn);
export const activeConfirmation=(p:Production,id:string)=>(p.captureReceipts??[]).find(r=>r.activityId===id&&!r.reversedOn);
export function paidFor(p:Production,id:string){return safeSum(activeWithdrawals(p).flatMap(w=>w.parts.filter(x=>x.activityId===id).map(x=>x.cents)));}
// Status financeiro efetivo: aprovações confirmadas continuam com status interno approved.
export type CaptureTab='pending'|'receivable'|'received'|'rejected'|'all';
export function captureStage(p:Production,a:Activity):Exclude<CaptureTab,'all'>{
 if(a.status==='received'||activeConfirmation(p,a.id)||(a.status==='approved'&&(a.expectedCents??0)>0&&paidFor(p,a.id)>=(a.expectedCents??0)))return 'received';
 return a.status==='approved'?'receivable':a.status==='rejected'?'rejected':'pending';
}
export function captureList(p:Production,tab:CaptureTab,search='',sort:'recent'|'old'='recent'){
 const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const q=normalize(search);
 return p.activities.map((activity,index)=>({activity,index})).filter(({activity:a})=>(tab==='all'||captureStage(p,a)===tab)&&(!q||normalize(`${a.id} ${a.title} ${a.platform} ${a.date} ${a.date.split('-').reverse().join('/')}`).includes(q))).sort((a,b)=>sort==='old'?a.activity.date.localeCompare(b.activity.date)||a.index-b.index:b.activity.date.localeCompare(a.activity.date)||b.index-a.index).map(x=>x.activity);
}
export function legacyRemaining(p:Production,r:Receipt){return r.distributed||r.reversedOn?0:Math.max(0,r.netCents-safeSum(activeWithdrawals(p).flatMap(w=>(w.legacyParts??[]).filter(x=>x.receiptId===r.id).map(x=>x.cents))));}
export function wallet(p:Production){const remaining=(a:Activity)=>Math.max(0,(a.expectedCents??0)-paidFor(p,a.id));const approved=safeSum(p.activities.filter(a=>a.status==='approved'&&!activeConfirmation(p,a.id)).map(remaining));const available=safeSum(p.activities.filter(a=>a.status==='approved'&&activeConfirmation(p,a.id)).map(remaining));const legacy=safeSum(p.receipts.map(r=>legacyRemaining(p,r)));return {approved,available,legacy,total:safeSum([available,legacy]),transferred:safeSum([...activeWithdrawals(p).map(w=>w.cents),...p.receipts.filter(r=>r.distributed&&!r.reversedOn).flatMap(r=>r.allocations.filter(x=>x.potId!=='free').map(x=>x.cents))])};}
export function planWithdrawal(p:Production,a:Extract<Action,{type:'withdraw'}>,pots:Pot[]):Withdrawal{
 validDate(a.date);if(!a.id||!cents(a.cents)||!pots.some(x=>x.id===a.potId&&x.id!=='free')||(p.withdrawals??[]).some(w=>w.id===a.id)||a.cents>wallet(p).total)throw new Error('Informe um valor positivo dentro do saldo recebido e escolha um pote.');
 let left=a.cents;const parts:Withdrawal['parts']=[],legacyParts:NonNullable<Withdrawal['legacyParts']>=[];
 for(const r of [...p.receipts].sort((x,y)=>x.date.localeCompare(y.date))){if(r.date>a.date)continue;const n=Math.min(left,legacyRemaining(p,r));if(n>0){legacyParts.push({receiptId:r.id,cents:n});left-=n;}}
 for(const act of [...p.activities].sort((x,y)=>x.date.localeCompare(y.date))){const r=activeConfirmation(p,act.id);if(act.status!=='approved'||!r||r.date>a.date||act.date>a.date)continue;const n=Math.min(left,Math.max(0,(act.expectedCents??0)-paidFor(p,act.id)));if(n>0){parts.push({activityId:act.id,cents:n});left-=n;}}
 if(left)throw new Error('Saldo recebido insuficiente para esta data.');return {id:a.id,date:a.date,potId:a.potId,cents:a.cents,parts,legacyParts,confirmed:true};
}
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
  case 'approveBatch': {if(!a.items.length||new Set(a.items.map(x=>x.id)).size!==a.items.length||a.items.some(x=>p.activities.find(y=>y.id===x.id)?.status!=='submitted'))throw new Error('Selecione capturas pendentes distintas.');return a.items.reduce((next,x)=>reduceProduction(next,{type:'approve',...x},pots),p);}
  case 'confirmBatch': {if(!a.items.length||new Set(a.items.map(x=>x.activityId)).size!==a.items.length||new Set(a.items.map(x=>x.id)).size!==a.items.length)throw new Error('Selecione capturas distintas.');return a.items.reduce((next,x)=>reduceProduction(next,{type:'confirmReceipt',...x,date:a.date},pots),p);}
  case 'editActivity': {const x=p.activities.find(x=>x.id===a.id);if(!x||x.status==='received'||activeConfirmation(p,x.id)||paidFor(p,x.id)>0)throw new Error('Captura vinculada a recebimento não pode ser editada.');const updated={...x,title:a.title.trim(),platform:a.platform.trim(),seconds:a.seconds};if(!p.platforms.includes(updated.platform))throw new Error('Plataforma inválida.');validateActivity({...updated,status:'submitted',receiptId:undefined});return {...p,activities:p.activities.map(y=>y.id===x.id?updated:y)};}

  case 'goal': return {...p,overrides:{...p.overrides,[validDate(a.date)]:minutes(a.minutes)}};
  case 'weekly': if(a.minutes.length!==7)throw new Error('Informe os sete dias.'); return {...p,weeklyMinutes:a.minutes.map(minutes)};
  case 'weights': {const list=Object.entries(a.weights).map(([potId,bps])=>({potId,bps})); if(list.some(w=>!pots.some(p=>p.id===w.potId)))throw new Error('Pote inválido.'); split(10000,list); return {...p,weights:a.weights};}
  case 'platform': {const name=a.name.trim(); if(!name||name.length>100)throw new Error('Plataforma inválida.'); if(p.platforms.some(x=>x.toLowerCase()===name.toLowerCase()))return p; return {...p,platforms:[...p.platforms,name]};}
  case 'activity': case 'finishTimer': {validateActivity(a.activity); if(p.activities.some(x=>x.id===a.activity.id))throw new Error('Atividade já registrada.'); if(a.type==='finishTimer'&&!p.timer)throw new Error('Cronômetro já encerrado.'); return {...p,activities:[...p.activities,a.activity],timer:null};}
  case 'carry': {validDate(a.date);if(a.date>localDate())throw new Error('Escolha um dia até hoje.');if(a.enabled&&!daily(p,a.date).deficitSeconds)throw new Error('Não há horas restantes para compensar.');const carryDays={...p.carryDays};if(a.enabled)carryDays[a.date]=true;else delete carryDays[a.date];return {...p,carryDays,timer:null};}
  case 'confirmReceipt': {const x=p.activities.find(x=>x.id===a.activityId);const prior=paidFor(p,a.activityId);validDate(a.date);if(!a.id||!x||x.status!=='approved'||a.date<x.date||a.date>localDate()||activeConfirmation(p,x.id)||(p.captureReceipts??[]).some(r=>r.id===a.id)||!x.expectedCents||prior>=x.expectedCents)throw new Error('Recebimento inválido ou já confirmado.');return {...p,captureReceipts:[...(p.captureReceipts??[]),{id:a.id,activityId:x.id,title:x.title,date:a.date,cents:x.expectedCents-prior,priorCents:prior}]};}
  case 'reverseReceipt': {const r=(p.captureReceipts??[]).find(r=>r.id===a.id&&!r.reversedOn);validDate(a.date);if(!r||a.date<r.date||a.date>localDate())throw new Error('Recebimento inexistente ou já excluído.');if(activeWithdrawals(p).some(w=>w.confirmed&&w.parts.some(x=>x.activityId===r.activityId)))throw new Error('Exclua primeiro as transferências desta gravação.');return {...p,captureReceipts:(p.captureReceipts??[]).map(x=>x.id===r.id?{...x,reversedOn:a.date}:x)};}
  case 'reverseWithdrawal': {const w=activeWithdrawals(p).find(w=>w.id===a.id);validDate(a.date);if(!w||a.date<w.date||a.date>localDate())throw new Error('Transferência inexistente ou já excluída.');if(!w.confirmed&&w.parts.some(x=>activeConfirmation(p,x.activityId)))throw new Error('Esta transferência antiga está vinculada a uma confirmação posterior. Exclua a captura correspondente, se não estiver agrupada com outras.');return {...p,withdrawals:(p.withdrawals??[]).map(x=>x.id===w.id?{...x,reversedOn:a.date}:x)};}
  case 'reverseLegacyReceipt': {const r=p.receipts.find(r=>r.id===a.id&&!r.reversedOn);validDate(a.date);if(!r||a.date<r.date||a.date>localDate())throw new Error('Recebimento inexistente ou já excluído.');if(activeWithdrawals(p).some(w=>(w.legacyParts??[]).some(x=>x.receiptId===r.id)))throw new Error('Exclua primeiro as transferências deste recebimento.');return {...p,receipts:p.receipts.map(x=>x.id===r.id?{...x,reversedOn:a.date}:x),activities:p.activities.map(x=>{if(x.receiptId!==r.id)return x;const {receiptId,...rest}=x;return {...rest,status:'approved' as const};})};}
  case 'deleteActivity': {const x=p.activities.find(x=>x.id===a.id);if(!x)throw new Error('Captura inexistente ou já excluída.');if(x.status==='received'||paidFor(p,a.id)>0)throw new Error('A exclusão dos lançamentos financeiros vinculados precisa ser concluída primeiro.');const r=activeConfirmation(p,a.id);const next=r?reduceProduction(p,{type:'reverseReceipt',id:r.id,date:localDate()},pots):p;return {...next,activities:next.activities.filter(x=>x.id!==a.id)};}
  case 'activityValue': {const x=p.activities.find(x=>x.id===a.id);if(!x||x.status==='received'||activeConfirmation(p,a.id)||paidFor(p,a.id)>0)throw new Error('Valor já vinculado a recebimento.');cents(a.cents);return {...p,activities:p.activities.map(x=>x.id===a.id?{...x,expectedCents:a.cents}:x)};}
  case 'withdraw': return {...p,withdrawals:[...(p.withdrawals??[]),planWithdrawal(p,a,pots)]};
  case 'approve': {const activity=p.activities.find(x=>x.id===a.id); if(!activity||activity.status==='received'||activeConfirmation(p,a.id)||paidFor(p,a.id)>0)throw new Error('Atividade não editável.'); if(!cents(a.cents))throw new Error('Informe um valor aprovado maior que zero.'); return {...p,activities:p.activities.map(x=>x.id===a.id?{...x,status:'approved',expectedCents:a.cents,...(x.status==='approved'?{}:{approvedOn:localDate()})}:x)};}
  case 'status': {const activity=p.activities.find(x=>x.id===a.id); if(!activity||activity.status==='received'||activeConfirmation(p,a.id)||paidFor(p,a.id)>0)throw new Error('Atividade não editável.'); if(a.status==='approved'&&!activity.expectedCents)throw new Error('Informe o valor da aprovação.'); return {...p,activities:p.activities.map(x=>{if(x.id!==a.id)return x;const {approvedOn,...rest}=x;return a.status==='approved'?{...rest,status:a.status,...(approvedOn?{approvedOn}:x.status==='approved'?{}:{approvedOn:localDate()})}:{...rest,status:a.status};})};}
  case 'timer': {const t=a.timer; if(t&&(!t.platform.trim()||!t.title.trim()||!Number.isSafeInteger(t.elapsedSeconds)||t.elapsedSeconds<0||t.elapsedSeconds>86400||(t.startedAt!==null&&(!Number.isSafeInteger(t.startedAt)||t.startedAt<0))))throw new Error('Cronômetro inválido.'); if(t)validDate(t.date); return {...p,timer:t};}
  case 'receive': {const r=a.receipt; validDate(r.date); if(!r.id||!cents(r.netCents)||!r.activityIds.length||new Set(r.activityIds).size!==r.activityIds.length||p.receipts.some(x=>x.id===r.id))throw new Error('Recebimento inválido ou duplicado.'); if(r.activityIds.some(id=>!p.activities.some(x=>x.id===id&&x.status==='approved'&&!activeConfirmation(p,id)&&paidFor(p,id)===0)))throw new Error('Selecione somente atividades aprovadas e ainda não recebidas.'); if(r.distributed)validateAllocations(r.allocations,r.netCents,pots); else if(r.allocations.length)throw new Error('Distribuição inconsistente.'); return {...p,receipts:[...p.receipts,r],activities:p.activities.map(x=>r.activityIds.includes(x.id)?{...x,status:'received',receiptId:r.id}:x)};}
  case 'distribute': {const r=p.receipts.find(x=>x.id===a.receiptId); if(!r||r.reversedOn||r.distributed||legacyRemaining(p,r)!==r.netCents)throw new Error('Recebimento já distribuído ou inexistente.'); validateAllocations(a.allocations,r.netCents,pots); return {...p,receipts:p.receipts.map(x=>x.id===r.id?{...x,allocations:a.allocations,distributed:true}:x)};}
 }
}
/** Contrato do adaptador: junto ao reduceProduction, gravar estes efeitos no mesmo commit atômico. */
export function financeEffects(a:Action) {
 if(a.type==='receive')return {income:{id:'production:'+a.receipt.id,amountCents:a.receipt.netCents,date:a.receipt.date,source:'Produção Anne'},allocations:a.receipt.allocations,allocationId:a.receipt.distributed?'distribution:'+a.receipt.id:null};
 if(a.type==='distribute')return {income:null,allocations:a.allocations,allocationId:'distribution:'+a.receiptId};
 return {income:null,allocations:[],allocationId:null};
}
export function monthly(p:Production, month:string){const a=p.activities.filter(x=>x.date.startsWith(month+'-'));const r=p.receipts.filter(x=>!x.reversedOn&&x.date.startsWith(month+'-'));return {seconds:a.reduce((s,x)=>s+x.seconds,0),receivedCents:safeSum([...r.map(x=>x.netCents),...(p.captureReceipts??[]).filter(x=>!x.reversedOn&&x.date.startsWith(month+'-')).map(x=>x.cents),...activeWithdrawals(p).filter(w=>!w.confirmed&&w.date.startsWith(month+'-')).flatMap(w=>w.parts.map(x=>x.cents))]),approvedCents:safeSum(a.filter(x=>x.status==='approved'&&!activeConfirmation(p,x.id)).map(x=>Math.max(0,(x.expectedCents??0)-paidFor(p,x.id)))),submittedCents:safeSum(a.filter(x=>x.status==='submitted').map(x=>x.expectedCents??0)),unknown:a.filter(x=>x.expectedCents===null&&['approved','submitted'].includes(x.status)).length};}

export function validateProduction(p:Production) {
 if(!p||p.version!==1||!Array.isArray(p.weeklyMinutes)||p.weeklyMinutes.length!==7||!Array.isArray(p.activities)||!Array.isArray(p.receipts)||!Array.isArray(p.platforms)||!p.overrides)throw new Error('Dados de produção inválidos.');
 p.weeklyMinutes.forEach(minutes); Object.entries(p.overrides).forEach(([d,m])=>{validDate(d);minutes(m);});
 if(p.weights)split(10000,Object.entries(p.weights).map(([potId,bps])=>({potId,bps})));
 const ids=new Set<string>();for(const a of p.activities){validateActivity({...a,status:'submitted',receiptId:undefined});if(a.approvedOn!==undefined){validDate(a.approvedOn);if(a.approvedOn<a.date||a.approvedOn>localDate())throw new Error('Data de aprovação inválida.');}if(ids.has(a.id)||!['submitted','approved','rejected','received'].includes(a.status))throw new Error('Atividade inválida ou duplicada.');ids.add(a.id);}
 const receiptIds=new Set<string>();const paid=new Set<string>();for(const r of p.receipts){validDate(r.date);if(!r.id||receiptIds.has(r.id)||!cents(r.netCents)||!Array.isArray(r.activityIds)||!r.activityIds.length||!Array.isArray(r.allocations)||typeof r.distributed!=='boolean')throw new Error('Recebimento inválido.');receiptIds.add(r.id);if(r.reversedOn){validDate(r.reversedOn);if(r.reversedOn<r.date)throw new Error('Data de exclusão inválida.');continue;}for(const id of r.activityIds){if(paid.has(id)||!p.activities.some(a=>a.id===id&&a.receiptId===r.id&&a.status==='received'))throw new Error('Recebimento incompatível com atividade.');paid.add(id);}if(r.distributed){validateAllocations(r.allocations,r.netCents,r.allocations.map(a=>({id:a.potId,name:a.potId})));}else if(r.allocations.length)throw new Error('Distribuição inválida.');}
 if(p.activities.some(a=>a.status==='received'?!paid.has(a.id):!!a.receiptId))throw new Error('Atividade sem recebimento correspondente.');
 if(p.carryDays){for(const [d,v] of Object.entries(p.carryDays)){validDate(d);if(v!==true)throw new Error('Compensação inválida.');}}
 if(p.withdrawals){if(!Array.isArray(p.withdrawals))throw new Error('Transferências inválidas.');const seen=new Set<string>();const actTotals:Record<string,number>=Object.create(null),legacyTotals:Record<string,number>=Object.create(null);for(const w of p.withdrawals){validDate(w.date);if(!w.id||seen.has(w.id)||!w.potId||w.potId==='free'||!cents(w.cents)||!Array.isArray(w.parts)||!Array.isArray(w.legacyParts??[]))throw new Error('Transferência inválida.');seen.add(w.id);if(w.confirmed!==undefined&&w.confirmed!==true)throw new Error('Tipo de transferência inválido.');if(w.reversedOn){validDate(w.reversedOn);if(w.reversedOn<w.date)throw new Error('Data de exclusão inválida.');}if(safeSum([...w.parts,...(w.legacyParts??[])].map(x=>x.cents))!==w.cents)throw new Error('Transferência inconsistente.');if(w.reversedOn)continue;for(const x of w.parts){const a=p.activities.find(a=>a.id===x.activityId);const n=(actTotals[x.activityId]??0)+cents(x.cents);if(!x.cents||!a||a.status!=='approved'||a.date>w.date||(w.confirmed&&(!activeConfirmation(p,a.id)||activeConfirmation(p,a.id)!.date>w.date))||n>(a.expectedCents??0))throw new Error('Transferência excede atividade aprovada.');actTotals[x.activityId]=n;}for(const x of w.legacyParts??[]){const r=p.receipts.find(r=>r.id===x.receiptId);const n=(legacyTotals[x.receiptId]??0)+cents(x.cents);if(!x.cents||!r||r.reversedOn||r.distributed||r.date>w.date||n>r.netCents)throw new Error('Transferência excede recebimento anterior.');legacyTotals[x.receiptId]=n;}}}
 if(p.captureReceipts){if(!Array.isArray(p.captureReceipts))throw new Error('Confirmações inválidas.');const receiptIds=new Set<string>(),activeIds=new Set<string>();for(const r of p.captureReceipts){validDate(r.date);if(!r.id||receiptIds.has(r.id)||!r.activityId||!cents(r.cents))throw new Error('Confirmação inválida.');receiptIds.add(r.id);cents(r.priorCents);if(r.reversedOn){validDate(r.reversedOn);if(r.reversedOn<r.date)throw new Error('Data de exclusão inválida.');continue;}const a=p.activities.find(a=>a.id===r.activityId);const prior=safeSum(activeWithdrawals(p).filter(w=>!w.confirmed).flatMap(w=>w.parts.filter(x=>x.activityId===r.activityId).map(x=>x.cents)));if(!a||a.status!=='approved'||a.date>r.date||activeIds.has(a.id)||r.priorCents!==prior||safeSum([r.cents,r.priorCents])!==a.expectedCents)throw new Error('Confirmação incompatível com a atividade.');activeIds.add(a.id);}}
 if(p.timer)reduceProduction(p,{type:'timer',timer:p.timer},[]);
}
