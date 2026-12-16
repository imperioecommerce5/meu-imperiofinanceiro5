import {createHash} from "node:crypto";
import {juntarHistorico,type HistoricoML,type LinhaML} from "../src/mercado/historico.js";
const tz=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"});
const status:Record<string,string>={confirmed:"Confirmado",payment_required:"Aguardando pagamento",payment_in_process:"Pagamento em processamento",paid:"Pago",partially_paid:"Parcialmente pago",partially_refunded:"Reembolso parcial",pending_cancel:"Cancelamento em análise",cancelled:"Cancelado"};
const shipping:Record<string,string>={pending:"Envio pendente",ready_to_ship:"Pronto para enviar",shipped:"Enviado",delivered:"Entregue",not_delivered:"Não entregue"};
export const opaqueId=(seed:string)=>BigInt("0x"+createHash("sha256").update("historico-ml-2026|"+seed).digest("hex").slice(0,20)).toString().padStart(24,"0");
export const validOrder=(v:unknown)=>typeof v==="string"&&/^\d{6,24}$/.test(v);
export function noticeOrder(body:any, app:string, seller:string){
  if (!body || body.topic!=="orders_v2" || String(body.application_id)!==app || String(body.user_id)!==seller) return null;
  return typeof body.resource==="string"?/^\/orders\/(\d{6,24})$/.exec(body.resource)?.[1]??null:null;
}
export function mergeOrder(order:any, shipment:any, seller:string, current?:HistoricoML){
  const id=String(order?.id??""); const created=new Date(order?.date_created);
  if (!validOrder(id)||String(order?.seller?.id)!==seller || Object.hasOwn(order,"currency_id")&&order.currency_id!=="BRL" || !Number.isFinite(+created)) throw Error("order_invalid");
  const data=tz.format(created), rows=order.order_items;
  if(!Array.isArray(rows)||!rows.length||rows.length>200)throw Error("items_invalid");
  const situacao=status[order.status]??"Pedido registrado";
  const cancelado=order.status==="cancelled";
  const envio=shipping[shipment?.status];
  const modality=shipment?.logistic_type==="fulfillment"?"Full":shipment?.logistic_type==="self_service"?"Flex":shipment?.logistic_type==="drop_off"||shipment?.logistic_type==="xd_drop_off"?"Agência":null;
  const base=opaqueId(id);
  const stored=new Map(current?.linhas.map(row=>[row.id,row]));
  const previous=stored.get(base);
  if(cancelado&&previous){
    // O cancelamento vale para todo o pedido, mesmo se a notificação posterior
    // vier com menos itens. Atualize todas as linhas já gravadas, sem recriá-las.
    const linhas=[{...previous,situacao,cancelado,liquido:null}];
    for(let i=1;i<200;i++){
      const row=stored.get(opaqueId(id+":"+i));
      if(row)linhas.push({...row,situacao,cancelado,liquido:null});
    }
    const dates=linhas.map(row=>row.data).sort();
    return juntarHistorico(current,{origem:"Mercado Livre",de:dates[0],ate:dates[dates.length-1],linhas});
  }
  // Uma linha agregada importada não deve virar várias por inferência.
  // Se a segunda linha já existe, o pedido foi gravado com os itens separados.
  if(previous&&rows.length>1&&!stored.has(opaqueId(id+":1"))){
    const row={...previous,situacao:order.status==="partially_refunded"?situacao:envio??situacao,cancelado,liquido:order.status==="partially_refunded"?null:previous.liquido};
    return juntarHistorico(current,{origem:"Mercado Livre",de:row.data,ate:row.data,linhas:[row]});
  }
  const linhas:LinhaML[]=rows.map((r:any,i:number)=>{
    const key=i===0?base:opaqueId(id+":"+i);
    const old=stored.get(key);
    const qty=r.quantity, price=r.unit_price;
    if(!Number.isSafeInteger(qty)||qty<1||qty>10000||r.currency_id&&r.currency_id!=="BRL")throw Error("line_invalid");
    const rawGross=typeof price==="number"&&Number.isFinite(price)&&price>=0?Math.round(price*100)*qty:null;
    const bruto=["paid","partially_refunded","cancelled"].includes(order.status)?old?.bruto??rawGross:null;
    const item=String(r.item?.id??"");
    if(!/^MLB\d{5,24}$/.test(item))throw Error("item_invalid");
    const attrs=r.item?.variation_attributes;
    const variacao=Array.isArray(attrs)?attrs.map(a=>a?.name&&a?.value_name?`${a.name} : ${a.value_name}`:"").filter(Boolean).join("; ").slice(0,140):"";
    const sku=typeof r.item?.seller_sku==="string"?r.item.seller_sku.trim().slice(0,80):"";
    return {id:key,data,produto:String(r.item?.title??old?.produto??"Produto Mercado Livre").trim().slice(0,180)||"Produto Mercado Livre",
      anuncio:item,qtd:qty,bruto,liquido:cancelado||order.status==="partially_refunded"?null:old?.liquido??null,
      modalidade:modality??old?.modalidade??"Não informado",
      situacao:cancelado||order.status==="partially_refunded"?situacao:envio??situacao,cancelado,
      ...(variacao||old?.variacao?{variacao:variacao||old!.variacao}:{}),...(sku||old?.sku?{sku:sku||old!.sku}:{})};
  });
  return juntarHistorico(current,{origem:"Mercado Livre",de:data,ate:data,linhas});
}
