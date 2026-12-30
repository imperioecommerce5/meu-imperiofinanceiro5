import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import { randomUUID } from "node:crypto";
import { empty } from "../src/finance/model";

const html = fs.readFileSync("index.html","utf8");
const css = fs.readFileSync("src/finance/opening.css","utf8");
test("abertura: primeira pintura e React compartilham o estilo, sem tempo mínimo",()=>{
  assert.ok(html.includes("<style>"+css+"</style>"));
  assert.match(html,/role="status"[^>]*>Preparando suas finanças…/);
  assert.match(css,/imp-opening-enter 680ms/);
  assert.match(css,/imp-opening-sweep 1\.4s/);
  assert.match(css,/prefers-reduced-motion:no-preference/);
  assert.doesNotMatch(fs.readFileSync("src/finance/FinanceOpening.tsx","utf8"),/setTimeout|setInterval|requestAnimationFrame/);
});
const mocks: Record<string,string> = {
  "firebase/app": "export function initializeApp(){return {}};",
  "firebase/auth": "export const browserSessionPersistence={}; export const setPersistence=async()=>{}; export const signInWithCustomToken=async()=>{}; export const signOut=async()=>{};export const getAuth=()=>({});",
  "firebase/firestore": `
    export const getFirestore=()=>({});
    export const doc=(...x)=>x;
    export function onSnapshot(ref,options,success,failure){
      const channel={success,failure};window.__snapshot=channel;
      return ()=>{if(window.__snapshot===channel)window.__snapshot=null};
    }
    export const runTransaction=()=>{throw new Error("Test forbids remote writes")};
    export const getDocs=async()=>({docs:[],empty:true});
    export const collection=doc,query=doc,orderBy=doc,limit=doc,serverTimestamp=()=>null;
  `,
};
let code: string;
async function fixture(delayAuth: boolean) {
  if (!code) {
    const bundle = await build({
      entryPoints:["src/main.tsx"], bundle:true, write:false, format:"iife",
      loader:{".css":"empty"},
      define:{"process.env.NODE_ENV":'"production"'},
      plugins:[{
        name:"firebase-local-test-double",
        setup(b) {
          b.onResolve({filter:/^firebase\/(app|auth|firestore)$/},args=>({path:args.path,namespace:"mockfirebase"}));
          b.onLoad({filter:/.*/,namespace:"mockfirebase"},args=>({contents:mocks[args.path],loader:"js"}));
        },
      }],
    });
    code=bundle.outputFiles[0].text;
  }
  const dom = new JSDOM(html.replace(/<script type="module"[^>]*><\/script>/g,""),{
    url:"https://test.invalid/",runScripts:"dangerously",pretendToBeVisual:true,
  });
  const win = dom.window as any;
  win.structuredClone=structuredClone;
  win.crypto.randomUUID=randomUUID;
  win.scrollTo=()=>{};
  win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  let completeAuth: (()=>void) | undefined;
  win.fetch=()=>new Promise(resolve=>{
    const complete=()=>resolve({ok:true,headers:{get:()=>"application/json"},json:async()=>({token:"test-only"})});
    if(delayAuth)completeAuth=complete;else complete();
  });
  win.localStorage.setItem("imperio_appearance_v1_voce","original-light");
  const data=empty();data.configured=true;
  // No transactions, no real network: app uses its real readiness hook against this local observer.
  win.eval(code);
  async function until(fn:()=>unknown, label:string) {
    for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,8));}
    throw Error("Não apareceu: "+label);
  }
  await until(()=>win.document.querySelector('[aria-label="Entrar como Rhuan"]'),"escolha de perfil");
  const start = ()=>win.document.querySelector('[aria-label="Entrar como Rhuan"]').click();
  const snapshot = ()=>win.__snapshot;
  const finish = ()=>{
    const channel=snapshot();
    assert.ok(channel);
    channel.success({metadata:{fromCache:false,hasPendingWrites:false},exists:()=>true,data:()=>({financeV2:data})});
  };
  return {dom,win,until,start,snapshot,finish,completeAuth:()=>completeAuth?.()};
}

test("abertura: sincronização imediata entrega a home sem manter o overlay", async()=>{
  const f=await fixture(false);
  try{
    f.start();
    await f.until(f.snapshot,"início da hidratação");
    f.finish();
    await f.until(()=>f.win.document.querySelector(".finance-app"),"home disponível");
    assert.equal(f.win.document.querySelector(".imp-opening"),null);
  }finally{f.dom.window.close()}
});

test("abertura: autenticação e hidratação lentas não exibem dados, erros permitem repetir",async()=>{
  const f=await fixture(true);
  try{
    f.start();
    await f.until(()=>f.win.document.querySelector(".imp-opening [role=status]"),"abertura na autenticação");
    assert.equal(f.win.document.querySelector(".imp-opening").style.getPropertyValue("--opening-bg"),"#f5f6f3");
    assert.equal(f.win.document.querySelector(".finance-app"),null);
    f.completeAuth();
    await f.until(f.snapshot,"hidratação lenta");
    assert.ok(f.win.document.querySelector(".imp-opening-track"));
    const initial=f.snapshot();
    assert.equal(f.win.document.querySelector(".profile-picker"),null);
    initial.failure();
    await f.until(()=>f.win.document.querySelector(".imp-opening [role=alert]"),"mensagem de conexão");
    assert.equal(f.win.document.querySelector(".imp-opening-track"),null);
    const retry=f.win.document.querySelector(".imp-opening button");
    assert.equal(retry?.textContent,"Tentar novamente");
    retry.click();
    await f.until(()=>f.snapshot()&&f.snapshot()!==initial,"nova tentativa");
    assert.ok(f.win.document.querySelector(".imp-opening-track"));
    f.finish();
    await f.until(()=>f.win.document.querySelector(".finance-app"),"home após reconexão");
    assert.equal(f.win.document.querySelector(".imp-opening"),null);
  }finally{f.dom.window.close()}
});
