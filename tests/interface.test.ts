import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { JSDOM } from "jsdom";
import { transformSync } from "esbuild";
import { randomUUID } from "node:crypto";
const sleep = () => new Promise((resolve) => setTimeout(resolve, 35));
async function openApp(
  profile: "voce" | "esposa" | null = "voce",
  initial?: object,
) {
  const dom = new JSDOM(
    `<!doctype html><html data-demo="true" ${profile ? `data-demo-profile="${profile}"` : ""}><body><div id="root"></div></body></html>`,
    {
      url: "https://demo.invalid/?demo=1",
      runScripts: "dangerously",
      pretendToBeVisual: true,
    },
  );
  Object.defineProperty(dom.window, "structuredClone", {
    value: structuredClone,
  });
  Object.defineProperty(dom.window.crypto, "randomUUID", { value: randomUUID });
  dom.window.matchMedia = (() => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  })) as any;
  dom.window.confirm = () => true;
  dom.window.URL.createObjectURL = () => "blob:demo";
  dom.window.URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = function () {};
  if (initial)
    dom.window.localStorage.setItem("imperio_demo", JSON.stringify(initial));
  dom.window.scrollTo = () => {};
  const js = fs.readdirSync("dist/assets").find((n) => n.endsWith(".js"))!;
  const code = transformSync(fs.readFileSync("dist/assets/" + js, "utf8"), {
    format: "iife",
    loader: "js",
  }).code;
  dom.window.eval(code);
  // React's initial effect can be delayed when other test workers are busy.
  // Wait for the actual demo entry point, rather than an arbitrary two ticks.
  for(let attempt=0;attempt<100;attempt++){
    await sleep();
    if(profile ? dom.window.document.querySelector(".finance-app") : dom.window.document.querySelector(".profile-picker")) break;
  }
  return dom;
}
function click(dom: JSDOM, text: string) {
  const b = Array.from(dom.window.document.querySelectorAll("button")).find(
    (el) => el.textContent?.trim() === text,
  );
  assert.ok(b, "Botão não encontrado: " + text);
  (b as HTMLElement).click();
}
async function expandMovement(dom: JSDOM, description: string) {
  const movement = Array.from(dom.window.document.querySelectorAll<HTMLButtonElement>(".ledger-v52-row-main"))
    .find(row => row.textContent?.includes(description));
  assert.ok(movement, "Movimentação não encontrada: " + description);
  if (movement.getAttribute("aria-expanded") !== "true") { movement.click(); await sleep(); }
}
function fill(dom: JSDOM, label: string, value: string) {
  const field = Array.from(dom.window.document.querySelectorAll("label"))
    .find((el) => el.querySelector("span")?.textContent === label)
    ?.querySelector("input");
  assert.ok(field, "Campo não encontrado: " + label);
  Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    "value",
  )!.set!.call(field, value);
  field.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
}
test("interface: navegação, aporte, exclusão e restauração com saldos atualizados", async () => {
  const dom = await openApp();
  try {
    assert.match(
      dom.window.document.body.textContent || "",
      /Saldo em conta|SALDO EM CONTA/,
    );
    assert.match(dom.window.document.querySelector(".im-finance .im-cash")!.textContent!, /7\.672,50/);
    click(dom, "Registrar aporte");
    await sleep();
    fill(dom, "Descrição", "Aporte de teste");
    fill(dom, "Valor (R$)", "1000,00");
    await sleep();
    dom.window.document
      .querySelector("form")!
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    const saved = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    assert.equal(
      saved.entries.find((e: any) => e.description === "Aporte de teste").cents,
      100000,
    );
    assert.match(dom.window.document.querySelector(".im-finance .im-cash")!.textContent!, /8\.472,50/);
    click(dom, "Extrato");
    await sleep();
    await expandMovement(dom, "Aporte de teste");
    click(dom, "Excluir");
    await sleep();
    click(dom, "Visão geral");
    await sleep();
    assert.match(dom.window.document.querySelector(".im-finance .im-cash")!.textContent!, /7\.672,50/);
    click(dom, "Desfazer");
    await sleep();
    assert.match(dom.window.document.querySelector(".im-finance .im-cash")!.textContent!, /8\.472,50/);
    click(dom, "Extrato");
    await sleep();
    assert.ok(
      dom.window.document.querySelector('[aria-label="Mês do extrato"]'),
    );
    click(dom, "Contas");
    await sleep();
    click(dom, "Conta recorrente ou parcelada");
    await sleep();
    assert.match(
      dom.window.document.querySelector('[role="dialog"]')?.textContent || "",
      /Primeiro vencimento/,
    );
  } finally {
    dom.window.close();
  }
});
test("interface: configuração inicial pede apenas um aporte e distribui conforme potes", async () => {
  const dom = await openApp();
  try {
    dom.window.localStorage.setItem(
      "imperio_demo",
      JSON.stringify({
        version: 2,
        revision: 0,
        configured: false,
        pots: [],
        entries: [],
        goals: [],
        recurrences: [],
        rules: [],
        closedMonths: [],
        assets: [],
        migrationNotes: [],
      }),
    );
    // A new isolated document avoids stale React state while retaining the explicitly supplied setup fixture.
    const second = new JSDOM(
      '<html data-demo="true" data-demo-profile="voce"><body><div id="root"></div></body></html>',
      {
        url: "https://demo.invalid/?demo=1",
        runScripts: "dangerously",
        pretendToBeVisual: true,
      },
    );
    try {
      Object.defineProperty(second.window, "structuredClone", {
        value: structuredClone,
      });
      Object.defineProperty(second.window.crypto, "randomUUID", {
        value: randomUUID,
      });
      second.window.localStorage.setItem(
        "imperio_demo",
        dom.window.localStorage.getItem("imperio_demo")!,
      );
      const js = fs.readdirSync("dist/assets").find((n) => n.endsWith(".js"))!;
      second.window.eval(
        transformSync(fs.readFileSync("dist/assets/" + js, "utf8"), {
          format: "iife",
        }).code,
      );
      await sleep();
      await sleep();
      click(second, "Configurar planejamento");
      await sleep();
      assert.equal(
        second.window.document.querySelectorAll('input[inputmode="decimal"]')
          .length,
        1,
      );
      assert.doesNotMatch(
        second.window.document.querySelector("form")?.textContent || "",
        /renda mensal/i,
      );
    } finally {
      second.window.close();
    }
  } finally {
    dom.window.close();
  }
});

