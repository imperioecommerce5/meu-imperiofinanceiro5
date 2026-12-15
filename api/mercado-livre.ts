import {start,config,liveStatus,same,base} from "../server/meli-runtime.js";
const page=(content:string)=>'<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width"><meta charset="utf-8"><title>Conectar Mercado Livre</title><body><main>'+content+'</main></body></html>';
export default async function handler(req:any,res:any){
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Content-Security-Policy","default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader("Referrer-Policy","no-referrer");
  if(req.method==="GET"&&req.query?.status==="1"){
    try{config();return res.status(200).json({configured:true,...await liveStatus()});}
    catch{return res.status(200).json({configured:false,connected:false});}
  }
  if(req.method==="GET"){
    try{config();}catch{return res.status(503).send(page("<h1>Conexão ainda não configurada</h1><p>Seus pedidos e o histórico continuam no app.</p>"));}
    return res.status(200).send(page('<h1>Conectar Mercado Livre</h1><p>Somente leitura de pedidos. Não altera anúncios, preços nem estoque.</p><form method="post"><label>Chave de configuração <input type="password" name="setup" required maxlength="128"></label> <button>Autorizar no Mercado Livre</button></form>'));
  }
  if(req.method!=="POST")return res.status(405).end();
  if(req.headers.origin!==base)return res.status(403).end();
  const body=typeof req.body==="string"&&req.body.length<900?Object.fromEntries(new URLSearchParams(req.body)):req.body;
  try{
    const cfg=config(), key=body?.setup;
    if(typeof key!=="string"||key.length>128||!same(key,cfg.setup))return res.status(403).send(page("<p>Chave de configuração inválida.</p>"));
    return res.redirect(303,await start());
  }catch{return res.status(503).send(page("<p>Não foi possível iniciar a autorização.</p>"));}
}
