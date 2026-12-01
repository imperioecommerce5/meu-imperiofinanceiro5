import { type Finance, type Actor, type Entry, balances, entry, today, MARKETPLACE_ID } from './model';
import { type Action, initialProduction, reduceProduction, activeWithdrawals, validateProduction } from './production';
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
  if(a.type==='reverseWithdrawal'||a.type==='reverseLegacyReceipt') {
    const withdrawal=a.type==='reverseWithdrawal'?activeWithdrawals(p).find(x=>x.id===a.id):undefined;
    const receipt=a.type==='reverseLegacyReceipt'?p.receipts.find(x=>x.id===a.id&&!x.reversedOn):undefined;
    const source=withdrawal?`production:withdraw:${withdrawal.id}`:`production:${receipt!.id}`;
    const linked=f.entries.filter(e=>e.source===source&&!e.deleted);
    if(!linked.length)throw new Error('Movimentação vinculada não encontrada no extrato.');
    if(withdrawal){const legacy=(withdrawal.legacyParts??[]).reduce((sum,x)=>sum+x.cents,0),income=withdrawal.cents-legacy;
      const expected=(income?1:0)+(legacy?1:0);
      if(linked.length!==expected||(income&&!linked.some(e=>e.id===source+':income'&&e.kind==='income'&&e.cents===income&&e.allocations[withdrawal.potId]===income))||(legacy&&!linked.some(e=>e.id===source+':transfer'&&e.kind==='transfer'&&e.cents===legacy&&e.pot==='free'&&e.destination===withdrawal.potId)))throw new Error('Movimentação vinculada inconsistente.');
    }else if(!linked.some(e=>e.id===source&&e.kind==='income'&&e.cents===receipt!.netCents))throw new Error('Recebimento original não encontrado.');
    if(linked.some(e=>f.closedMonths.some(m=>e.date.slice(0,7)<=m)))throw new Error('Reabra o mês financeiro da movimentação antes de estornar.');
    const ids=new Set(linked.map(e=>e.id));
    const result={...f,production:next,entries:f.entries.map(e=>ids.has(e.id)?{...e,deleted:true,updatedAt:new Date().toISOString(),updatedBy:actor}:e)};
    // No reversal may make the account or an affected bucket more negative at any subsequent posted date.
    const first=linked.map(e=>e.date).sort()[0];
    const dates=[...new Set([first,today(),...f.entries.filter(e=>!e.deleted&&e.status==='paid'&&e.date>=first&&e.date<=today()).map(e=>e.date)])];
    for(const day of dates){const before=balances(f,day),after=balances(result,day);
      if(after.account<Math.min(0,before.account)||Object.entries(after.buckets).some(([id,n])=>n<Math.min(0,before.buckets[id]??0)))throw new Error('Não é possível estornar: o dinheiro já foi utilizado. Corrija as movimentações dependentes primeiro.');
    }
    validateProduction(next);return result;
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
  validateProduction(next);
  return {...f,production:next,entries:[...f.entries,...additions]};
}