test("interface: conta recorrente gera pendência, pagamento afeta saldo e transferência preserva saldo em conta", async () => {
  const dom = await openApp();
  try {
    click(dom, "Contas");
    await sleep();
    click(dom, "Conta recorrente ou parcelada");
    await sleep();
    fill(dom, "Nome", "Academia recorrente");
    fill(dom, "Valor de cada parcela (R$)", "100,00");
    await sleep();
    dom.window.document
      .querySelector("form")!
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    let data = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    const bill = data.entries.find(
      (e: any) => e.description === "Academia recorrente",
    );
    assert.equal(bill.status, "pending");
    assert.equal(data.recurrences.length, 1);
    await expandMovement(dom, "Academia recorrente");
    click(dom, "Marcar como pago");
    await sleep();
    click(dom, "Confirmar pagamento");
    await sleep();
    data = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    assert.equal(
      data.entries.find((e: any) => e.id === bill.id).status,
      "paid",
    );
    click(dom, "Potes");
    await sleep();
    click(dom, "Aportar do saldo livre");
    await sleep();
    assert.match(
      dom.window.document.querySelector('[role="dialog"]')?.textContent || "",
      /não altera o saldo em conta/,
    );
  } finally {
    dom.window.close();
  }
});

test("interface: escolha direta entre Rhuan e Anne, sem senha e sem acesso Google", async () => {
  const dom = await openApp(null);
  try {
    assert.match(dom.window.document.body.textContent || "", /Quem está/);
    assert.doesNotMatch(dom.window.document.body.textContent || "", /Google/);
    assert.doesNotMatch(
      dom.window.document.body.textContent || "",
      /Senha numérica/,
    );
    assert.match(dom.window.document.body.textContent || "", /Rhuan/);
    assert.match(dom.window.document.body.textContent || "", /Anne/);
    (
      dom.window.document.querySelector(
        ".profile-picker button:nth-child(2)",
      ) as HTMLElement
    ).click();
    await sleep();
    await sleep();
    assert.match(
      dom.window.document.querySelector(".account-chip")?.textContent || "",
      /Anne/,
    );
    click(dom, "Registrar aporte");
    await sleep();
    fill(dom, "Descrição", "Aporte da Anne");
    fill(dom, "Valor (R$)", "100,00");
    await sleep();
    dom.window.document
      .querySelector("form")!
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    const f = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    assert.equal(
      f.entries.find((e: any) => e.description === "Aporte da Anne").createdBy,
      "esposa",
    );
    click(dom, "Extrato");
    await sleep();
    await expandMovement(dom, "Aporte da Anne");
    assert.match(dom.window.document.querySelector(".ledger-v52-details")!.textContent!, /Registrado por Anne/);
    (
      dom.window.document.querySelector(".sidebar-bottom button") as HTMLElement
    ).click();
    await sleep();
    assert.ok(dom.window.document.querySelector(".profile-picker"));
  } finally {
    dom.window.close();
  }
});

