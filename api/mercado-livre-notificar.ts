import {waitUntil} from "@vercel/functions";
import {connectedSeller,config,enqueue,processOrder} from "../server/meli-runtime.js";
import {noticeOrder} from "../server/meli-orders.js";
export default async function handler(req:any,res:any){
  if(req.method!=="POST")return res.status(405).end();
  const raw=req.body;
  if(typeof raw==="string"&&raw.length>5000)return res.status(413).end();
  let body:any;try{body=typeof raw==="string"?JSON.parse(raw):raw;}catch{return res.status(400).end();}
  if(body?.topic!=="orders_v2")return res.status(200).end();
  let c:ReturnType<typeof config>;try{c=config();}catch{return res.status(200).end();}
  if(String(body.application_id)!==c.app||!/^\d{6,24}$/.test(String(body.user_id)))return res.status(200).end();
  waitUntil((async()=>{
    const seller=await connectedSeller();if(!seller)return;
    const id=noticeOrder(body,c.app,seller);if(id&&await enqueue(id))await processOrder(id);
  })().catch(()=>{/* correção diária volta a tentar sem expor payload ou credenciais */}));
  return res.status(200).end();
}
