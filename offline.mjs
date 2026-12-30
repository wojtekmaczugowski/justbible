import { readdirSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
// This entry URL also bypasses old workers which cached the root document indefinitely.
mkdirSync("out/start", { recursive: true });
copyFileSync("out/index.html", "out/start/index.html");
const assets = [
  "/bt-map.json",
  "/start/",
  "/",
  "/admin/",
  ...readdirSync("out", { recursive: true })
    .filter(
      (s) =>
        /\.(js|css|woff2|webp|svg|png|webmanifest)$/.test(s) && s !== "sw.js",
    )
    .map((s) => "/" + s),
];
writeFileSync(
  "out/sw.js",
  `
const cache='namiot-${Date.now()}',assets=${JSON.stringify(assets)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('namiot-')&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url)
if(u.origin!==location.origin||e.request.method!=='GET'||!assets.includes(u.pathname))return
if(e.request.mode==='navigate'){
 e.respondWith((async()=>{
 const c=await caches.open(cache)
 try{
 const response=await fetch(e.request,{cache:'no-store'})
 if(response.ok)return response
 return await c.match(u.pathname)||response
 }catch{return await c.match(u.pathname)||Response.error()}
 })())
 return
}
e.respondWith(caches.open(cache).then(async c=>await c.match(u.pathname)||fetch(e.request)))})
const destination=x=>['camera','prayer','moments','alarms'].includes(x)?x:''
self.addEventListener('push',e=>{
let msg={}
try{msg=e.data.json()}catch{msg={body:e.data?.text()}}
e.waitUntil(self.registration.showNotification(msg.title||'Namiot',{icon:'/192.png',body:msg.body||'Masz nową wiadomość.',data:{destination:destination(msg.destination)},actions:msg.actions?[{action:'prayer',title:'Bible Study'},{action:'camera',title:'Aparat'}]:[]}))})
self.addEventListener('notificationclick',e=>{e.notification.close();const target=destination(e.action||e.notification.data?.destination);e.waitUntil(clients.openWindow(target?'/?screen='+target:'/'))})
`,
);