test("interface: edição pela esposa preserva autor original e identifica última alteração", async () => {
  const first = await openApp("voce");
  let data: any;
  try {
    click(first, "Registrar aporte");
    await sleep();
    fill(first, "Descrição", "Aporte compartilhado");
    fill(first, "Valor (R$)", "500,00");
    await sleep();
    first.window.document
      .querySelector("form")!
      .dispatchEvent(
        new first.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    data = JSON.parse(first.window.localStorage.getItem("imperio_demo")!);
  } finally {
    first.window.close();
  }
  const second = await openApp("esposa", data);
  try {
    click(second, "Extrato");
    await sleep();
    await expandMovement(second, "Aporte compartilhado");
    click(second, "Editar");
    await sleep();
    fill(second, "Valor (R$)", "600,00");
    await sleep();
    second.window.document
      .querySelector("form")!
      .dispatchEvent(
        new second.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    const e = JSON.parse(
      second.window.localStorage.getItem("imperio_demo")!,
    ).entries.find((e: any) => e.description === "Aporte compartilhado");
    assert.equal(e.createdBy, "voce");
    assert.equal(e.updatedBy, "esposa");
    assert.match(
      second.window.document.body.textContent || "",
      /Última alteração: Anne/,
    );
  } finally {
    second.window.close();
  }
});

test("interface: porcentagem arrastável respeita orçamento e potes possuem símbolos com volume", async () => {
  const dom = await openApp();
  try {
    click(dom, "Potes");
    await sleep();
    assert.ok(dom.window.document.querySelectorAll(".manage-pots .pot-shortcut img.pot-symbol-3d").length >= 5);
    (
      dom.window.document.querySelector(
        '[aria-label="Editar Supermercado"]',
      ) as HTMLElement
    ).click();
    await sleep();
    const range = dom.window.document.querySelector('input[type="range"]')!;
    Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    )!.set!.call(range, "90");
    range.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    await sleep();
    assert.equal(
      (
        dom.window.document.querySelector(
          '[aria-label="Porcentagem do pote valor"]',
        ) as HTMLInputElement
      ).value,
      "52",
    );
    Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    )!.set!.call(range, "20");
    range.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    await sleep();
    (
      dom.window.document.querySelector(
        '[aria-label="Símbolo Carteira"]',
      ) as HTMLElement
    ).click();
    await sleep();
    dom.window.document
      .querySelector("form")!
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    const f = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    const p = f.pots.find((p: any) => p.id === "supermercado");
    assert.equal(p.value, 20);
    assert.equal(p.icon, "wallet");
  } finally {
    dom.window.close();
  }
});

test("interface: reset guarda cópia, reabre configuração e permite recuperar", async () => {
  const dom = await openApp();
  try {
    click(dom, "Configurações");
    await sleep();
    click(dom, "Resetar e configurar do zero");
    await sleep();
    assert.equal(
      (
        dom.window.document.querySelector(
          'button[type="submit"]',
        ) as HTMLButtonElement
      ).disabled,
      true,
    );
    fill(dom, "Digite REINICIAR para confirmar", "REINICIAR");
    await sleep();
    dom.window.document
      .querySelector("form")!
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    await sleep();
    await sleep();
    const reset = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    assert.equal(reset.configured, false);
    assert.equal(reset.entries.length, 0);
    assert.equal(
      JSON.parse(dom.window.localStorage.getItem("imperio_last_reset")!).entries
        .length,
      3,
    );
    click(dom, "Configurar planejamento");
    await sleep();
    assert.equal(
      dom.window.document.querySelectorAll('input[type="range"]').length,
      0,
    );
    (
      dom.window.document.querySelector('[aria-label="Fechar"]') as HTMLElement
    ).click();
    await sleep();
    click(dom, "Configurações");
    await sleep();
    click(dom, "Recuperar último reset");
    await sleep();
    await sleep();
    const restored = JSON.parse(
      dom.window.localStorage.getItem("imperio_demo")!,
    );
    assert.equal(restored.configured, true);
    assert.equal(restored.entries.length, 3);
  } finally {
    dom.window.close();
  }
});

