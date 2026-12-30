import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appearances,readAppearance,saveAppearance,alternateAppearance,getAppearance} from '../src/finance/appearance';
function memory(){const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)};}
test('sete opções incluindo os dois temas anteriores',()=>{assert.equal(appearances.length,7);assert.equal(new Set(appearances.map(a=>a.id)).size,7);});
test('preserva preferência antiga e rejeita valor inválido',()=>{const s=memory();assert.equal(readAppearance(s,'voce'),'original-dark');s.setItem('imperio_visual','light');s.setItem('imperio_appearance_v1_voce','invalid');assert.equal(readAppearance(s,'voce'),'original-light');});
test('preferências isoladas entre perfis',()=>{const s=memory();saveAppearance(s,'voce','imperial');saveAppearance(s,'esposa','pearl');assert.equal(readAppearance(s,'voce'),'imperial');assert.equal(readAppearance(s,'esposa'),'pearl');});
test('atalho claro/escuro recupera último tema de cada tipo',()=>{const s=memory();saveAppearance(s,'voce','midnight');saveAppearance(s,'voce','pearl');assert.equal(alternateAppearance(s,'voce','pearl'),'midnight');assert.equal(alternateAppearance(s,'voce','midnight'),'pearl');assert.equal(getAppearance('pearl')?.dark,false);});

test('preserva o original escuro, com ou sem marca de migração',()=>{
  const s=memory();
  s.setItem('imperio_appearance_v1_voce','original-dark');
  assert.equal(readAppearance(s,'voce'),'original-dark');
  s.setItem('imperio_appearance_v1_voce_imp2027','1');
  assert.equal(readAppearance(s,'voce'),'original-dark');
});
test('mantém cada tema já escolhido pelo perfil e o tema legado',()=>{
 const s=memory();s.setItem('imperio_visual','dark');
 assert.equal(readAppearance(s,'voce'),'original-dark');
 for(const theme of appearances){
   s.setItem('imperio_appearance_v1_voce',theme.id);
   assert.equal(readAppearance(s,'voce'),theme.id);
 }
});
test('atalho volta à paleta original quando não há outra preferência',()=>{
 const s=memory();
 assert.equal(alternateAppearance(s,'voce','original-light'),'original-dark');
 assert.equal(alternateAppearance(s,'voce','original-dark'),'original-light');
 saveAppearance(s,'voce','imperial');
 assert.equal(alternateAppearance(s,'voce','original-light'),'imperial');
});
