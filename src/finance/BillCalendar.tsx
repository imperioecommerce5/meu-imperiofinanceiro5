import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Check, Clock, TrendingUp, TrendingDown } from "lucide-react";
import { monthDate, type Entry, type Finance } from "./model";
import { calendarMovementsForMonth, projectAvailable, type CalendarMovement } from "./planning";

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month:"long",year:"numeric",timeZone:"UTC" });
const dateFormat = new Intl.DateTimeFormat("pt-BR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const weekdays=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const kindLabel={income:"Entrada",expense:"Despesa",transfer:"Transferência"};
function stateLabel(item:CalendarMovement,asOf:string) {
  if(item.state==="scheduled") return "Agendado";
  if(item.state==="paid") return item.entry.kind==="expense"?"Pago":"Confirmado";
  return item.entry.kind==="expense"?(item.day<asOf?"Vencido":"Pendente"):"A confirmar";
}
function shortDate(date:string){return new Date(date).toLocaleDateString("pt-BR",{timeZone:"UTC"})}

export function BillCalendar({f,asOf,cash,onChoose,onView,onAdd,projectionAvailable,disabled}:{
  f:Finance;asOf:string;cash:(value:number)=>string;onChoose:(e:Entry)=>void;
  onView:(e:Entry)=>void;onAdd:(date:string,kind:"expense"|"income")=>void;
  projectionAvailable:boolean;disabled?:boolean;
}) {
  const [open,setOpen]=useState(false),[loaded,setLoaded]=useState(false),[offset,setOffset]=useState(0);
  const [selected,setSelected]=useState(asOf);
  const start=monthDate(asOf.slice(0,7)+"-01",offset),month=start.slice(0,7);
  const days=useMemo(()=>{
    const byDate=new Map<string,CalendarMovement[]>();
    if(loaded)for(const item of calendarMovementsForMonth(f,month,asOf)){
      const group=byDate.get(item.day);if(group)group.push(item);else byDate.set(item.day,[item]);
    }
    return byDate;
  },[f,month,loaded,asOf]);
  const last=new Date(Date.parse(monthDate(start,1))-86_400_000).getUTCDate();
  const chosen=days.get(selected)??[];
  const closed=f.closedMonths.some(m=>selected.slice(0,7)<=m);
  const projection=useMemo(()=>loaded&&projectionAvailable?projectAvailable(f,asOf,selected):null,[loaded,projectionAvailable,f,asOf,selected]);
  function navigate(by:number) {
    const next=monthDate(asOf.slice(0,7)+"-01",offset+by);
    setOffset(n=>n+by);setSelected(next.slice(0,7)===asOf.slice(0,7)?asOf:next);
  }
  return (
    <section className="panel planning-calendar">
      <button type="button" className="calendar-toggle" aria-expanded={open} aria-controls="bill-calendar" onClick={event=>{
        if(!open){
          setLoaded(true);const toggle=event.currentTarget;
          if(toggle.getBoundingClientRect().bottom+400>window.innerHeight)
            toggle.scrollIntoView?.({block:"start",behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
        }
        setOpen(v=>!v);
      }}>
        <CalendarDays size={19}/><strong>Calendário financeiro</strong><ChevronRight size={18} className={open?"turned":""}/>
      </button>
      <div className="bill-reveal" data-open={open} inert={!open} aria-hidden={!open} id="bill-calendar">
        <div className="bill-interior">{loaded&&<>
          <div className="calendar-navigation">
            <button type="button" className="icon-button" aria-label="Mês anterior" onClick={()=>navigate(-1)}><ChevronLeft size={18}/></button>
            <strong aria-live="polite">{monthFormat.format(new Date(start))}</strong>
            <button type="button" className="icon-button" aria-label="Próximo mês" onClick={()=>navigate(1)}><ChevronRight size={18}/></button>
          </div>
          <div className="finance-calendar-legend" aria-label="Legenda"><span><i data-mark="paid"/>Pagos / confirmados</span><span><i data-mark="pending"/>Pendentes</span><span><i data-mark="scheduled"/>Agendados</span><span><i data-mark="late"/>Vencidos</span></div>
          <div className="finance-calendar-detail-grid">
            <div className="bill-days" key={month}>
              {weekdays.map(d=><small key={d}>{d}</small>)}
              {Array.from({length:new Date(start).getUTCDay()},(_,i)=><span key={"space"+i}/>)}
              {Array.from({length:last},(_,i)=>{
                const date=month+"-"+String(i+1).padStart(2,"0"),items=days.get(date)??[];
                const marks=new Set(items.map(item=>item.state==="pending"&&item.entry.kind==="expense"&&date<asOf?"late":item.state));
                return <button key={date} type="button" data-has-items={items.length>0} aria-current={date===asOf?"date":undefined} aria-pressed={selected===date}
                   aria-label={`${date.split("-").reverse().join("/")}, ${items.length} movimentação(ões)`} onClick={()=>setSelected(date)}>
                  <span>{i+1}</span>{!!marks.size&&<span className="finance-day-marks" aria-hidden="true">{[...marks].map(mark=><i key={mark} data-mark={mark}/>)}</span>}
                </button>;
              })}
            </div>
            <div className="finance-calendar-detail" aria-label="Movimentações do dia">
              <div className="finance-calendar-detail-title">
                <div><small>SELECIONADO</small><h3>{dateFormat.format(new Date(selected))}</h3></div>
                <span>{chosen.length} {chosen.length===1?"registro":"registros"}</span>
              </div>
              <div className="finance-calendar-actions">
                <button type="button" className="secondary" disabled={disabled||closed} onClick={()=>onAdd(selected,"income")}><Plus size={16}/> Entrada</button>
                <button type="button" className="secondary" disabled={disabled||closed} onClick={()=>onAdd(selected,"expense")}><Plus size={16}/> Gasto</button>
              </div>
              {closed&&<p className="muted">Período fechado. Reabra o mês para registrar movimentações.</p>}
              {chosen.length?<div className="finance-calendar-items">
                {chosen.map(item=>{
                  const e=item.entry,pendingExpense=item.state==="pending"&&e.kind==="expense";
                  return <button key={e.id} type="button" className="finance-calendar-item" onClick={()=>pendingExpense?onChoose(e):onView(e)} disabled={pendingExpense&&disabled} title={pendingExpense?"Registrar pagamento hoje":"Ver movimentação"}>
                    <span className="finance-calendar-item-icon" data-mark={item.state==="pending"&&pendingExpense&&item.day<asOf?"late":item.state}>{item.state==="paid"?<Check size={16}/>:<Clock size={16}/>}</span>
                    <span><strong>{e.description}</strong><small>{kindLabel[e.kind]} · {stateLabel(item,asOf)}{e.dueDate&&e.date!==item.day?" em "+shortDate(e.date):""}</small></span>
                    <span className="finance-calendar-item-value">{cash(e.cents)}<small>{pendingExpense?"Pagar hoje":"Ver"}</small></span><ChevronRight size={15}/>
                  </button>;
                })}
              </div>:<p className="finance-calendar-empty">Nenhuma movimentação cadastrada neste dia.</p>}
            </div>
          </div>
          {selected>=asOf&&<div className="finance-calendar-projection">
            <div><small>SIMULAÇÃO ATÉ {shortDate(selected)}</small>
              <h3>Saldo disponível previsto</h3>
              {projection?<strong data-negative={projection.total<0}>{cash(projection.total)}</strong>:<strong>Indisponível</strong>}
            </div>
            {projection?<div className="finance-projection-breakdown">
              <span>Saldo disponível hoje <b>{cash(projection.available)}</b></span>
              <span><TrendingUp size={14}/> Entradas e transferências programadas <b>{cash(projection.scheduledIn)}</b></span>
              <span><TrendingDown size={14}/> Saídas e transferências programadas <b>{cash(projection.scheduledOut)}</b></span>
              <span>Contas pendentes cadastradas (inclui vencidas) <b>{cash(projection.commitments)}</b></span>
              <p>Estimativa pelos lançamentos confirmados e compromissos cadastrados, sem reservas. Não altera o saldo real nem garante o pagamento em cada pote.{projection.scheduledCount===0?" Não há compromissos ou movimentações disponíveis para esta previsão até a data; isso não significa ausência de gastos.":""}</p>
            </div>:<p className="muted">A previsão depende de dados sincronizados e do planejamento configurado. Atualize antes de decidir.</p>}
          </div>}
        </>}</div>
      </div>
    </section>
  );
}