test("interface: perfil conjunto somente leitura, privacidade e painel de ações", async () => {
  const dom = await openApp();
  try {
    const before = dom.window.localStorage.getItem("imperio_demo");
    (
      dom.window.document.querySelector(
        '[aria-label="Abrir meu perfil financeiro"]',
      ) as HTMLElement
    ).click();
    await sleep();
    assert.match(dom.window.document.body.textContent || "", /Rhuan e Anne/);
    assert.ok(dom.window.document.querySelector(".family-rank"));
    assert.equal(dom.window.localStorage.getItem("imperio_demo"), before);
    (
      dom.window.document.querySelector(
        '[aria-label="Ocultar valores"]',
      ) as HTMLElement
    ).click();
    await sleep();
    assert.equal(dom.window.document.querySelector(".family-bars"), null);
    assert.match(
      dom.window.document.body.textContent || "",
      /Valores e gráfico ocultos/,
    );
    (
      dom.window.document.querySelector(
        '[aria-label="Nova movimentação"]',
      ) as HTMLElement
    ).click();
    await sleep();
    assert.equal(
      dom.window.document.querySelectorAll(".finance-v5-entry-tabs button").length,
      3,
    );
    assert.match(dom.window.document.querySelector('[role="dialog"]')?.textContent || "", /Nova movimentação/);
    (
      dom.window.document.querySelector('[aria-label="Fechar"]') as HTMLElement
    ).click();
    await sleep();
    click(dom, "Visão geral");
    await sleep();
    assert.equal(dom.window.document.querySelector(".family-bars"), null);
    assert.equal(
      dom.window.document.querySelectorAll(".im-stats [data-patrimony]").length,
      2,
    );
    (
      dom.window.document.querySelector(".im-stats [data-patrimony]") as HTMLElement
    ).click();
    await sleep();
    assert.match(
      dom.window.document.querySelector('[role="dialog"]')?.textContent || "",
      /Saldo protegido/,
    );
    assert.equal(dom.window.localStorage.getItem("imperio_demo"), before);
  } finally {
    dom.window.close();
  }
});

test("agenda do Dashboard permite escolher entre duas contas do dia e confirmar só uma", async () => {
  const { empty, entry, today } = await import("../src/finance/model");
  const f = empty();
  f.configured = true;
  const date = today();
  f.entries = [
    entry({ id: "salary", description: "Renda", kind: "income", cents: 50000, date }, []),
    ...["Energia", "Internet"].map((description, i) =>
      entry({ id: String(i), description, kind: "expense", cents: 5000, status: "pending", date }, [])),
  ];
  const dom = await openApp("esposa", f);
  try {
    click(dom, "Calendário financeiro");
    await sleep();
    const d = dom.window.document;
    const day = d.querySelector<HTMLButtonElement>('.bill-days button[aria-current="date"]')!;
    assert.match(day.getAttribute("aria-label")!, /3 movimentação/);
    day.click();
    await sleep();
    assert.equal(d.querySelector('[role="dialog"]'), null);
    const choices = [...d.querySelectorAll<HTMLButtonElement>('.finance-calendar-items button')].filter(b=>b.textContent?.includes("Pagar hoje"));
    assert.equal(choices.length, 2);
    choices[0].click();
    await sleep();
    assert.match(d.querySelector('[role="dialog"]')!.textContent!, /Energia/);
    click(dom, "Confirmar pagamento");
    await sleep();
    const saved = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    assert.equal(saved.entries.find((e: any) => e.id === "0").dueDate, date);
    assert.equal(saved.entries.find((e: any) => e.id === "1").status, "pending");
    assert.match(day.getAttribute("aria-label")!, /3 movimentação/);
    assert.match(d.querySelector(".finance-calendar-items")!.textContent!, /Energia.*Pago/);
    assert.equal([...d.querySelectorAll(".finance-calendar-item")].filter(b=>b.textContent?.includes("Pagar hoje")).length,1);
    assert.ok(d.querySelector('[aria-label="Avisos de contas (1)"]'));
  } finally {
    dom.window.close();
  }
});

