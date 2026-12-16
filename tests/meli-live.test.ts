import {test} from "node:test";
import assert from "node:assert/strict";
import { mergeOrder, noticeOrder, opaqueId } from "../server/meli-orders";
import { vazio } from "../src/mercado/core";
import { consolidarVendas, medirVendas } from "../src/mercado/vendasCentral";
const id="2000001234567890",seller="280784084";
const fixture={id,currency_id:"BRL",date_created:"2026-12-15T01:12:00Z",status:"paid",seller:{id:seller},buyer:{email:"private"},order_items:[{quantity:2,unit_price:12.45,currency_id:"BRL",item:{id:"MLB123456789",title:"Caixa",seller_sku:"IMP-001",variation_attributes:[{name:"Cor",value_name:"Azul"}]}}]};
test("notificações verificam origem lógica e só extraem um ID de pedido",()=>{
  assert.equal(noticeOrder({topic:"orders_v2",application_id:123456,user_id:seller,resource:"/orders/"+id},"123456",seller),id);
  assert.equal(noticeOrder({topic:"orders_v2",application_id:123456,user_id:seller,resource:"https://elsewhere.local/orders/"+id},"123456",seller),null);
  assert.equal(noticeOrder({topic:"orders_v2",application_id:123456,user_id:"999999",resource:"/orders/"+id},"123456",seller),null);
});
test("aproxima o histórico pelo mesmo ID, sem inventar valor líquido nem duplicar",()=>{
  const h=mergeOrder(fixture,{status:"shipped",logistic_type:"fulfillment"},seller);
  assert.equal(h.linhas[0].id,opaqueId(id));assert.equal(h.linhas[0].data,"2026-12-14");
  assert.equal(h.linhas[0].bruto,2490);assert.equal(h.linhas[0].liquido,null);
  assert.equal(h.linhas[0].modalidade,"Full");assert.equal(h.linhas[0].variacao,"Cor : Azul");
  assert.ok(!JSON.stringify(h).includes("email"));
  const again=mergeOrder({...fixture,status:"cancelled"},null,seller,h);
  assert.equal(again.linhas.length,1);assert.equal(again.linhas[0].cancelado,true);
  assert.throws(()=>mergeOrder(fixture,null,"110223"));
});
const multi={...fixture,order_items:[...fixture.order_items,
  {quantity:3,unit_price:10,currency_id:"BRL",item:{id:"MLB987654321",title:"Outro produto",seller_sku:"IMP-002"}}]};
const totals=(historicoML:ReturnType<typeof mergeOrder>)=>
  medirVendas(consolidarVendas({...vazio(),historicoML}).vendas,"2026-12-15",7);
test("pedido ao vivo com dois SKUs sai por inteiro dos resultados ao cancelar",()=>{
  const paid=mergeOrder(multi,null,seller);
  assert.equal(totals(paid).qtd,5);assert.equal(totals(paid).bruto,5490);
  const sent=mergeOrder(multi,{status:"shipped"},seller,paid);
  assert.equal(sent.linhas.length,2);assert.ok(sent.linhas.every(l=>l.situacao==="Enviado"));
  for (const order_items of [multi.order_items,multi.order_items.slice(0,1)]) {
    const cancelled=mergeOrder({...multi,order_items,status:"cancelled"},null,seller,sent);
    assert.equal(cancelled.linhas.length,2);assert.ok(cancelled.linhas.every(l=>l.cancelado&&l.liquido===null));
    assert.equal(totals(cancelled).qtd,0);assert.equal(totals(cancelled).bruto,0);
    assert.deepEqual(mergeOrder({...multi,order_items,status:"cancelled"},null,seller,cancelled),cancelled);
  }
});
test("uma linha agregada importada não se divide nem perde os valores históricos",()=>{
  const old=mergeOrder(fixture,null,seller);
  old.linhas[0]={...old.linhas[0],qtd:5,bruto:5490,liquido:4700};
  const kept=mergeOrder(multi,{status:"shipped"},seller,old);
  assert.equal(kept.linhas.length,1);assert.equal(kept.linhas[0].qtd,5);
  assert.equal(kept.linhas[0].bruto,5490);assert.equal(kept.linhas[0].liquido,4700);
  const cancelled=mergeOrder({...multi,status:"cancelled"},null,seller,kept);
  assert.equal(cancelled.linhas.length,1);assert.equal(cancelled.linhas[0].liquido,null);
  assert.equal(totals(cancelled).qtd,0);assert.equal(totals(cancelled).bruto,0);
});
