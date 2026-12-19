// usage: node measure.mjs <name> <url> [--wayback]
import { chromium } from 'playwright';
import fs from 'fs';
const [name, url] = process.argv.slice(2);
const out = 'notes/period';
const browser = await chromium.launch();
const results = {};
for (const [W,H] of [[1440,900],[390,844]]) {
  const ctx = await browser.newContext({ viewport:{width:W,height:H}, isMobile: W<500, hasTouch: W<500 });
  const page = await ctx.newPage();
  let reqs=0, bytes=0;
  page.on('response', async r => { reqs++; try { const b = await r.body(); bytes += b.length; } catch{} });
  try { await page.goto(url,{waitUntil:'load',timeout:60000}); } catch(e){ console.error('goto',e.message); }
  await page.waitForTimeout(2500);
  await page.screenshot({path:`${out}/${name}-${W}-first.png`});
  await page.screenshot({path:`${out}/${name}-${W}-full.png`,fullPage:true});
  results[W] = await page.evaluate(() => {
    const cs = (e,p)=>getComputedStyle(e)[p];
    const rect = e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y+scrollY),w:Math.round(r.width),h:Math.round(r.height)}};
    const body=document.body;
    // main text column: widest p with most text
    const ps=[...document.querySelectorAll('p,li,td,div')].filter(e=>e.children.length<6 && (e.innerText||'').trim().length>120);
    ps.sort((a,b)=>b.innerText.length-a.innerText.length);
    const p=ps[0];
    let col=null;
    if(p){const r=rect(p);const f=parseFloat(cs(p,'fontSize'));
      const c=document.createElement('span');c.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font:'+cs(p,'font');c.textContent='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ .,';document.body.appendChild(c);
      const avg=c.getBoundingClientRect().width/55;c.remove();
      col={tag:p.tagName,cls:p.className,rect:r,font:cs(p,'fontFamily'),size:cs(p,'fontSize'),lh:cs(p,'lineHeight'),color:cs(p,'color'),cpl:Math.round(r.w/avg),padL:cs(p,'paddingLeft'),marL:cs(p,'marginLeft'),textAlign:cs(p,'textAlign')};}
    const heads=[...document.querySelectorAll('h1,h2,h3,h4,h5')].slice(0,12).map(h=>({t:h.tagName,txt:h.innerText.trim().slice(0,50),size:cs(h,'fontSize'),w:cs(h,'fontWeight'),font:cs(h,'fontFamily').slice(0,40),color:cs(h,'color'),tt:cs(h,'textTransform'),ls:cs(h,'letterSpacing')}));
    const links=[...document.querySelectorAll('a[href]')];
    const lk=links.slice(0,40).map(a=>({txt:a.innerText.trim().slice(0,30),color:cs(a,'color'),deco:cs(a,'textDecorationLine'),w:cs(a,'fontWeight'),href:a.getAttribute('href')}));
    const imgs=[...document.images].map(i=>({src:i.src.split('/').slice(-2).join('/'),w:i.width,h:i.height,nw:i.naturalWidth,nh:i.naturalHeight,x:Math.round(i.getBoundingClientRect().x),y:Math.round(i.getBoundingClientRect().y+scrollY)}));
    const nav=[...document.querySelectorAll('nav,#menu,.menu,#nav,.nav,#sidebar,.sidebar')].map(n=>({tag:n.tagName,id:n.id,cls:n.className,rect:rect(n),text:n.innerText.replace(/\s+/g,' ').slice(0,400)}));
    return {
      url:location.href,title:document.title,
      body:{font:cs(body,'fontFamily'),size:cs(body,'fontSize'),lh:cs(body,'lineHeight'),color:cs(body,'color'),bg:cs(body,'backgroundColor'),bgImg:cs(body,'backgroundImage'),margin:cs(body,'margin'),padding:cs(body,'padding'),maxW:cs(body,'maxWidth'),w:rect(body)},
      html:{bg:cs(document.documentElement,'backgroundColor'),bgImg:cs(document.documentElement,'backgroundImage')},
      pageHeight:document.documentElement.scrollHeight,pageWidth:document.documentElement.scrollWidth,
      counts:{table:document.querySelectorAll('table').length,frame:document.querySelectorAll('frame,iframe').length,float:[...document.querySelectorAll('*')].filter(e=>cs(e,'float')!=='none').length,flex:[...document.querySelectorAll('*')].filter(e=>cs(e,'display').includes('flex')).length,grid:[...document.querySelectorAll('*')].filter(e=>cs(e,'display').includes('grid')).length,fontTag:document.querySelectorAll('font,center').length},
      col,heads,lk,imgs,nav,
      textHead:document.body.innerText.slice(0,900),
    };
  });
  results[W].transfer={requests:reqs,bytes};
  await ctx.close();
}
fs.writeFileSync(`${out}/_scripts/${name}.json`,JSON.stringify(results,null,1));
console.log(name,'done',results[1440].transfer,results[390].transfer);
await browser.close();
