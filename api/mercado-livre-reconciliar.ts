import {catchUp,config,connectedSeller,same} from "../server/meli-runtime.js";
export const maxDuration=60;
export default async function handler(req:any,res:any){
  res.setHeader("Cache-Control","no-store"); const secret=process.env.CRON_SECRET;
  if(req.method!=="GET"||!secret||typeof req.headers.authorization!=="string"||!same(req.headers.authorization,`Bearer ${secret}`))return res.status(401).end();
  try{config();}catch{return res.status(200).json({configured:false});}
  try{if(!await connectedSeller())return res.status(200).json({connected:false});return res.status(200).json(await catchUp());}
  catch{return res.status(503).json({error:"reconciliacao_pendente"});}
}
