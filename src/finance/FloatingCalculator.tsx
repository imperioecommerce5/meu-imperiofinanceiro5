import React, {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Calculator, GripHorizontal, Minus} from 'lucide-react';
import {calculatorKey,initialCalculator,localized} from './captureCalculator';
import type {CalcKey} from './captureCalculator';

type Point={x:number;y:number};
type Drag={id:number;x:number;y:number;left:number;top:number;moved:boolean};
const positionKey='ip:capture-calculator:position:v1';
const keys:CalcKey[]=['AC','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','±','0',',','='];
const labels:Partial<Record<CalcKey,string>>={'AC':'Limpar cálculo','⌫':'Apagar último dígito','%':'Porcentagem','÷':'Dividir','×':'Multiplicar','−':'Subtrair','+':'Somar','=':'Resultado','±':'Inverter sinal',',':'Vírgula decimal'};
const load=():Point|null=>{try{const p=JSON.parse(localStorage.getItem(positionKey)||'null');return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:null;}catch{return null;}};
function viewport(){const v=window.visualViewport;return {x:v?.offsetLeft??0,y:v?.offsetTop??0,w:v?.width??window.innerWidth,h:v?.height??window.innerHeight};}
const clamp=(p:Point,w:number,h:number):Point=>{const v=viewport(),m=8;return {x:Math.max(v.x+m,Math.min(p.x,v.x+v.w-w-m)),y:Math.max(v.y+m,Math.min(p.y,v.y+v.h-h-m))};};

export function FloatingCalculator({anchor,suspended=false}:{anchor:React.RefObject<HTMLElement|null>;suspended?:boolean}){
 const [open,setOpen]=useState(false);
 const [calc,setCalc]=useState(initialCalculator);
 const [pos,setPos]=useState<Point|null>(load);
 const [theme,setTheme]=useState<React.CSSProperties>({});
 const box=useRef<HTMLDivElement>(null);const grip=useRef<Drag|null>(null);const latest=useRef<Point|null>(pos);const suppressClick=useRef(false);
 const launcher=useRef<HTMLButtonElement>(null);const minimize=useRef<HTMLButtonElement>(null);
 const update=(p:Point)=>{latest.current=p;setPos(old=>old?.x===p.x&&old?.y===p.y?old:p);};
 useEffect(()=>{const source=anchor.current;if(!source)return;const sync=()=>{const s=getComputedStyle(source);const vars:Record<string,string>={};for(const [key,value] of Object.entries({'--ipc-surface':'--surface','--ipc-soft':'--soft','--ipc-text':'--text','--ipc-muted':'--ip-muted','--ipc-border':'--border','--ipc-accent':'--ip-accent','--ipc-ink':'--ip-ink'})){const v=s.getPropertyValue(value).trim();if(v)vars[key]=v;}setTheme(old=>JSON.stringify(old)===JSON.stringify(vars)?old:vars);};sync();const app=source.closest('.finance-app');const observer=new MutationObserver(sync);if(app)observer.observe(app,{attributes:true,attributeFilter:['class','data-appearance','style']});return()=>observer.disconnect();},[anchor]);
 useLayoutEffect(()=>{
  if(suspended)return;
  const el=box.current;if(!el)return;
  const fit=()=>{const r=el.getBoundingClientRect();const v=viewport();const desired=latest.current??{x:v.x+v.w-r.width-16,y:v.y+v.h-r.height-88};update(clamp(desired,r.width,r.height));};
  fit();window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(fit):null;ro?.observe(el);
  return()=>{window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('scroll',fit);ro?.disconnect();};
 },[open,suspended]);
 useEffect(()=>{if(suspended){grip.current=null;suppressClick.current=false;}},[suspended]);
 const start=(e:React.PointerEvent<HTMLElement>)=>{if(e.button!==0||!e.isPrimary||!box.current)return;const r=box.current.getBoundingClientRect();grip.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};suppressClick.current=false;e.currentTarget.setPointerCapture(e.pointerId);};
 const move=(e:React.PointerEvent<HTMLElement>)=>{const g=grip.current;const el=box.current;if(!g||g.id!==e.pointerId||!el)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.moved&&Math.hypot(dx,dy)<5)return;g.moved=true;update(clamp({x:g.left+dx,y:g.top+dy},el.offsetWidth,el.offsetHeight));};
 const finish=(e:React.PointerEvent<HTMLElement>)=>{const g=grip.current;if(!g||g.id!==e.pointerId)return;suppressClick.current=g.moved;grip.current=null;if(g.moved&&latest.current){try{localStorage.setItem(positionKey,JSON.stringify(latest.current));}catch{/* storage optional */}}};
 const dragProps={onPointerDown:start,onPointerMove:move,onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish};
 const changeOpen=(v:boolean)=>{setOpen(v);requestAnimationFrame(()=>{(v?minimize:launcher).current?.focus({preventScroll:true});});};
 const press=(k:CalcKey)=>setCalc(s=>calculatorKey(s,k));
 const onKey=(e:React.KeyboardEvent)=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'){e.preventDefault();changeOpen(false);return;}if(e.key==='Enter'&&e.target instanceof HTMLButtonElement)return;const map:Record<string,CalcKey>={'*':'×','/':'÷','-':'−','+':'+','.':',',',':',','Enter':'=','=':'=','Backspace':'⌫','Delete':'AC','%':'%'};const k=/^\d$/.test(e.key)?e.key as CalcKey:map[e.key];if(k){e.preventDefault();press(k);}};
 if(suspended||typeof document==='undefined')return null;
 return createPortal(<div ref={box} className={'ip-floating-calculator '+(open?'is-open':'is-closed')} style={{...theme,...(pos?{left:pos.x,top:pos.y}:{} )}}>
  {open?<div className="ipc-panel" role="region" aria-label="Calculadora convencional" onKeyDown={onKey}>
   <div className="ipc-heading"><div className="ipc-grip" {...dragProps}><GripHorizontal size={18} aria-hidden="true"/><span>Calculadora</span></div><button ref={minimize} type="button" className="ipc-min" aria-label="Minimizar calculadora" onClick={()=>changeOpen(false)}><Minus size={19}/></button></div>
   <div className="ipc-display"><div className="ipc-expression">{calc.expression||'\u00a0'}</div><output className={calc.display.length>11?'ipc-number compact':'ipc-number'} aria-live="polite">{localized(calc.display)}</output></div>
   <div className="ipc-keys">{keys.map(k=><button key={k} type="button" aria-label={labels[k]??k} className={k==='='?'ipc-equal':['+','−','×','÷'].includes(k)?'ipc-op':['AC','⌫','%','±'].includes(k)?'ipc-special':''} onClick={()=>press(k)}>{k}</button>)}</div>
  </div>:<button ref={launcher} type="button" className="ipc-launcher" title="Abrir calculadora (arraste para mover)" aria-label="Abrir calculadora" {...dragProps} onClick={e=>{if(suppressClick.current&&e.detail!==0){suppressClick.current=false;return;}suppressClick.current=false;changeOpen(true);}}><Calculator size={25}/></button>}
 </div>,document.body);
}
