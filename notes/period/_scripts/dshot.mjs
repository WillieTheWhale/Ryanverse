// usage: node wbshot.mjs <name> <timestamp> <url>
import { chromium } from 'playwright';
import fs from 'fs';
const [name, url] = process.argv.slice(2);
const b = await chromium.launch();
const c = await b.newContext({ viewport:{width:1024,height:768} });
const p = await c.newPage();
import crypto from 'crypto';
fs.mkdirSync('notes/period/_scripts/raw/cache',{recursive:true});
let chain=Promise.resolve();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const missing=[], ok=[];
p.on('response', r=>{ (r.status()>=400?missing:ok).push(r.status()+' '+r.url()); });
p.on('requestfailed', r=>missing.push('FAILED '+r.url()));
let loaded=false;
for (let i=0;i<3&&!loaded;i++){
  try{ await p.goto(url,{waitUntil:'load',timeout:60000}); loaded=true;}catch(e){console.error('retry',e.message.slice(0,80)); await p.waitForTimeout(8000);}
}
await p.waitForTimeout(4000);
await p.screenshot({path:`notes/period/${name}-1024.png`});
await p.addStyleTag({content:'html{overflow:visible!important}#content{max-height:none!important;overflow:visible!important}'}).catch(()=>{});
await p.screenshot({path:`notes/period/${name}-full.png`,fullPage:true});
const info = await p.evaluate(()=>{
 const cs=(e,q)=>getComputedStyle(e)[q];
 const body=document.body;
 const tables=[...document.querySelectorAll('table')].map(t=>{let d=0,e=t;while(e=e.parentElement?.closest('table'))d++;return {d,w:t.getAttribute('width'),cp:t.getAttribute('cellpadding'),cs:t.getAttribute('cellspacing'),b:t.getAttribute('border'),bg:t.getAttribute('bgcolor'),px:Math.round(t.getBoundingClientRect().width)}});
 const fonts={};[...document.querySelectorAll('font')].forEach(f=>{const k=`face=${f.face||''} size=${f.size||''} color=${f.color||''}`;fonts[k]=(fonts[k]||0)+1});
 const css={};[...document.querySelectorAll('body, td, p, a, div, span, li')].slice(0,400).forEach(e=>{const k=cs(e,'fontFamily').slice(0,40)+' | '+cs(e,'fontSize');css[k]=(css[k]||0)+1});
 const imgs=[...document.images].map(i=>[i.src.replace(/^https:\/\/web.archive.org\/web\/\d+\w*_?\//,'').split('/').slice(-2).join('/'),i.getAttribute('width')||i.naturalWidth,i.getAttribute('height')||i.naturalHeight,i.naturalWidth?'ok':'MISSING']);
 const tags=t=>document.querySelectorAll(t).length;
 return {title:document.title,bodyAttrs:Object.fromEntries([...body.attributes].map(a=>[a.name,a.value.slice(0,80)])),
  scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,
  counts:{table:tags('table'),frame:tags('frame'),iframe:tags('iframe'),marquee:tags('marquee'),blink:tags('blink'),font:tags('font'),center:tags('center'),embed:tags('embed,object,bgsound'),script:tags('script'),img:tags('img'),a:tags('a')},
  tables:tables.slice(0,25),fonts,css:Object.entries(css).sort((a,b)=>b[1]-a[1]).slice(0,8),imgs:imgs.slice(0,60),
  text:body.innerText.replace(/\n+/g,' | ').slice(0,1500)}});
info.missing=missing.slice(0,40);info.okCount=ok.length;info.missingCount=missing.length;
fs.writeFileSync(`notes/period/_scripts/${name}.json`,JSON.stringify(info,null,1));
console.log(name,'ok',ok.length,'missing',missing.length,'scroll',info.scrollW,info.scrollH);
await b.close();