test("interface: reserva empresarial não aparece na home e nos potes, mas histórico e saldo seguem intactos", async () => {
  const { empty, entry, today, MARKETPLACE_ID } = await import("../src/finance/model");
  const f = empty();
  f.configured = true;
  f.marketplace.percent = 20;
  f.marketplace.active = true;
  f.entries = [entry({ id: "old-business", date: today(), kind: "income", incomeMode: "direct",
    source: "marketplace:income", destination: MARKETPLACE_ID,
    description: "Reserva empresarial antiga", cents: 20000, allocations:{[MARKETPLACE_ID]:20000} }, f.pots)];
  const dom = await openApp("voce", f);
  try {
    assert.equal(dom.window.document.querySelector(".home-v52-business"), null);
    click(dom, "Potes");
    await sleep();
    assert.equal(dom.window.document.querySelector(".marketplace-allocation-card"), null);
    click(dom, "Extrato");
    await sleep();
    assert.match(dom.window.document.querySelector('[aria-label="Pote do extrato"]')!.textContent!, /Reserva empresarial \(histórico\)/);
    click(dom, "Visão geral");
    await sleep();
    click(dom, "Registrar aporte");
    await sleep();
    fill(dom, "Descrição", "Aporte depois da separação");
    fill(dom, "Valor (R$)", "100,00");
    await sleep();
    dom.window.document.querySelector("form")!.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    await sleep(); await sleep();
    const after = JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    const added = after.entries.find((e: any) => e.description === "Aporte depois da separação");
    assert.ok(added);
    assert.equal(added.allocations.mercado_livre || 0, 0);
    assert.equal(added.policy.some((p: any) => p.id === "mercado_livre"), false);
    for (const e of f.entries) {
      const stored = after.entries.find((r: any) => r.id === e.id);
      assert.equal(stored.cents, e.cents);
      assert.deepEqual(stored.allocations, e.allocations);
      assert.equal(stored.deleted, e.deleted);
    }
  } finally { dom.window.close(); }
});

test("IMP-Finance: pesquisa global sem acentos, atalhos, seleção e confirmação", async () => {
  const dom=await openApp();
  try {
    const {document}=dom.window;
    dom.window.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true,cancelable:true}));
    await sleep();
    const input=document.querySelector<HTMLInputElement>('[aria-label="Pesquisar em todo o financeiro"]')!;
    assert.ok(input);
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,"value")!.set!.call(input,"INTERNET RESIDENCIAL");
    input.dispatchEvent(new dom.window.Event("input",{bubbles:true}));
    await new Promise(r=>setTimeout(r,250));
    const result=Array.from(document.querySelectorAll<HTMLButtonElement>(".imp-search-results button")).find(x=>x.textContent?.includes("Internet residencial"));
    assert.ok(result); result.click(); await sleep();
    assert.match(document.querySelector(".ledger-v52-details")!.textContent!, /Pendente/);
    const reset=Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(x=>x.textContent==="Limpar filtros")!;
    reset.click();await sleep();click(dom,"Selecionar itens");await sleep();
    const checkbox=document.querySelector<HTMLInputElement>('[aria-label="Selecionar Internet residencial"]')!;
    checkbox.click();await sleep();
    let prompts=0; dom.window.confirm=()=>{prompts++;return false};click(dom,"Excluir seleção");await sleep();
    assert.equal(prompts,1);
    assert.match(document.querySelector(".ledger-v52-panel")!.textContent!,/Internet residencial/);
    dom.window.confirm=()=>true;click(dom,"Excluir seleção");await sleep();await sleep();
    const saved=JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
    assert.equal(saved.entries.find((e:any)=>e.id==="demo-bill").deleted,true);
    assert.equal(saved.entries.find((e:any)=>e.id==="demo-income").deleted,false);
  } finally {dom.window.close();}
});
test("IMP-Finance: rascunho recuperável não gera lançamento sem salvar", async ()=>{
  const dom=await openApp();
  try{
    click(dom,"Registrar aporte");await sleep();
    fill(dom,"Descrição","Rascunho de aporte");fill(dom,"Valor (R$)","30,00");await sleep();
    click(dom,"Cancelar");await sleep();
    assert.equal(dom.window.localStorage.getItem("imperio_demo"),null);
    click(dom,"Registrar aporte");await sleep();
    click(dom,"Recuperar");await sleep();
    assert.equal(Array.from(dom.window.document.querySelectorAll<HTMLInputElement>("input")).some(i=>i.value==="Rascunho de aporte"),true);
    assert.equal(dom.window.localStorage.getItem("imperio_demo"),null);
    dom.window.document.querySelector("form")!.dispatchEvent(new dom.window.Event("submit",{bubbles:true,cancelable:true}));
    await sleep();await sleep();
    assert.equal(JSON.parse(dom.window.localStorage.getItem("imperio_demo")!).entries.filter((e:any)=>e.description==="Rascunho de aporte").length,1);
    assert.equal(dom.window.sessionStorage.getItem("imp-finance-draft:demo:voce"),null);
  }finally{dom.window.close();}
});

