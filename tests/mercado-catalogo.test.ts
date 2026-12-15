import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicar, vazio, type Produto, type Central } from "../src/mercado/core";
import { lerCatalogoML } from "../src/mercado/catalogoML";
import { consolidarVendas, medirVendas } from "../src/mercado/vendasCentral";

const day="2026-12-15";
const variante={anuncio:"MLB12345",variacao:"001",nomeVariacao:"Cor : Azul",sku:"IMP-001",nome:"Caneca azul",preco:5100};
const outra={...variante,variacao:"002",nomeVariacao:"Cor : Branca",nome:"Caneca branca",sku:"IMP-002"};
const antigo:Produto={id:"local-id",nome:"Caneca azul",sku:"0980",custo:875,preco:1000,local:2,full:1,pos:3,minimo:1,icone:"caixa"};
const venda=(i:number,extra={})=>({id:"1000000"+i,data:day,produto:"Caneca",anuncio:"MLB12345",qtd:2,bruto:10000,liquido:7200,modalidade:"Full",situacao:"Entregue",cancelado:false,...extra});
const fixture=():Central=>({...vazio(),produtos:[antigo],historicoML:{origem:"Mercado Livre",de:day,ate:day,
 linhas:[venda(1),venda(2,{variacao:"Cor : Branca",liquido:null}),venda(3),venda(4,{variacao:"Cor : Azul",cancelado:true})]}});

test("atualiza SKU pelo cadastro estável, preserva saldo/custo e não recria produtos",()=>{
 const base=fixture();
 const op={tipo:"catalogoML" as const,catalogo:{produtos:[{...variante,skuAnterior:"0980"},outra],
   variacoesHistoricas:[{id:"10000001",variacao:"Cor : Azul",sku:"0980"}]}};
 const xs=aplicar(base,op,day,"teste");
 assert.deepEqual(xs.produtos.map(p=>[p.id,p.sku,p.custo,p.local,p.full]),[["local-id","IMP-001",875,2,1],["mercado-livre:MLB12345:002","IMP-002",null,0,0]]);
 assert.equal(xs.movimentos.length,0);
 assert.deepEqual(xs.produtos,aplicar(xs,op,day,"teste").produtos);
 assert.equal(base.produtos[0].sku,"0980");
});
test("margem real usa o líquido e quantidade somente quando variante e custo são conhecidos",()=>{
 const xs=aplicar(fixture(),{tipo:"catalogoML",catalogo:{produtos:[{...variante,skuAnterior:"0980"},outra],
   variacoesHistoricas:[{id:"10000001",variacao:"Cor : Azul",sku:"0980"}]}},day,"teste");
 const {vendas}=consolidarVendas(xs);
 assert.deepEqual(vendas.map(v=>v.contribuicao),[5450,null,null,5450]);
 const azul=medirVendas(vendas,day,7,"local-id");
 assert.deepEqual([azul.resultado,azul.qtd,azul.bruto,azul.custosCompletos],[5450,2,10000,true]);
 const y=aplicar(xs,{tipo:"custoProduto",id:"local-id",custo:1000},day,"teste");
 assert.equal(consolidarVendas(y).vendas[0].contribuicao,5200);
 assert.equal(consolidarVendas(aplicar(y,{tipo:"custoProduto",id:"local-id",custo:null},day,"teste")).vendas[0].contribuicao,null);
});
test("não duplica venda ou atualiza por colisão de SKU incerta",()=>{
 assert.throws(()=>lerCatalogoML({produtos:[variante,{...outra,sku:variante.sku}]}),/repetido/);
 assert.throws(()=>aplicar({...vazio(),produtos:[{...antigo,sku:"IMP-001",nome:"Outro"}]},
   {tipo:"catalogoML",catalogo:{produtos:[variante]}},day,"teste"),/outro cadastro/);
});

test("espelhos do anúncio compartilham um cadastro, custo e histórico sem duplicar o SKU",()=>{
 const base=fixture();
 base.historicoML!.linhas=[venda(1),venda(2,{anuncio:"MLB77365"})];
 const item={...variante,variacao:"",skuAnterior:"0980",anunciosAlternativos:["MLB77365"]};
 const op={tipo:"catalogoML" as const,catalogo:{produtos:[item]}};
 const d=aplicar(base,op,day,"teste");
 assert.equal(d.produtos.length,1);
 assert.equal(d.produtos[0].id,"local-id");
 assert.equal(d.produtos[0].local,2);
 assert.deepEqual(consolidarVendas(d).vendas.map(v=>[v.produto,v.contribuicao]),[["local-id",5450],["local-id",5450]]);
 const reaplicado=aplicar(d,{...op,catalogo:{produtos:[{...item,anunciosAlternativos:undefined}]}},day,"teste");
 assert.deepEqual(reaplicado.produtos,d.produtos);
 assert.throws(()=>aplicar(d,{...op,catalogo:{produtos:[{...outra,anuncio:"MLB88999",anunciosAlternativos:["MLB77365"]}]}},day,"teste"),/mais de um cadastro/);
});
