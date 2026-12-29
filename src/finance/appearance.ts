export const appearances = [
  {id:'original-dark',name:'Original escuro',dark:true,bg:'#101619',surface:'#182126',accent:'#7fb59b',description:'O visual escuro atual'},
  {id:'original-light',name:'Original claro',dark:false,bg:'#f5f6f3',surface:'#ffffff',accent:'#176c53',description:'O visual claro atual'},
  {id:'imperial',name:'Imperial Black',dark:true,bg:'#171816',surface:'#21221f',accent:'#e6c489',description:'Grafite e dourado champagne'},
  {id:'emerald',name:'Emerald',dark:true,bg:'#101815',surface:'#1b2822',accent:'#82c9a6',description:'Verde esmeralda premium'},
  {id:'titanium',name:'Titanium',dark:true,bg:'#111214',surface:'#222428',accent:'#c4c6cd',description:'Neutro e minimalista'},
  {id:'midnight',name:'Midnight',dark:true,bg:'#0c1423',surface:'#172235',accent:'#89a9ed',description:'Azul noturno'},
  {id:'pearl',name:'Pearl White',dark:false,bg:'#f4f3f0',surface:'#ffffff',accent:'#825c22',description:'Branco pérola e dourado fosco'},
] as const;
export type AppearanceId = typeof appearances[number]['id'];
export type Appearance = typeof appearances[number];
export type PreferenceStore = {getItem(key:string):string|null;setItem(key:string,value:string):unknown};
export const appearanceKey=(actor:string)=>`imperio_appearance_v1_${actor}`;
export const getAppearance=(id:unknown):Appearance|undefined=>appearances.find(t=>t.id===id);
export function readAppearance(store:PreferenceStore,actor:string):AppearanceId {
  const chosen=getAppearance(store.getItem(appearanceKey(actor)))?.id;
  const migrated=store.getItem(appearanceKey(actor)+'_imp2027');
  if(chosen && (chosen!=='original-dark'||migrated))return chosen;
  return !chosen && store.getItem('imperio_visual')==='light' ? 'original-light' : 'imperial';
}
export function saveAppearance(store:PreferenceStore,actor:string,id:AppearanceId){
  const theme=getAppearance(id);if(!theme)return;
  store.setItem(appearanceKey(actor),theme.id);
  store.setItem(appearanceKey(actor)+'_imp2027','1');
  store.setItem(`${appearanceKey(actor)}_${theme.dark?'dark':'light'}`,theme.id);
}
export function alternateAppearance(store:PreferenceStore,actor:string,id:AppearanceId):AppearanceId {
  const current=getAppearance(id)??appearances[0];
  const target=getAppearance(store.getItem(`${appearanceKey(actor)}_${current.dark?'light':'dark'}`));
  return target&&target.dark!==current.dark?target.id:current.dark?(current.id==='original-dark'?'original-light':'pearl'):'imperial';
}