test("IMP-Finance: filtros avançados ficam recolhidos e não escondem as movimentações", async () => {
  const dom = await openApp();
  try {
    const doc=dom.window.document;
    assert.ok(doc.querySelector(".home-month-summary .im-stats"));
    assert.match(doc.querySelector(".home-month-summary .im-stats")!.textContent || "",/Entradas do mês.*Saídas do mês/);
    assert.equal(doc.querySelector(".finance-app")?.getAttribute("data-appearance"),"original-dark");
    click(dom,"Extrato");await sleep();
    const filters=doc.querySelector<HTMLElement>("#imp-ledger-filter-fields")!;
    const toggle=doc.querySelector<HTMLButtonElement>(".imp-filter-toggle")!;
    assert.equal(filters.hidden,true);
    assert.ok(doc.querySelector(".ledger-v52-row-main"));
    toggle.click();await sleep();assert.equal(filters.hidden,false);
    const status=doc.querySelector<HTMLSelectElement>('[aria-label="Status da movimentação"]')!;
    status.value="pending";status.dispatchEvent(new dom.window.Event("change",{bubbles:true}));await sleep();
    click(dom,"Ver resultados");await sleep();
    assert.equal(filters.hidden,true);
    assert.equal(doc.querySelectorAll(".ledger-v52-row-main").length,1);
    assert.match(doc.querySelector(".ledger-v52-row-main")!.textContent!,/Internet residencial/);
  } finally {dom.window.close();}
});

test("UX: duplo submit síncrono registra uma única movimentação", async()=>{
 const dom=await openApp();
 try {
   click(dom,"Registrar aporte");await sleep();fill(dom,"Descrição","Teste envio único");fill(dom,"Valor (R$)","20,00");await sleep();
   const form=dom.window.document.querySelector("form")!;
   for(let i=0;i<2;i++) form.dispatchEvent(new dom.window.Event("submit",{bubbles:true,cancelable:true}));
   await sleep();await sleep();
   const data=JSON.parse(dom.window.localStorage.getItem("imperio_demo")!);
   assert.equal(data.entries.filter((e:any)=>e.description==="Teste envio único").length,1);
 } finally{dom.window.close();}
});
test("UX: falha simulada de gravação não altera saldo e preserva rascunho",async()=>{
 const dom=await openApp();
 try {
   click(dom,"Registrar aporte");await sleep();fill(dom,"Descrição","Rascunho falha");fill(dom,"Valor (R$)","20,00");await sleep();
   const proto=dom.window.Storage.prototype, original=proto.setItem;
   Object.defineProperty(proto,"setItem",{configurable:true,value:function(key:string,value:string){if(key==="imperio_demo")throw new Error("Falha simulada");return original.call(this,key,value)}});
   dom.window.document.querySelector("form")!.dispatchEvent(new dom.window.Event("submit",{bubbles:true,cancelable:true}));
   await sleep();await sleep();
   assert.equal(dom.window.localStorage.getItem("imperio_demo"),null);
   assert.match(dom.window.document.querySelector(".modal-form")!.textContent!,/Não foi possível salvar nesta demonstração/);
   assert.ok(Array.from(dom.window.document.querySelectorAll<HTMLInputElement>("input")).some(input=>input.value==="Rascunho falha"));
   assert.match(dom.window.sessionStorage.getItem("imp-finance-draft:demo:voce")!,/Rascunho falha/);
   Object.defineProperty(proto,"setItem",{configurable:true,value:original});
   dom.window.document.querySelector("form")!.dispatchEvent(new dom.window.Event("submit",{bubbles:true,cancelable:true}));
   await sleep();await sleep();
   assert.equal(JSON.parse(dom.window.localStorage.getItem("imperio_demo")!).entries.filter((e:any)=>e.description==="Rascunho falha").length,1);
 }finally{dom.window.close()}
});

