const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
function criarRotas(){
 const handlers={}, dados=new Map();
 const router={use(){},get(p,f){handlers['GET '+p]=f;},put(p,f){handlers['PUT '+p]=f;},post(p,f){handlers['POST '+p]=f;}};
 const pool={async query(sql,params){
  const [usuario,lista]=params;
  if(sql.includes('FROM listas li')) return {rows:params[0]===10&&[1,2].includes(params[1])?[{id:10,nome:'Carteira',mensagem_whatsapp:'Padrão {nome}'}]:[]};
  const key=usuario+':'+lista;
  if(sql.startsWith('SELECT saudacoes'))return {rows:dados.has(key)?[dados.get(key)]:[]};
  if(sql.startsWith('SELECT follow_up'))return {rows:dados.has(key)?[dados.get(key)]:[]};
  if(sql.includes('INSERT INTO abordagens_corretor')){
   let row=dados.get(key);
   if(sql.includes('follow_up,proxima_saudacao'))row={saudacoes:JSON.parse(params[2]),follow_up:params[3],proxima_saudacao:0};
   else if(row)row.proxima_saudacao++;
   else row={saudacoes:JSON.parse(params[2]),follow_up:'',proxima_saudacao:1};
   dados.set(key,row);return {rows:[row]};
  }
  throw Error('SQL inesperado');
 }};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../routes/abordagens.js'),'utf8'),{module:{exports:{}},console,require(name){if(name==='express')return {Router:()=>router};if(name==='../config/db')return {pool};return {};}});
 return handlers;
}
async function chamar(fn,id,usuario,body){let status=200,payload;await fn({params:{id:String(id)},usuario:{id:usuario},body},{status(n){status=n;return this;},json(v){payload=v;return this;}});return {status,payload};}
test('abordagens pertencem ao corretor e alternam por carteira, com retorno independente',async()=>{
 const h=criarRotas();
 let r=await chamar(h['GET /:id'],10,1);assert.equal(r.payload.saudacoes[0],'Padrão {nome}');
 r=await chamar(h['PUT /:id'],10,1,{saudacoes:['Um','Dois','Três'],follow_up:'Retorno'});assert.equal(r.status,200);
 for(const msg of ['Um','Dois','Três','Um']) {r=await chamar(h['POST /:id/proxima'],10,1,{tipo:'saudacao'});assert.equal(r.payload.mensagem,msg);}
 r=await chamar(h['POST /:id/proxima'],10,1,{tipo:'follow_up'});assert.equal(r.payload.mensagem,'Retorno');
 r=await chamar(h['POST /:id/proxima'],10,2,{tipo:'saudacao'});assert.equal(r.payload.mensagem,'Padrão {nome}');
 r=await chamar(h['GET /:id'],10,3);assert.equal(r.status,404);
 r=await chamar(h['PUT /:id'],10,1,{saudacoes:['','',''],follow_up:''});assert.equal(r.status,400);
 r=await chamar(h['PUT /:id'],10,1,{saudacoes:['a','b','c','d'],follow_up:''});assert.equal(r.status,400);
});
