import type { Central, Produto } from "./core";

type Anuncio = { anuncio:string; variacao:string; nomeVariacao?:string; skuAnterior?:string; anunciosAlternativos?:string[] };
export type IdentidadeML = Anuncio;
export type ProdutoCatalogoML = Anuncio & { sku:string; nome:string; preco:number };
export type VariacaoHistoricaML = { id:string; variacao:string; sku:string };
export type CatalogoML = { produtos:ProdutoCatalogoML[]; variacoesHistoricas?:VariacaoHistoricaML[] };

const norm = (v:string) => v.trim().toLocaleLowerCase("pt-BR");
export const anuncioML = (v:string) => v.trim().toUpperCase().replace(/^MLB[ -]?/, "MLB");
export const anunciosML = (v:IdentidadeML) => [v.anuncio,...(v.anunciosAlternativos??[])].map(anuncioML);
export const identidadeML = ({anuncio,variacao}:IdentidadeML) => anuncioML(anuncio)+":"+variacao.trim();
const campo = (v:unknown,n:number) => typeof v==="string" && v.trim().length<=n;
export function lerCatalogoML(input:unknown):CatalogoML {
  const x = input as CatalogoML | null;
  if(!x || !Array.isArray(x.produtos) || !x.produtos.length || x.produtos.length>700) throw Error("O catálogo precisa ter de 1 a 700 produtos.");
  const ids=new Set<string>(), skus=new Set<string>();
  const produtos=x.produtos.map(r=>{
    if(!r || !campo(r.anuncio,30) || !/^MLB\d{5,25}$/.test(anuncioML(r.anuncio)) ||
      !campo(r.variacao,40) || r.variacao!==r.variacao.trim() ||
      (r.nomeVariacao!==undefined&&!campo(r.nomeVariacao,140)) ||
      (r.skuAnterior!==undefined&&!campo(r.skuAnterior,80)) ||
      !campo(r.sku,40) || !/^IMP-\d{3,8}$/.test(r.sku) ||
      !campo(r.nome,180) || !r.nome.trim() ||
      !Number.isSafeInteger(r.preco) || r.preco<=0 || r.preco>1e12) throw Error("Confira o ID do anúncio, SKU, nome e preço em centavos.");
    const key=identidadeML(r);
    let alternativos:string[]|undefined;
    if(r.anunciosAlternativos!==undefined){
      if(!Array.isArray(r.anunciosAlternativos)||r.anunciosAlternativos.length>20||
        r.anunciosAlternativos.some(v=>!campo(v,30)||!/^MLB\d{5,25}$/.test(anuncioML(v))))
        throw Error("Confira os IDs dos anúncios alternativos.");
      alternativos=[...new Set(r.anunciosAlternativos.map(anuncioML))].filter(a=>a!==anuncioML(r.anuncio));
    }
    if(ids.has(key)||skus.has(r.sku)) throw Error("O arquivo tem anúncio/variação ou SKU repetido.");
    ids.add(key);skus.add(r.sku);
    return {anuncio:anuncioML(r.anuncio),variacao:r.variacao,sku:r.sku,nome:r.nome.trim(),preco:r.preco,
      ...(r.nomeVariacao?.trim()?{nomeVariacao:r.nomeVariacao.trim()}:{}),
      ...(r.skuAnterior?.trim()?{skuAnterior:r.skuAnterior.trim()}:{}),
      ...(alternativos?{anunciosAlternativos:alternativos}:{}),
    };
  });
  const meta=x.variacoesHistoricas;
  if(meta!==undefined&&(!Array.isArray(meta)||meta.length>3000)) throw Error("Lista de variações históricas inválida.");
  const refs=new Set<string>();
  const variacoesHistoricas=meta?.map(m=>{
    if(!m||!campo(m.id,30)||!/^[0-9]{8,30}$/.test(m.id)||refs.has(m.id)||!campo(m.variacao,140)||!campo(m.sku,80))
      throw Error("Há uma referência de variação histórica inválida ou repetida.");
    refs.add(m.id);
    return {id:m.id,variacao:m.variacao.trim(),sku:m.sku.trim()};
  });
  return {produtos,...(variacoesHistoricas?.length?{variacoesHistoricas}:{})};
}

