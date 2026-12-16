import { acharCadastroML, anuncioML, anunciosML } from "./catalogoML";
import { contribuicao, diasAtras, type Central, type Pedido, type Produto } from "./core";

export type VendaCentral = {
  id: string; ref: string; produto: string; data: string; canal: string; qtd: number;
  bruto: number | null; liquido: number | null; contribuicao: number | null;
  status: string; situacaoOriginal?: string; cancelado: boolean; manual?: Pedido;
};
export function consolidarVendas(d: Central) {
  const catalogo = new Map(d.produtos.map(p => [p.id,{id:p.id,nome:p.nome,sku:p.sku,estoque:p}]));
  const normalize = (s: string) => s.trim().toLocaleLowerCase("pt-BR");
  const porAnuncio = new Map<string,Produto[]>();
  for(const p of d.produtos) if(p.mercadoLivre){
    for(const a of anunciosML(p.mercadoLivre)){ const v=porAnuncio.get(a)??[];v.push(p);porAnuncio.set(a,v); }
  }
  const porNome = new Map<string,{id:string;nome:string;sku:string;estoque:Central["produtos"][number]} | undefined>();
  for (const p of catalogo.values()) {
    const k = normalize(p.nome);
    porNome.set(k, porNome.has(k) ? undefined : p);
  }
  const produtos = new Map<string, {id:string;nome:string;sku:string;estoque?:Central["produtos"][number]}>(catalogo);
  const canal = (s: string) => /full/i.test(s) ? "Full" : /flex/i.test(s) ? "Flex" :
    /correios|pontos de envio|ag[eê]ncia/i.test(s) ? "Agência" : s;
  const vendas: VendaCentral[] = d.pedidos.map(p => ({
    ...p, liquido:p.bruto-p.descontos, contribuicao:contribuicao(p), manual:p,cancelado:p.status==="Cancelado"
  }));
  for (const r of d.historicoML?.linhas ?? []) {
    if (d.pedidos.some(p=>p.ref===r.id || p.id===r.id)) continue;
    const nome = normalize(r.produto);
    const vinculado=acharCadastroML(porAnuncio,r.anuncio,r.variacao,r.sku);
    const modoLegado=porAnuncio.has(anuncioML(r.anuncio))?undefined:porNome.get(nome);
    const produto = vinculado?.id ?? modoLegado?.id ?? ("ml:" + (r.anuncio || nome));
    const custo=vinculado?.custo ?? null;
    if (!produtos.has(produto)) produtos.set(produto,{id:produto,nome:r.produto,sku:r.anuncio});
    vendas.push({id:"ml:"+r.id,ref:"ML "+r.id.slice(-8),produto,data:r.data,canal:canal(r.modalidade),qtd:r.qtd,
      bruto:r.bruto,liquido:r.liquido,contribuicao:custo!==null&&r.liquido!==null ? r.liquido-r.qtd*custo : null,status:r.cancelado?"Cancelado":r.situacao,situacaoOriginal:r.situacao,cancelado:r.cancelado});
  }
  return {produtos,vendas};
}
export function medirVendas(vendas: VendaCentral[], dia: string, janela: number, produto?: string) {
  const inicio = diasAtras(dia,janela-1);
  const volumes = Array.from({length:janela},(_,i)=>({data:diasAtras(inicio,-i),qtd:0}));
  const porData = new Map(volumes.map(v=>[v.data,v]));
  const lista = vendas.filter(v=>!v.cancelado && !["Aguardando pagamento","Pagamento em processamento","Parcialmente pago"].includes(v.status) && v.data>=inicio && v.data<=dia && (!produto||v.produto===produto));
  let bruto=0,resultado=0,qtd=0,pendente=0,liberado=0,liquido=0,custosCompletos=true,brutosCompletos=true;
  for(const v of lista){
    bruto+=v.bruto??0; brutosCompletos&&=v.bruto!==null;
    resultado+=v.contribuicao??0; custosCompletos&&=v.contribuicao!==null;
    qtd+=v.qtd; liquido+=v.liquido??0;
    if(v.status==="A liberar")pendente+=v.liquido??0;
    if(v.status==="Liberado")liberado+=v.liquido??0;
    porData.get(v.data)!.qtd+=v.qtd;
  }
  return {bruto,resultado,qtd,pendente,liberado,liquido,custosCompletos,brutosCompletos,volumes,
    pedidos:lista.length,meta:volumes.filter(v=>v.qtd>=2).length};
}
