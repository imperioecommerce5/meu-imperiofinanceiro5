import { type Finance, type Actor, type Entry, balances, entry, today, MARKETPLACE_ID } from './model';
import { type Action, initialProduction, reduceProduction } from './production';
export const productionPots = (f: Finance) => [
  {id:'free',name:'Saldo sem distribuição'},
  ...f.pots.filter(p=>p.active).map(({id,name})=>({id,name})),
  ...(f.marketplace.active ? [{id:MARKETPLACE_ID,name:'Mercado Livre'}] : []),
];
export const isProductionEntry = (e: Entry) => e.source.startsWith('production:');
export function applyProduction(f: Finance, a: Action, actor: Actor): Finance {
  if(actor !== 'esposa') throw new Error('Somente Anne pode gerenciar a produção.');
  if(!f.configured) throw new Error('Conclua o planejamento financeiro primeiro.');
  const p = f.production ?? initialProduction();
  const next = reduceProduction(p,a,productionPots(f));
  const additions: Entry[] = [];
  const date = a.type === 'receive' ? a.receipt.date : a.type==='withdraw'?a.date:today();
  if(a.type === 'receive' || a.type === 'distribute' || a.type==='withdraw') {
    if(date>today() || f.closedMonths.some(m=>date.slice(0,7)<=m)) throw new Error('Use uma data de recebimento válida em um mês aberto.');
  }
  if(a.type==='withdraw') {
    const w=next.withdrawals!.find(x=>x.id===a.id)!;
    const legacy=(w.legacyParts??[]).reduce((sum,x)=>sum+x.cents,0);
    const income=w.cents-legacy;
    const source=`production:withdraw:${w.id}`;
    if(f.entries.some(e=>e.source===source))throw new Error('Transferência já registrada.');
    if((w.legacyParts??[]).some(x=>!f.entries.some(e=>e.id===`production:${x.receiptId}`&&!e.deleted&&e.kind==='income'&&e.cents===p.receipts.find(r=>r.id===x.receiptId)?.netCents)))throw new Error('Recebimento anterior não encontrado no extrato.');
    if(legacy>Math.max(0,balances(f,date).buckets.free||0))throw new Error('O saldo sem distribuição não cobre o recebimento anterior.');
    if(income) additions.push(entry({id:source+':income',kind:'income',incomeMode:'direct',allocations:{[w.potId]:income},description:'Recebimento · Produção Anne',cents:income,date,source,policy:[],createdBy:actor},[]));
    if(legacy) additions.push(entry({id:source+':transfer',kind:'transfer',pot:'free',destination:w.potId,description:'Transferência · Produção Anne',cents:legacy,date,source,policy:[],createdBy:actor},[]));
  }
  if(a.type==='receive') {
    const r=a.receipt;
    if(f.entries.some(e=>e.id===`production:${r.id}`)) throw new Error('Recebimento já lançado no financeiro.');
    const allocations = r.distributed ? Object.fromEntries(r.allocations.map(x=>[x.potId,x.cents])) : {free:r.netCents};
    const movement=entry({id:`production:${r.id}`,kind:'income',incomeMode:'distributed',description:'Recebimento · Produção Anne',cents:r.netCents,date,source:`production:${r.id}`,policy:[],createdBy:actor},[]);
    movement.allocations=allocations;
    additions.push(movement);
  }
  if(a.type==='distribute') {
    const r=p.receipts.find(x=>x.id===a.receiptId)!;
    const original=f.entries.find(e=>e.id===`production:${r.id}` && !e.deleted && e.kind==='income' && e.cents===r.netCents);
    if(!original) throw new Error('O recebimento correspondente não está no extrato.');
    const moved=a.allocations.filter(x=>x.potId!=='free');
    const needed=moved.reduce((s,x)=>s+x.cents,0);
    if(needed>Math.max(0,balances(f,date).buckets.free||0)) throw new Error('O saldo sem distribuição não cobre este aporte.');
    for(const x of moved) {
      const id=`production:${r.id}:distribution:${x.potId}`;
      if(f.entries.some(e=>e.id===id)) throw new Error('Distribuição já registrada.');
      additions.push(entry({id,kind:'transfer',description:'Distribuição · Produção Anne',cents:x.cents,date,pot:'free',destination:x.potId,source:`production:${r.id}`,policy:[],createdBy:actor},[]));
    }
  }
  return {...f,production:next,entries:[...f.entries,...additions]};
}