export function cadastrarCatalogo(d:Central,lote:CatalogoML) {
  const {produtos,variacoesHistoricas}=lerCatalogoML(lote);
  validarAnunciosML(d.produtos);
  const chaves=new Map(d.produtos.flatMap(p=>p.mercadoLivre?anunciosML(p.mercadoLivre).map(id=>[id+":"+p.mercadoLivre!.variacao,p] as const):[]));
  const anteriores=new Map(d.produtos.map(p=>[norm(p.sku),p]));
  const pendentes=new Map<Produto,ProdutoCatalogoML>(), novos:ProdutoCatalogoML[]=[];
  for(const item of produtos){
    const a=chaves.get(identidadeML(item)), b=item.skuAnterior&&anteriores.get(norm(item.skuAnterior));
    // Um SKU antigo pode ter sido reatribuído num lote anterior. A identidade externa prevalece.
    const anterior=a || (b && !b.mercadoLivre ? b : undefined);
    const onde=anteriores.get(norm(item.sku));
    const mesmoSku=onde&& !onde.mercadoLivre&& norm(onde.nome)===norm(item.nome)?onde:undefined;
    const p=anterior||mesmoSku;
    if(!p){novos.push(item);continue;}
    if(pendentes.has(p)) throw Error("Dois anúncios tentaram atualizar o mesmo cadastro. Confira os SKUs anteriores.");
    pendentes.set(p,item);
  }
  for(const item of produtos){
    const conflito=anteriores.get(norm(item.sku));
    if(conflito&&!pendentes.has(conflito)) throw Error(`O SKU ${item.sku} já está em outro cadastro. Nenhum produto foi alterado.`);
  }
  const info=(v:ProdutoCatalogoML,antes?:IdentidadeML):IdentidadeML=>{
    const oldIds=antes?anunciosML(antes):[];
    const anuncio=antes?.anuncio??v.anuncio;
    const alternativos=[...new Set([...oldIds,...anunciosML(v)])].filter(a=>a!==anuncio);
    const nomeVariacao=v.nomeVariacao??antes?.nomeVariacao, skuAnterior=v.skuAnterior??antes?.skuAnterior;
    return {anuncio,variacao:v.variacao,...(alternativos.length?{anunciosAlternativos:alternativos}:{}),
      ...(nomeVariacao?{nomeVariacao}:{}),...(skuAnterior?{skuAnterior}:{})};
  };
  for(const [p,v] of pendentes){
    p.sku=v.sku;p.preco=v.preco;p.mercadoLivre=info(v,p.mercadoLivre);
  }
  const posicoes=new Set(d.produtos.map(p=>p.pos));let pos=0;
  for(const v of novos){
    while(posicoes.has(pos))pos++;
    d.produtos.push({id:"mercado-livre:"+identidadeML(v),nome:v.nome,sku:v.sku,custo:null,preco:v.preco,
      local:0,full:0,minimo:0,icone:"caixa",pos,mercadoLivre:info(v)});
    posicoes.add(pos++);
  }
  validarAnunciosML(d.produtos);
  if(variacoesHistoricas&&d.historicoML){
    const refs=new Map(variacoesHistoricas.map(v=>[v.id,v]));
    d.historicoML.linhas=d.historicoML.linhas.map(l=>{
      const v=refs.get(l.id);
      return v?{...l,...(v.variacao?{variacao:v.variacao}:{}),...(v.sku?{sku:v.sku}:{})}:l;
    });
  }
}

export function validarAnunciosML(produtos:Produto[]){
  const primarios=new Set(produtos.flatMap(p=>p.mercadoLivre?[anuncioML(p.mercadoLivre.anuncio)]:[]));
  const aliases=new Set<string>();
  for(const p of produtos){
    const alternativos=p.mercadoLivre?.anunciosAlternativos;
    if(alternativos===undefined)continue;
    if(!Array.isArray(alternativos)||alternativos.length>20)throw Error("Lista de anúncios alternativos inválida.");
    for(const a of alternativos){
      if(typeof a!=="string"||!/^MLB\d{5,25}$/.test(anuncioML(a))||primarios.has(anuncioML(a))||aliases.has(anuncioML(a)))
        throw Error("Um anúncio alternativo não pode pertencer a mais de um cadastro.");
      aliases.add(anuncioML(a));
    }
  }
}

const opcoes = (texto:string)=>texto.split("|").map(x=>x.split(/\s*:\s*/).at(-1)!)
  .map(v=>norm(v).replace(/\s+/g," ")).filter(Boolean).sort().join("|");
export function acharCadastroML(porAnuncio:Map<string,Produto[]>, anuncio:string, variacao?:string, sku?:string):Produto|undefined {
  const lista=porAnuncio.get(anuncioML(anuncio))??[];
  if(lista.length===1&&!lista[0].mercadoLivre?.variacao) return lista[0];
  if(sku?.trim()){
    const matches=lista.filter(p=>[p.sku,p.mercadoLivre?.skuAnterior].some(x=>x&&norm(x)===norm(sku)));
    if(matches.length===1)return matches[0];
  }
  if(variacao?.trim()){
    const matches=lista.filter(p=>p.mercadoLivre?.nomeVariacao&&opcoes(p.mercadoLivre.nomeVariacao)===opcoes(variacao));
    if(matches.length===1)return matches[0];
  }
}
