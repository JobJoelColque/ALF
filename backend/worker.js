const headers={"X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","X-Frame-Options":"DENY","Permissions-Policy":"camera=(), microphone=(), geolocation=()","Content-Security-Policy":"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const error=(message,status=400)=>json({error:message},status);
const str=(f,n)=>typeof f.get(n)==="string"?f.get(n).trim():"";
const MAX=8*1024*1024;
const allowed=new Set(["","Cepillo para máquina automática EVA / LDPE","Cepillo de media caña de PVC","Recambio o consulta técnica"]);
function asset(path){const a=ASSETS[path];if(!a)return null;return new Response(Uint8Array.from(atob(a.data),c=>c.charCodeAt(0)),{headers:{...headers,"Content-Type":a.mime,"Cache-Control":(path.startsWith("/img/")||path.startsWith("/docs/"))?"public, max-age=3600":"no-cache",...((path==="/gestion"||path==="/gestion.html")?{"X-Robots-Tag":"noindex, nofollow"}:{})}})}
async function authorized(req,env){const s=env.ADMIN_PASSWORD;if(!s)return false;const supplied=req.headers.get("Authorization")||"";const a=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(supplied));const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("Bearer "+s));const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0}
async function contact(req,env){
 if(!env.BUCKET)return error("El servicio no está disponible. Intentá más tarde.",503);
 if(req.headers.get("sec-fetch-site")==="cross-site")return error("Solicitud no permitida.",403);
 const contentLength=Number(req.headers.get("content-length")||0);
 if(contentLength>MAX+64*1024)return error("El PDF supera el tamaño máximo.",413);
 if(!/^multipart\/form-data/i.test(req.headers.get("content-type")||""))return error("Formato de envío no válido.");
 let f;try{f=await req.formData()}catch{return error("No se pudo leer el formulario.")}
 if(str(f,"website"))return error("Solicitud no válida.");
 const nombre=str(f,"nombre"),empresa=str(f,"empresa"),email=str(f,"email"),telefono=str(f,"telefono"),producto=str(f,"producto"),mensaje=str(f,"mensaje");
 if(!nombre||nombre.length>100||empresa.length>120||email.length>150||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||telefono.length>50||!allowed.has(producto)||!mensaje||mensaje.length>3000||str(f,"consentimiento")!=="si")return error("Revisá los campos obligatorios y su formato.");
 const file=f.get("pdf");let bytes=null,archivo=null;
 if(file&&typeof file!=="string"&&file.size){if(file.size>MAX||!/\.pdf$/i.test(file.name))return error("Adjuntá un archivo PDF de hasta 8 MB.");bytes=await file.arrayBuffer();const sig=new TextDecoder().decode(bytes.slice(0,5));if(sig!=="%PDF-")return error("El archivo adjunto no es un PDF válido.");archivo=file.name.replace(/[\x00-\x1f\x7f/\\]/g,"_").slice(0,150);}
 const id=crypto.randomUUID(),fecha=new Date().toISOString(),record={id,fecha,nombre,empresa,email,telefono,producto,mensaje,archivo,consentimiento:true};
 try{if(bytes)await env.BUCKET.put("pdf/"+id,bytes,{httpMetadata:{contentType:"application/pdf"}});await env.BUCKET.put("solicitudes/"+String(9999999999999-Date.now()).padStart(13,"0")+"/"+id+".json",JSON.stringify(record),{httpMetadata:{contentType:"application/json"}})}catch{if(bytes)try{await env.BUCKET.delete("pdf/"+id)}catch{};return error("No se pudo guardar la consulta, intentá nuevamente.",503)}
 return json({ok:true,id},201);
}
export default{async fetch(req,env){const u=new URL(req.url),path=u.pathname;
 try{
 if(path==="/api/contacto"&&req.method==="POST")return await contact(req,env);
 if(path==="/api/gestion"||path==="/api/gestion/pdf"){
  if(req.method!=="GET")return error("Método no permitido.",405);
  if(!await authorized(req,env))return error("Acceso no autorizado.",401);
  if(!env.BUCKET)return error("Bandeja no disponible.",503);
  if(path.endsWith("/pdf")){const id=u.searchParams.get("id")||"";if(!/^[0-9a-f-]{36}$/i.test(id))return error("Referencia no válida.");const obj=await env.BUCKET.get("pdf/"+id);if(!obj)return error("PDF no encontrado.",404);return new Response(obj.body,{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":"attachment; filename=\"plano.pdf\"","Cache-Control":"no-store"}})}
  const cursor=u.searchParams.get("cursor")||undefined;const result=await env.BUCKET.list({prefix:"solicitudes/",limit:30,cursor});const records=await Promise.all(result.objects.map(async o=>{const item=await env.BUCKET.get(o.key);return item?item.json():null}));return json({items:records.filter(Boolean),cursor:result.truncated?result.cursor:null})
 }
 if(req.method!=="GET"&&req.method!=="HEAD")return error("Método no permitido.",405);
 const res=asset(path);if(res)return req.method==="HEAD"?new Response(null,{headers:res.headers}):res;
 return new Response("Página no encontrada",{status:404,headers});
 }catch(e){return error("Ocurrió un error. Intentá nuevamente.",500)}
}};
