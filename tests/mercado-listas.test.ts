import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { JSDOM } from "jsdom";

test("Galpão mantém a lista ao acompanhar produtos e Resultados cruza os quatro filtros", async () => {
  const day = "2026-12-15";
  const code = buildSync({
    stdin: {
      loader: "tsx", resolveDir: process.cwd(),
      contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import MarketCenter from "./src/mercado/MarketCenter";
      import { vazio, diasAtras } from "./src/mercado/core";
      const p=(id,nome,pos,custo)=>({id,sku:id,nome,pos,custo,preco:5000,minimo:0,local:3,full:1,icone:"caixa"});
      const pedido=(id,produto,data,canal,status)=>({id,ref:id,produto,data,canal,status,qtd:2,bruto:10000,custo:4000,descontos:1000});
      const d={...vazio(),produtos:[p("IMP-001","Produto recente",0,null),p("IMP-002","Produto antigo",11,1500),p("IMP-003","Produto cancelado",2,1800)],pedidos:[
        pedido("1","IMP-001","${day}","Agência","Liberado"),
        pedido("4","IMP-001",diasAtras("${day}",10),"Agência","Liberado"),
        pedido("2","IMP-002",diasAtras("${day}",9),"Flex","A liberar"),
        pedido("3","IMP-003","${day}","Agência","Cancelado")
      ]};
      function Test() {
        const [stored, set] = useState(d);
        return <MarketCenter stored={stored} demo date="${day}" actor="Teste" reserve={0} status="Salvo"
          saving={false} error="" hidden={false} toggle={()=>{}} back={()=>{}}
          persist={async (_old,next)=>set(next)} />;
      }
      createRoot(document.getElementById("root")).render(<Test/>);
      `
    },
    jsx: "automatic", bundle: true, write: false, format: "iife",
    loader: { ".css": "empty" },
    define: { "process.env.NODE_ENV": '"production"' }
  }).outputFiles[0].text;
  const dom = new JSDOM('<div id="root"></div>', {url:"https://demo.invalid/?demo=1#mercado",runScripts:"dangerously",pretendToBeVisual:true});
  const w = dom.window;
  const doc = w.document;
  w.scrollTo=()=>{};
  Object.defineProperty(w,"structuredClone",{value:structuredClone});
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLCanvasElement.prototype.getContext=(()=>null) as typeof w.HTMLCanvasElement.prototype.getContext;
  const pause=()=>new Promise(resolve=>setTimeout(resolve,45));
  function el<T extends Element>(selector: string): T {
    const result=doc.querySelector<T>(selector); assert.ok(result,"Elemento não encontrado: "+selector); return result;
  }
  async function click(text: string, root: ParentNode=doc) {
    const button=[...root.querySelectorAll("button")].find(b=>b.textContent?.trim()===text||b.getAttribute("aria-label")===text);
    assert.ok(button,"Botão não encontrado: "+text); button.click(); await pause();
  }
  async function select(label: string,value: string) {
    const node=el<HTMLSelectElement>(`select[aria-label="${label}"]`);
    node.value=value; node.dispatchEvent(new w.Event("change",{bubbles:true})); await pause();
  }
  const listed=()=>[...doc.querySelectorAll(".result-products tbody tr td:first-child b")].map(n=>n.textContent);
  function faturamento(nome: string) {
    const headers=[...doc.querySelectorAll(".result-products thead th")].map(x=>x.textContent);
    const ix=headers.indexOf("Faturamento");
    assert.ok(ix>=0);
    const row=[...doc.querySelectorAll<HTMLTableRowElement>(".result-products tbody tr")]
      .find(r=>r.cells[0].querySelector("b")?.textContent===nome);
    assert.ok(row);
    return row.cells[ix].textContent?.replace(/\s+/g," ");
  }
  try {
    w.eval(code); await pause();
    assert.equal(el("h1").textContent,"Visão geral");
    const overview=el(".m-overview");
    assert.match(overview.textContent!,/FaturamentoR\$\s*100,00/);
    assert.match(overview.textContent!,/No galpão12 un\./);
    assert.equal(overview.querySelectorAll(".sales-bars > div").length,7);
    await click("14d",overview);
    assert.match(overview.textContent!,/FaturamentoR\$\s*300,00/);
    assert.equal(overview.querySelectorAll(".sales-bars > div").length,14);
    await click("Abrir galpão",overview);
    const stock=el(".m-stock-list");
    assert.equal(stock.querySelectorAll(".m-stock-row").length,3);
    await click("Ver estoque e histórico de Produto antigo (IMP-002)",stock);
    assert.match(el(".m-stock-details").textContent!,/Produto antigo/);
    assert.equal(stock.querySelectorAll(".m-stock-row").length,3);
    await click("Editar Produto recente (IMP-001)",stock);
    assert.ok(el('dialog [name="nome"]'));
    el<HTMLButtonElement>('dialog button[aria-label="Fechar"]').click(); await pause();
    await click("Adicionar custo de Produto recente (IMP-001)",stock);
    const field=el<HTMLInputElement>('dialog input[name="custo"]');
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,"value")!.set!.call(field,"22.50");
    field.dispatchEvent(new w.Event("input",{bubbles:true}));
    el("form").dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
    await pause();
    assert.match(stock.textContent!,/Custo: R\$\s*22,50/);
    await click("Filtrar produtos",stock);
    await click("Sem custo",stock);
    assert.match(stock.textContent!,/Nenhum produto encontrado/);
    await click("Pedidos");
    const resumo = () => el(".m-order-list").textContent!;
    await select("Situação do pedido","Cancelado");
    assert.match(resumo(),/Produto cancelado/);
    assert.doesNotMatch(resumo(),/Produto recente/);
    await select("Situação do pedido","Entregue");
    assert.match(resumo(),/Nenhum pedido/);
    await select("Situação do pedido","Sem rastreio");
    await select("Repasse","A liberar");
    assert.match(resumo(),/Produto antigo/);
    assert.doesNotMatch(resumo(),/Produto recente/);
    await click("Limpar filtros");
    assert.match(resumo(),/Produto recente/);
    await click("Resultados");
    assert.deepEqual(listed(),["Produto recente"]);
    assert.equal(faturamento("Produto recente"),"R$ 100,00");
    await select("Período","14");
    assert.equal(faturamento("Produto recente"),"R$ 200,00");
    assert.deepEqual(listed().sort(),["Produto antigo","Produto recente"]);
    await select("Envio","Flex");
    assert.deepEqual(listed(),["Produto antigo"]);
    assert.equal(faturamento("Produto antigo"),"R$ 100,00");
    await select("Repasse","Liberado");
    assert.deepEqual(listed(),[]);
    await select("Repasse","A liberar");
    assert.deepEqual(listed(),["Produto antigo"]);
    await select("Produto","IMP-001");
    assert.deepEqual(listed(),[]);
    await click("Limpar filtros");
    assert.deepEqual(listed(),["Produto recente"]);
  } finally { w.close(); }
});
