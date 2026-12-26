import assert from "node:assert/strict";
import worker from "./dist/index.mjs";
const store=new Map();
const env={ADMIN_PASSWORD:"test-only",BUCKET:{async put(key,data){store.set(key,data)},async get(key){if(!store.has(key))return null;const value=store.get(key);return {body:value,json:async()=>JSON.parse(value)}},async delete(key){store.delete(key)},async list({prefix}){return {objects:[...store.keys()].filter(k=>k.startsWith(prefix)).sort().map(key=>({key})),truncated:false}}}};
const base="https://example.test";
const get=path=>worker.fetch(new Request(base+path),env);
for(const p of ["/","/index.html","/css/styles.css","/js/scripts.js","/js/gestion.js","/img/logo.webp","/img/hero-bus.webp","/img/hero-truck.webp","/img/hero-brush.webp","/img/background.webp","/docs/catalogo.pdf","/gestion.html"]){const res=await get(p);assert.equal(res.status,200,p);assert.ok((await res.arrayBuffer()).byteLength>10,p)}
const send=async(file)=>{const f=new FormData();for(const [k,v] of Object.entries({nombre:"Usuario prueba",empresa:"Empresa prueba",email:"prueba@example.test",telefono:"",producto:"Cepillo de media caña de PVC",mensaje:"Consulta de prueba",consentimiento:"si"}))f.append(k,v);if(file)f.append("pdf",file,"plano.pdf");return worker.fetch(new Request(base+"/api/contacto",{method:"POST",body:f}),env)};
assert.equal((await send(new Blob(["not PDF"]))).status,400);
const res=await send(new Blob(["%PDF-1.7\nprueba"],{type:"application/pdf"}));assert.equal(res.status,201);const {id}=await res.json();
assert.equal((await get("/api/gestion")).status,401);
const auth={Authorization:"Bearer test-only"};
const inbox=await worker.fetch(new Request(base+"/api/gestion",{headers:auth}),env);assert.equal(inbox.status,200);const data=await inbox.json();assert.equal(data.items.length,1);assert.equal(data.items[0].id,id);
const pdf=await worker.fetch(new Request(base+"/api/gestion/pdf?id="+id,{headers:auth}),env);assert.equal(pdf.status,200);assert.match(await pdf.text(),/^%PDF-/);assert.match(pdf.headers.get("Content-Disposition"),/attachment/);
console.log("All assets, privacy, invalid PDF, valid submission, inbox and PDF retrieval verified with simulated storage.");
