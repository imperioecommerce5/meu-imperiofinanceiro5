import { useMemo, useState } from "react";
import { Download, Boxes, Wallet, CalendarDays } from "lucide-react";
import { lerHistorico, type HistoricoML } from "./historico";
import { dataBR, Metric, type Cash } from "./ui";

export function HistoricoView({ historico, resultados, cash, saving, importar }: {
  historico?: HistoricoML; resultados:boolean; cash:Cash; saving:boolean; importar:(h:HistoricoML)=>Promise<void>
}) {
  const [de,setDe] = useState(""), [ate,setAte] = useState(""), [produto,setProduto] = useState(""),
    [canal,setCanal] = useState(""), [page,setPage] = useState(0), [preview,setPreview] = useState<HistoricoML>(),
    [erro,setErro] = useState(""), [info,setInfo] = useState("");
  const importacaoLiberada=import.meta.env.VITE_HISTORICO_ML_ENABLED === "true";
  const all=historico?.linhas;
  const rows=useMemo(()=> (all??[]).filter(r=>
    (!de||r.data>=de)&&(!ate||r.data<=ate)&&(!canal||r.modalidade===canal)&&
    (!produto||(r.produto+" "+r.anuncio+" "+r.id).toLocaleLowerCase("pt-BR").includes(produto.trim().toLocaleLowerCase("pt-BR")))
  ).sort((a,b)=>b.data.localeCompare(a.data)),[all,de,ate,canal,produto]);
  const valid=rows.filter(r=>!r.cancelado), gross=valid.filter(r=>r.bruto!==null), withNet=rows.filter(r=>r.liquido!==null);
  const groups = Array.from(rows.reduce((map,r)=>{
    const key = r.anuncio||r.produto, old=map.get(key)??{produto:r.produto,anuncio:r.anuncio,qtd:0,bruto:0,liquido:0,n:0,nb:0,nl:0};
    old.n++; if(!r.cancelado){old.qtd+=r.qtd;if(r.bruto!==null){old.bruto+=r.bruto;old.nb++;}}
    if(r.liquido!==null){old.liquido+=r.liquido;old.nl++;}
    map.set(key,old);return map;
  },new Map<string,{produto:string;anuncio:string;qtd:number;bruto:number;liquido:number;n:number;nb:number;nl:number}>()).values())
  .sort((a,b)=>b.bruto-a.bruto);
  const total=rows.length, maxPage=Math.max(0,Math.ceil(total/30)-1), current=Math.min(page,maxPage);
  async function read(file:File) {
    setErro("");setInfo("");setPreview(undefined);
    try{if(file.size>2_000_000)throw Error("Use um arquivo de histórico de até 2 MB.");
      setPreview(lerHistorico(JSON.parse(await file.text())));
    }catch(e){setErro(e instanceof Error?e.message:"Não consegui ler o arquivo.");}
  }
  return <section className="m-stack">
    <div className="m-card m-brief">
      <h2>Histórico oficial do Mercado Livre</h2>
      <p>Uma consulta separada dos lançamentos manuais. A importação não altera estoque, contas nem anúncios.</p>
      {historico&&<p>Período do relatório: {dataBR(historico.de)} a {dataBR(historico.ate)} · {all?.length??0} linhas de venda. Só aparecem pedidos presentes na exportação.</p>}
      {importacaoLiberada ? <label className="m-btn" style={{display:"inline-flex",gap:8,marginTop:12}}>
        <Download size={17}/> Carregar histórico oficial
        <input aria-label="Selecionar arquivo do histórico oficial" type="file" accept=".json,application/json" hidden disabled={saving}
          onChange={ev=>{const file=ev.target.files?.[0];ev.target.value="";if(file) void read(file);}}/>
      </label> : <p>Importação indisponível até que o acesso ao app esteja protegido.</p>}
      {importacaoLiberada&&preview&&<div className="m-actions" style={{marginTop:8}}><p>{preview.linhas.length} linhas · {dataBR(preview.de)} a {dataBR(preview.ate)}</p>
        <button className="m-btn primary" disabled={saving} onClick={async()=>{
          try{setErro("");await importar(preview);setPreview(undefined);setPage(0);setInfo("Histórico atualizado sem duplicar vendas.");}
          catch(e){setErro(e instanceof Error?e.message:"Não foi possível salvar.");}
        }}>Confirmar importação</button>
        <button className="m-btn" onClick={()=>setPreview(undefined)}>Cancelar</button></div>}
      {erro&&<p className="m-error" role="alert">{erro}</p>}{info&&<p role="status">{info}</p>}
    </div>
    {!!historico&&<>
      <div className="m-row m-toolbar ml-hist-filtros">
        <label>De <input type="date" value={de} onChange={ev=>{setDe(ev.target.value);setPage(0);}}/></label>
        <label>Até <input type="date" value={ate} onChange={ev=>{setAte(ev.target.value);setPage(0);}}/></label>
        <input aria-label="Buscar produto ou venda" placeholder="Buscar produto ou venda" value={produto} onChange={ev=>{setProduto(ev.target.value);setPage(0);}}/>
        <select aria-label="Forma de entrega" value={canal} onChange={ev=>{setCanal(ev.target.value);setPage(0);}}>
          <option value="">Todas as entregas</option>{Array.from(new Set((all??[]).map(r=>r.modalidade))).sort().map(m=><option key={m}>{m}</option>)}
        </select>
      </div>
      {resultados&&<div className="m-metrics">
        <Metric icon={CalendarDays} title="Linhas de venda no relatório" value={String(total)} />
        <Metric icon={Boxes} title="Unidades sem cancelamento identificado" value={String(valid.reduce((s,r)=>s+r.qtd,0))} tone="blue"/>
        <Metric icon={Wallet} title="Bruto de produtos não cancelados" value={cash(gross.length?gross.reduce((s,r)=>s+(r.bruto??0),0):null)} />
        <Metric icon={Wallet} title="Líquido informado (não é repasse)" value={cash(withNet.length?withNet.reduce((s,r)=>s+(r.liquido??0),0):null)} tone="mint"/>
      </div>}
      <p><small>O líquido é o campo Total do Mercado Livre, com ajustes quando informados. Não indica depósito em conta nem lucro. Valores ausentes não entram nas somas.</small></p>
      <div className="m-card m-table">{resultados?
        <table><thead><tr><th>Produto</th><th>Linhas de venda</th><th>Unidades válidas</th><th>Bruto de produtos</th><th>Líquido informado</th></tr></thead><tbody>{groups.map(g=><tr key={g.anuncio||g.produto}>
          <td>{g.produto}</td><td>{g.n}</td><td>{g.qtd}</td><td>{cash(g.nb?g.bruto:null)}</td><td>{cash(g.nl?g.liquido:null)}</td>
        </tr>)}</tbody></table>:
        <table><thead><tr><th>Venda</th><th>Data</th><th>Produto</th><th>Situação no relatório</th><th>Envio</th><th>Un.</th><th>Bruto</th><th>Líquido informado</th></tr></thead><tbody>{rows.slice(current*30,current*30+30).map(r=><tr key={r.id}>
          <td>{r.id}</td><td>{dataBR(r.data)}</td><td>{r.produto}</td><td>{r.situacao}</td><td>{r.modalidade}</td><td>{r.qtd}</td><td>{cash(r.bruto)}</td><td>{cash(r.liquido)}</td>
        </tr>)}</tbody></table>}</div>
      {!resultados&&<div className="m-actions"><button className="m-btn" disabled={!current} onClick={()=>setPage(current-1)}>Anterior</button>
        <span>{current+1} / {maxPage+1}</span><button className="m-btn" disabled={current>=maxPage} onClick={()=>setPage(current+1)}>Próxima</button></div>}
    </>}
  </section>;
}
