export type Operator = '+' | '−' | '×' | '÷';
export type CalcKey = Operator | '=' | 'AC' | '⌫' | '%' | '±' | ',' | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type CalculatorState = { display:string; stored:number|null; operator:Operator|null; fresh:boolean; repeat:{operator:Operator; operand:number}|null; expression:string };
export const initialCalculator = ():CalculatorState => ({display:'0',stored:null,operator:null,fresh:true,repeat:null,expression:''});
const operators:Operator[]=['+','−','×','÷'];
const format=(n:number)=>Number.isFinite(n)?String(Number(n.toPrecision(12))):'Erro';
export const localized=(s:string)=>s.replace('.',',');
function calculate(a:number,b:number,op:Operator){return op==='+'?a+b:op==='−'?a-b:op==='×'?a*b:b===0?NaN:a/b;}
export function calculatorKey(s:CalculatorState,k:CalcKey):CalculatorState{
 if(k==='AC')return initialCalculator();
 if(s.display==='Erro')return /^\d$/.test(k)||k===','?calculatorKey(initialCalculator(),k):s;
 if(/^\d$/.test(k)||k===','){
  const base=s.fresh?'0':s.display;
  const display=k===','?(base.includes('.')?base:base+'.'):(base==='0'?k:base.length<15&&!base.includes('e')?base+k:base);
  return {...s,display,fresh:false,repeat:null,expression:s.operator?s.expression:''};
 }
 if(k==='⌫')return s.fresh?s:{...s,display:s.display.slice(0,-1).replace(/^[-]$/,'')||'0'};
 if(k==='±')return {...s,display:format(-Number(s.display)),fresh:false,repeat:null};
 if(k==='%'){
  const n=Number(s.display); const value=s.stored!==null&&(s.operator==='+'||s.operator==='−')?s.stored*n/100:n/100;
  return {...s,display:format(value),fresh:false,repeat:null};
 }
 if(operators.includes(k as Operator)){
  const display=s.operator&&s.stored!==null&&!s.fresh?format(calculate(s.stored,Number(s.display),s.operator)):s.display;
  if(display==='Erro')return {...initialCalculator(),display};
  return {...s,display,stored:Number(display),operator:k as Operator,fresh:true,repeat:null,expression:localized(display)+' '+k};
 }
 if(k==='='){
  const op=s.operator??s.repeat?.operator; if(!op)return s;
  const a=s.operator?s.stored!:Number(s.display);const b=s.operator?Number(s.display):s.repeat!.operand;
  const display=format(calculate(a,b,op));
  return {...initialCalculator(),display,repeat:display==='Erro'?null:{operator:op,operand:b},expression:`${localized(format(a))} ${op} ${localized(format(b))} =`};
 }
 return s;
}
