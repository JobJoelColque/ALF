/* Empaqueta los recursos del sitio en un Worker autónomo. No necesita dependencias. */
import {readFile,writeFile,readdir,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
const map={};
const types={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",webp:"image/webp",jpg:"image/jpeg",pdf:"application/pdf"};
async function add(file,route){const ext=file.split(".").pop();map[route]={mime:types[ext],data:(await readFile(path.join(root,file))).toString("base64")}}
await add("index.html","/");await add("index.html","/index.html");
await add("gestion.html","/gestion");await add("gestion.html","/gestion.html");
for(const folder of ["css","js","img","docs"]){for(const f of await readdir(path.join(root,folder))){if(types[f.split(".").pop()])await add(folder+"/"+f,"/"+folder+"/"+f)}}
await mkdir(path.join(root,"backend/dist"),{recursive:true});
await writeFile(path.join(root,"backend/dist/index.mjs"),"const ASSETS="+JSON.stringify(map)+";\n"+await readFile(path.join(root,"backend/worker.js"),"utf8"));
console.log("Backend compilado: backend/dist/index.mjs");
