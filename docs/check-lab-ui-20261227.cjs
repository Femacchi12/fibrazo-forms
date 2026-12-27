const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.listeners={};this.dataset={};this.attributes={};this.classList={add(){},remove(){}};this._text='';this.value='';}
 set innerHTML(v){this.children=[];const b=new E('button');b.attributes['data-open']='';const h=new E('div');h.attributes['data-editor']='';this.append(b,h);}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ');}
 append(...items){this.children.push(...items);} prepend(...items){this.children.unshift(...items);}
 replaceChildren(...items){this.children=items;this._text='';}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
 async fire(k){for(const f of this.listeners[k]||[])await f({preventDefault(){},stopPropagation(){}});if(this['on'+k])await this['on'+k]();}
 click(){return this.fire('click');}
 focus(){} scrollIntoView(){}
 get options(){return this.children;} get lastElementChild(){return this.children.at(-1);}
 all(){return [this,...this.children.flatMap(x=>x.all())];}
 querySelectorAll(s){return this.all().slice(1).filter(x=>s.split(',').some(a=>a==='input:checked'?x.tagName==='input'&&x.checked:a.startsWith('[')?Object.hasOwn(x.attributes,a.slice(1,-1)):a.startsWith('.')?String(x.className||'').split(' ').includes(a.slice(1)):x.tagName===a));}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
const lab={revision:3,name:'QA aislado',sections:[{id:'s1',title:'Inicio',next:''},{id:'s2',title:'Ruta A',next:'end'},{id:'s3',title:'Ruta B',next:'end'}],questions:[{id:'q1',label:'Ruta',type:'radio',required:true,sectionId:'s1',options:['A','B','C'],routes:[{option:'A',target:'s2'},{option:'B',target:'s3'},{option:'C',target:'end'}]},{id:'q2',label:'Teléfono QA',type:'phone',required:true,sectionId:'s3',options:[],routes:[],phone:{country:'CO',showPrefix:true}}]};
const ctx={window:{},document:{createElement:t=>new E(t),getElementById:()=>null},fetch:async()=>({ok:true,json:async()=>({lab})}),crypto:require('node:crypto'),queueMicrotask};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../form-lab.js'),'utf8'),ctx);
(async()=>{
 const root=ctx.window.FIBRAZO_FORM_LAB({token:async()=>''});
 await root.querySelector('[data-open]').click();
 const p=root.querySelector('.lab-preview');
 const btn=(scope,text)=>scope.all().find(x=>x.tagName==='button'&&x.textContent===text);
 const next=()=>btn(p,'Continuar →').click(),reset=()=>btn(p,'Reiniciar prueba').click();
 const choose=async v=>{const r=p.all().find(x=>x.tagName==='input'&&x.type==='radio'&&x.value===v);r.checked=true;await r.fire('change');};
 await btn(root,'Probar formulario').click();await next();assert.match(p.textContent,/Ruta: Completa esta pregunta obligatoria/);
 await choose('B');await next();assert.match(p.textContent,/Sección 3 de 3/);
 const tel=p.all().find(x=>x.type==='tel');tel.setCustomValidity=()=>{};tel.value='2123456789';await tel.fire('input');await next();assert.match(p.textContent,/Teléfono QA: Ingresa 10 dígitos comenzando con 3/);
 tel.value='3000000000';await tel.fire('input');await next();assert.match(p.textContent,/Fin de la prueba/);
 await reset();await choose('A');await next();assert.match(p.textContent,/Sección 2 de 3/);await next();assert.match(p.textContent,/Fin de la prueba/);
 await reset();await choose('C');await next();assert.match(p.textContent,/Fin de la prueba/);
 await btn(p,'← Volver a editar').click();
 const opt=root.all().find(x=>x.attributes['aria-label']==='Opción 2');opt.value=' A ';await opt.fire('input');await btn(root,'Probar formulario').click();assert.match(root.querySelector('.lab-status').textContent,/Completa los títulos y opciones/);
 console.log('PASS: frontend simulado, rutas A/B/C, pregunta obligatoria, teléfono, mensajes y opciones duplicadas');
})().catch(e=>{console.error(e);process.exitCode=1;});
