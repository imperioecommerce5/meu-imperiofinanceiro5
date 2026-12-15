import {createCipheriv,createDecipheriv,randomBytes,createHash,timingSafeEqual,randomUUID} from "node:crypto";
import {cert,getApps,initializeApp} from "firebase-admin/app";
import {getFirestore,FieldValue} from "firebase-admin/firestore";
import {mergeOrder,opaqueId,validOrder} from "./meli-orders.js";
export const base="https://imperioecommerce-mineirador.vercel.app";
export const callback=base+"/api/mercado-livre-callback";
const api="https://api.mercadolibre.com";
type Tokens={access_token:string;refresh_token:string;user_id:string|number;expires_in:number;scope?:string};
type Cached={seller:string;box:string;expires:number;lease?:string;lease_until?:number};
export function config(){
  const app=process.env.MELI_CLIENT_ID?.trim()??"", secret=process.env.MELI_CLIENT_SECRET?.trim()??"";
  const setup=process.env.MELI_SETUP_KEY?.trim()??"", key=Buffer.from(process.env.MELI_ENCRYPTION_KEY?.trim()??"","hex");
  if(!/^\d{6,24}$/.test(app)||!secret||setup.length<24||key.length!==32)throw Error("config_pending");
  return {app,secret,setup,key};
}
export function same(a:string,b:string){const dig=(s:string)=>createHash("sha256").update(s).digest();return timingSafeEqual(dig(a),dig(b));}
export function db(){
  let app=getApps().find(a=>a.name==="meli-read-only");
  if(!app){
    const source=(process.env.FIREBASE_SERVICE_ACCOUNT_JSON||process.env.FIREBASE_SERVICE_ACCOUNT||process.env.FIREBASE_SERVICE||process.env.GOOGLE_SERVICE_ACCOUNT_JSON||"").trim();
    let a:any;try{a=JSON.parse(source);}catch{a=JSON.parse(Buffer.from(source,"base64").toString("utf8"));}
    if(typeof a==="string")a=JSON.parse(a);
    if(a?.project_id!=="imperioecommerce-mineirador"||typeof a.private_key!=="string")throw Error("config_pending");
    a.private_key=a.private_key.replace(/\\n/g,"\n");
    app=initializeApp({credential:cert(a)},"meli-read-only");
  }
  return getFirestore(app);
}
const ref=()=>db().doc("mercado_livre_admin/conexao");
function seal(t:Tokens){const iv=randomBytes(12);const c=createCipheriv("aes-256-gcm",config().key,iv);const ct=Buffer.concat([c.update(JSON.stringify(t)),c.final()]);return Buffer.concat([iv,c.getAuthTag(),ct]).toString("base64");}
function open(data:string):Tokens{const b=Buffer.from(data,"base64"),c=createDecipheriv("aes-256-gcm",config().key,b.subarray(0,12));c.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString());}
async function token(form:Record<string,string>):Promise<Tokens>{
  const {app,secret}=config();
  const r=await fetch(api+"/oauth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body:new URLSearchParams({...form,client_id:app,client_secret:secret}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("oauth_exchange");
  const t=await r.json() as Tokens;
  if(typeof t.access_token!=="string"||!t.access_token||typeof t.refresh_token!=="string"||!t.refresh_token||!validOrder(String(t.user_id))||!Number.isFinite(t.expires_in)||t.expires_in<=60||typeof t.scope!=="string"||!t.scope.split(/\s+/).includes("read")||t.scope.split(/\s+/).some(s=>s==="write"||s.includes(":write")))throw Error("oauth_scope");
  return t;
}
const payload=(t:Tokens)=>({seller:String(t.user_id),box:seal(t),expires:Date.now()+t.expires_in*1000});
export async function start(){
  const {app}=config(), state=randomBytes(32).toString("base64url"), verifier=randomBytes(48).toString("base64url");
  await db().doc("mercado_livre_admin/oauth").set({state,verifier,expires:Date.now()+10*60*1000});
  const u=new URL("https://auth.mercadolivre.com.br/authorization");
  u.search=new URLSearchParams({response_type:"code",client_id:app,redirect_uri:callback,state,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256",scope:"read offline_access"}).toString();
  return u.href;
}
export async function finish(state:string,code:string){
  if(!/^[\w-]{43}$/.test(state)||!code||code.length>512)throw Error("invalid_state");
  const pending=db().doc("mercado_livre_admin/oauth");
  const verifier=await db().runTransaction(async tx=>{
    const o=(await tx.get(pending)).data();
    if(!o||o.expires<Date.now()||!same(o.state,state))throw Error("invalid_state");
    tx.delete(pending);return o.verifier as string;
  });
  const t=await token({grant_type:"authorization_code",code,redirect_uri:callback,code_verifier:verifier});
  const expected=process.env.MELI_SELLER_ID?.trim();
  if(expected&&String(t.user_id)!==expected)throw Error("seller_mismatch");
  await db().runTransaction(async tx=>{
    const old=(await tx.get(ref())).data();
    if(old?.seller&&old.seller!==String(t.user_id))throw Error("seller_mismatch");
    tx.set(ref(),payload(t));
  });
}
export async function connectedSeller(){return (await ref().get()).get("seller") as string|undefined;}
export async function liveStatus(){
  const r=await ref().get();return {connected:r.exists,lastUpdate:r.get("last_update")??null,lastCheck:r.get("last_check")??null};
}
async function credential(){
  const lease=randomUUID(), d=ref();
  const data=await db().runTransaction(async tx=>{
    const x=(await tx.get(d)).data() as Cached|undefined;
    if(!x)throw Error("not_connected");
    if(x.expires>Date.now()+60_000)return {...x,rotate:false};
    if(x.lease_until&&x.lease_until>Date.now())throw Error("refresh_busy");
    tx.update(d,{lease,lease_until:Date.now()+120_000});
    return {...x,rotate:true};
  });
  const t=open(data.box);
  if(!data.rotate)return {token:t.access_token,seller:data.seller};
  const next=await token({grant_type:"refresh_token",refresh_token:t.refresh_token});
  if(String(next.user_id)!==data.seller)throw Error("seller_mismatch");
  await db().runTransaction(async tx=>{
    const snap=await tx.get(d); if(snap.get("lease")!==lease)throw Error("refresh_busy");
    tx.update(d,{...payload(next),lease:FieldValue.delete(),lease_until:FieldValue.delete()});
  });
  return {token:next.access_token,seller:data.seller};
}
async function read(path:string, token:string){
  const r=await fetch(api+path,{method:"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json"},signal:AbortSignal.timeout(6500)});
  if(!r.ok)throw Error("api_read_failed");
  return r.json();
}
export async function enqueue(id:string){
  const task=db().doc("mercado_livre_queue/"+opaqueId(id));
  return db().runTransaction(async tx=>{
    const prev=(await tx.get(task)).data();
    if(prev?.next && prev.next>Date.now())return false;
    tx.set(task,{id,pending:true,next:Date.now()+15_000,updated:Date.now()},{merge:true});return true;
  });
}
export async function processOrder(id:string){
  if(!validOrder(id))throw Error("order_invalid");
  const c=await credential(), order=await read("/orders/"+id,c.token);
  if(String(order?.id)!==id||String(order?.seller?.id)!==c.seller)throw Error("order_invalid");
  const sid=String(order?.shipping?.id??"");let shipment=null;
  if(validOrder(sid)){try{shipment=await read("/shipments/"+sid,c.token);}catch{/* pedido ainda pode ser registrado */}}
  const d=db(), target=d.doc("imperio_finance/familia_imperio"), task=d.doc("mercado_livre_queue/"+opaqueId(id));
  await d.runTransaction(async tx=>{
    const [snap,item]=await Promise.all([tx.get(target),tx.get(task)]);
    const f=snap.get("financeV2"), current=f?.marketCenter;
    if(!f||f.version!==2||!Number.isSafeInteger(f.revision))throw Error("finance_missing");
    const remote=Date.parse(order.last_updated??order.date_created);
    if(!Number.isFinite(remote))throw Error("order_invalid");
    const old=item.get("seen")??0;
    if(remote>=old){
      const hist=mergeOrder(order,shipment,c.seller,current?.historicoML);
      if(Buffer.byteLength(JSON.stringify({...snap.data(),financeV2:{...f,marketCenter:{...current,historicoML:hist}}}))>840000)throw Error("finance_capacity");
      if(JSON.stringify(hist)!==JSON.stringify(current?.historicoML)) tx.update(target,{"financeV2.marketCenter":{produtos:[],movimentos:[],pedidos:[],estudos:[],...current,historicoML:hist,revision:randomUUID()},"financeV2.revision":f.revision+1});
    }
    tx.set(task,{id,pending:false,next:Date.now()+15_000,seen:Math.max(old,remote)},{merge:true});
    tx.update(ref(),{last_update:new Date().toISOString()});
  });
}
export async function catchUp(){
  const c=await credential();
  const existing=(await ref().get()).get("last_check");
  const ids=new Set<string>(), from=new Date(Date.now()-(existing?3:7)*86400_000).toISOString();
  const pending=await db().collection("mercado_livre_queue").where("pending","==",true).limit(25).get();
  pending.forEach(d=>{if(validOrder(d.get("id")))ids.add(d.get("id"));});
  for(let offset=0;offset<=100;offset+=50){
    const q=new URLSearchParams({seller:c.seller,"order.date_created.from":from,sort:"date_desc",limit:"50",offset:String(offset)});
    const r=await read("/orders/search?"+q,c.token);
    if(!Array.isArray(r.results))throw Error("invalid_search");
    for(const o of r.results){const id=String(o?.id??"");if(validOrder(id))ids.add(id);}
    if(r.results.length<50)break;
  }
  let errors=0;const work=[...ids];for(let i=0;i<work.length;i+=5){
    const a=await Promise.allSettled(work.slice(i,i+5).map(processOrder));errors+=a.filter(x=>x.status==="rejected").length;
  }
  await ref().update({last_check:new Date().toISOString()});
  return {total:work.length,errors};
}
