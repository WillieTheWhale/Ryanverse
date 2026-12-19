// usage: node wbshot.mjs <name> <timestamp> <url>
import { chromium } from 'playwright';
import fs from 'fs';
const [name, ts, url] = process.argv.slice(2);
const b = await chromium.launch();
const c = await b.newContext({ viewport:{width:1024,height:768} });
const p = await c.newPage();
import crypto from 'crypto';
import {createRequire} from 'module';const require2=createRequire(import.meta.url);
fs.mkdirSync('notes/period/_scripts/raw/cache',{recursive:true});
let chain=Promise.resolve();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await p.route(/web\.archive\.org\/web\//, route=>{
  const u=route.request().url();
  const f='notes/period/_scripts/raw/cache/'+crypto.createHash('md5').update(u).digest('hex');
  chain=chain.then(async()=>{
    try{
      if(fs.existsSync(f+'.bin')){const m=JSON.parse(fs.readFileSync(f+'.json'));return route.fulfill({status:m.status,headers:m.headers,body:fs.readFileSync(f+'.bin')});}
      let last;
      for(let i=0;i<4;i++){
        try{
          const {spawnSync}=require2('child_process');
          const out=spawnSync('curl',['-s','-L','-m','60','-w','\n%{http_code} %{content_type}','-A','Mozilla/5.0',u],{maxBuffer:200*1024*1024});
          const all=out.stdout||Buffer.alloc(0);const nl=all.lastIndexOf(10);
          const buf=all.slice(0,nl);const [code,...ct]=all.slice(nl+1).toString().split(' ');
          const r={status:+code};const ctype=ct.join(' ')||'application/octet-stream';
          const txt=buf.slice(0,300).toString();
          if(r.status===200 && !/Temporarily Offline/.test(txt)){const h={'content-type':ctype};fs.writeFileSync(f+'.bin',buf);fs.writeFileSync(f+'.json',JSON.stringify({status:200,headers:h}));return route.fulfill({status:200,headers:h,body:buf});}
          last=r.status; if(r.status===404) break;
        }catch(e){last='err'}
        await sleep(20000*(i+1));
      }
      return route.fulfill({status:typeof last==='number'?last:503,body:''});
    }catch(e){try{route.abort()}catch{}}
    await sleep(2500);
  });
});
const missing=[], ok=[];
p.on('response', r=>{ (r.status()>=400?missing:ok).push(r.status()+' '+r.url().replace(/^https:\/\/web.archive.org\/web\//,'')); });
p.on('requestfailed', r=>missing.push('FAILED '+r.url().replace(/^https:\/\/web.archive.org\/web\//,'')));
let loaded=false;
for (let i=0;i<3&&!loaded;i++){
  try{ await p.goto(`https://web.archive.org/web/${ts}if_/${url}`,{waitUntil:'commit',timeout:90000}); loaded=true;}catch(e){console.error('retry',e.message.slice(0,80)); await p.waitForTimeout(8000);}
}
await p.waitForTimeout(150000);
await p.screenshot({timeout:120000,path:`notes/period/${name}-1024.png`});
await p.screenshot({path:`notes/period/${name}-full.png`,fullPage:true,timeout:120000});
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
