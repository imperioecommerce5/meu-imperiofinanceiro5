import {test} from "node:test";
import assert from "node:assert/strict";
import { mergeOrder, noticeOrder, opaqueId } from "../server/meli-orders";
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
