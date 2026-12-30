import { useEffect, useRef, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowDown, ArrowUp, Check, GripVertical, Eye, EyeOff, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { homeModuleLabels, moveItem, type HomeLayout, type HomeModule } from "./homeLayout";

type Group="modules"|"pots";
export function ReorderControls({group,id,label,items,onMove}:{
  group:Group;id:string;label:string;items:string[];onMove:(id:string,target:string)=>void
}) {
  const drag=useRef<{pointer:number;x:number;y:number;target:HTMLElement|null;moved:boolean}|null>(null);
  const index=items.indexOf(id);
  function clear() {
    drag.current?.target?.removeAttribute("data-drop-preview");
    drag.current=null;
  }
  useEffect(()=>clear,[]);
  function getTarget(e: PointerEvent<HTMLButtonElement>) {
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-reorder-group][data-reorder-id]");
    return el?.dataset.reorderGroup===group && items.includes(el.dataset.reorderId||"") && el.dataset.reorderId!==id ? el : null;
  }
  return (
    <div className="home-reorder-controls">
      <button type="button" className="home-reorder-grip" aria-label={`Arrastar ${label}`} title={`Arrastar ${label}`}
        onPointerDown={e=>{
          if(e.button!==0)return;
          e.preventDefault();e.currentTarget.focus({preventScroll:true});clear();
          drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,target:null,moved:false};
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={e=>{
          const d=drag.current;if(!d || d.pointer!==e.pointerId)return;
          if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>6)d.moved=true;
          if(!d.moved)return;
          const target=getTarget(e);
          if(d.target!==target){d.target?.removeAttribute("data-drop-preview");target?.setAttribute("data-drop-preview","true");d.target=target}
        }}
        onPointerUp={e=>{
          const d=drag.current;if(!d || d.pointer!==e.pointerId)return;
          const target=d.moved?getTarget(e):null;clear();
          if(target?.dataset.reorderId)onMove(id,target.dataset.reorderId);
        }}
        onPointerCancel={clear} onLostPointerCapture={clear}
      ><GripVertical size={18}/></button>
      <button type="button" aria-label={`Mover ${label} para trás`} title="Mover para trás"
        disabled={index<=0} onClick={()=>onMove(id,items[index-1])}>{group==="pots"?<ArrowLeft size={16}/>:<ArrowUp size={16}/>}</button>
      <button type="button" aria-label={`Mover ${label} para frente`} title="Mover para frente"
        disabled={index<0||index>=items.length-1} onClick={()=>onMove(id,items[index+1])}>{group==="pots"?<ArrowRight size={16}/>:<ArrowDown size={16}/>}</button>
    </div>
  )
}
export function HomeLayoutEditor({draft,onBegin,onChange,onRestore,onDone,onCancel,notice}:{
  draft:HomeLayout|null;onBegin:()=>void;onChange:(next:HomeLayout)=>void;onRestore:()=>void;onDone:()=>void;onCancel:()=>void;notice:string
}) {
  return (
    <div className="home-customize">
      <div className="home-customize-toolbar">
        {!draft && <button type="button" className="home-customize-trigger" onClick={onBegin}><SlidersHorizontal size={16}/> Personalizar</button>}
        {draft && <div className="home-customize-title"><strong>Personalizar início</strong><small>Somente neste dispositivo e perfil</small></div>}
        {draft && <button type="button" className="home-customize-restore" onClick={onRestore}><RotateCcw size={16}/> Restaurar padrão</button>}
        {draft && <button type="button" className="home-customize-cancel" aria-label="Cancelar personalização" onClick={onCancel}><X size={17}/><span>Cancelar</span></button>}
        {draft && <button type="button" className="home-customize-done" onClick={onDone}><Check size={16}/> Concluir</button>}
      </div>
      {notice && <p className="home-customize-notice" role="status">{notice}</p>}
      {draft && <div className="home-customize-panel" aria-label="Módulos opcionais do início">
        <p>Arraste pelas alças ou use as setas para reorganizar. O saldo, as contas a pagar e os potes são fixos; a ordem dos potes muda apenas a visualização.</p>
        <div className="home-module-editor-list">
          {draft.order.map(id=>{
            const visible=!draft.hidden.includes(id),label=homeModuleLabels[id];
            return <div className="home-module-editor-row" key={id} data-reorder-group="modules" data-reorder-id={id}>
              <ReorderControls group="modules" id={id} label={label} items={draft.order} onMove={(a,b)=>onChange({...draft,order:moveItem(draft.order,a as HomeModule,b as HomeModule)})}/>
              <span>{label}</span>
              <button type="button" className="home-module-toggle" aria-pressed={visible} aria-label={`Exibir ${label}`}
                onClick={()=>onChange({...draft,hidden:visible?[...draft.hidden,id]:draft.hidden.filter(v=>v!==id)})}>
                {visible?<Eye size={17}/>:<EyeOff size={17}/>} <span>{visible?"Visível":"Oculto"}</span>
              </button>
            </div>
          })}
        </div>
      </div>}
    </div>
  )
}
