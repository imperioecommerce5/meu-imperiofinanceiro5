import {finish,base} from "../server/meli-runtime.js";
export default async function handler(req:any,res:any){
  res.setHeader("Cache-Control","no-store");res.setHeader("Referrer-Policy","no-referrer");
  const {state,code}=req.query??{};
  if(req.method!=="GET"||typeof state!=="string"||typeof code!=="string")return res.redirect(303,base+"/?ml=pendente#mercado");
  try{await finish(state,code);return res.redirect(303,base+"/?ml=conectado#mercado");}
  catch{return res.redirect(303,base+"/?ml=pendente#mercado");}
}