test("início personalizado é apresentação local, pode ocultar e mover módulos e potes sem movimentar dinheiro", async ()=>{
  const { empty,entry,today }=await import("../src/finance/model");
  const {layoutKey}=await import("../src/finance/homeLayout");
  const f=empty();f.configured=true;f.entries=[entry({id:"balance",kind:"income",description:"Saldo inicial",date:today(),cents:100000},f.pots)];
  const dom=await openApp("voce",f),d=dom.window.document;
  try{
    const before=dom.window.localStorage.getItem("imperio_demo"),key=layoutKey("voce",true);
    const ids=()=>[...d.querySelectorAll<HTMLElement>(".home-pot-tile")].map(el=>el.dataset.reorderId);
    const original=ids();
    click(dom,"Personalizar");await sleep();
    const toggle=d.querySelector<HTMLButtonElement>('[aria-label="Exibir Calendário financeiro"]')!;
    toggle.click();await sleep();
    assert.equal(d.querySelector('[data-home-module="calendar"]'),null);
    const move=d.querySelector<HTMLButtonElement>('[data-reorder-group="pots"] button[aria-label^="Mover"][aria-label$="para frente"]')!;
    move.click();await sleep();
    assert.deepEqual(ids().slice(0,2),[original[1],original[0]]);
    click(dom,"Concluir");await sleep();
    assert.equal(JSON.parse(dom.window.localStorage.getItem(key)!).hidden[0],"calendar");
    assert.equal(d.querySelector(".im-cash")!==null,true);
    assert.equal(d.querySelector(".home-v52-payments")!==null,true);
    assert.equal(dom.window.localStorage.getItem("imperio_demo"),before);
    click(dom,"Personalizar");await sleep();click(dom,"Restaurar padrão");await sleep();click(dom,"Concluir");await sleep();
    assert.deepEqual(ids(),original);assert.ok(d.querySelector('[data-home-module="calendar"]'));
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem(key)!).hidden,[]);
    assert.equal(dom.window.localStorage.getItem("imperio_demo"),before);
  }finally{dom.window.close()}
});

test("interface: Potes replica Início e preserva os atalhos de gerenciamento",async()=>{
  const dom=await openApp();
  try{
    const d=dom.window.document;
    const snapshot=()=>Array.from(d.querySelectorAll<HTMLButtonElement>(".home-pots .pot-shortcut")).map(el=>({
      label:el.getAttribute("aria-label"),caption:el.querySelector(".pot-caption")?.textContent,
      ring:el.querySelector(".shortcut-ring circle:last-child")?.getAttribute("stroke-dasharray"),
      symbol:el.querySelector("img")?.getAttribute("src")
    }));
    const original=snapshot();
    assert.ok(original.length>5);
    assert.ok(d.querySelector(".home-customize-trigger")!.compareDocumentPosition(d.querySelector(".im-scene")!) & 4);
    const initial=dom.window.localStorage.getItem("imperio_demo");
    click(dom,"Potes");await sleep();
    assert.deepEqual(snapshot(),original);
    assert.ok(d.querySelector(".managed-pot-edit"));
    const card=d.querySelector<HTMLButtonElement>(".manage-pots .pot-shortcut:not(.pot-create)")!;
    card.click();await sleep();
    assert.ok(d.querySelector(".pot-detail-v5"));
    assert.equal(dom.window.localStorage.getItem("imperio_demo"),initial);
  }finally{dom.window.close()}
});
