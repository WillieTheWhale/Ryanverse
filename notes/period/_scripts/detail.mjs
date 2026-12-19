import { chromium } from 'playwright';
const b = await chromium.launch();
async function go(url,W,fn,arg){const c=await b.newContext({viewport:{width:W,height:900}});const p=await c.newPage();await p.goto(url,{waitUntil:'load'});await p.waitForTimeout(1500);const r=await p.evaluate(fn,arg);await c.close();return r;}
const common=`(()=>{})`;
// Chalmers
const ch = (u,W)=>go(u,W,()=>{const cs=(e,p)=>getComputedStyle(e)[p];const r=e=>{const x=e.getBoundingClientRect();return [Math.round(x.x),Math.round(x.y+scrollY),Math.round(x.width),Math.round(x.height)]};
 const q=s=>document.querySelector(s);
 const wrap=[...document.querySelectorAll('div')].filter(d=>{const x=d.getBoundingClientRect();return x.width>900&&x.width<1100&&x.height>300}).slice(0,3).map(d=>({id:d.id,cls:d.className,r:r(d),bg:cs(d,'backgroundColor'),sh:cs(d,'boxShadow').slice(0,60),pad:cs(d,'padding')}));
 const nav=[...document.querySelectorAll('#menu a, nav a, .menu a, header a')].slice(0,14).map(a=>({t:a.innerText.trim(),r:r(a),c:cs(a,'color'),fs:cs(a,'fontSize'),fw:cs(a,'fontWeight')}));
 const content=[...document.querySelectorAll('#content,.entry-content,main,article')].map(e=>({tag:e.tagName,id:e.id,cls:e.className,r:r(e),pad:cs(e,'padding')}));
 const a=[...document.querySelectorAll('.entry-content a, #content a, main a')].slice(0,1).map(a=>({c:cs(a,'color'),d:cs(a,'textDecorationLine')}));
 const p=[...document.querySelectorAll('.entry-content p, #content p, main p')].slice(0,1).map(a=>({r:r(a),fs:cs(a,'fontSize'),lh:cs(a,'lineHeight'),c:cs(a,'color'),ff:cs(a,'fontFamily')}));
 const bar=document.querySelector('header,#header');const logo=[...document.querySelectorAll('header *, #header *')].find(e=>/chalmers/i.test(e.innerText||'')&&e.children.length==0);
 const img=[...document.images].filter(i=>i.width>50).map(i=>[i.src.split('/').pop(),i.width,i.height]);
 const h=[...document.querySelectorAll('h1,h2,h3')].map(e=>[e.tagName,e.innerText.slice(0,40),cs(e,'fontSize'),cs(e,'fontWeight')]);
 return {wrap,nav,content,a,p,header:bar&&{id:bar.id,r:r(bar),bg:cs(bar,'backgroundColor'),bgi:cs(bar,'backgroundImage').slice(0,100)},logo:logo&&{c:cs(logo,'color'),fs:cs(logo,'fontSize'),fw:cs(logo,'fontWeight'),ff:cs(logo,'fontFamily'),tt:cs(logo,'textTransform')},img,h,bodyBg:cs(document.body,'backgroundColor'),border:cs(document.body,'border'),htmlBg:cs(document.documentElement,'backgroundColor'),htmlBorder:cs(document.documentElement,'border')}},null);
console.log('CHALMERS 1440',JSON.stringify(await ch('https://consc.net/',1440)));
console.log('CHALMERS 390',JSON.stringify(await ch('https://consc.net/',390)));
// hover/visited on chalmers
{const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();await p.goto('https://consc.net/');const a=p.locator('.entry-content a, #content a, main a').first();await a.hover();await p.waitForTimeout(500);console.log('chalmers hover',await a.evaluate(e=>getComputedStyle(e).color+' '+getComputedStyle(e).textDecorationLine));
 const m=p.locator('header a:has-text("about")').first();await m.hover();await p.waitForTimeout(500);console.log('menu hover',await m.evaluate(e=>getComputedStyle(e).color));
 await p.hover('header a:has-text("about")');await p.screenshot({path:'notes/period/chalmers-menu-hover.png',clip:{x:200,y:50,width:1040,height:320}});await c.close();}
// Nick Yee
console.log('NICK', JSON.stringify(await go('http://www.nickyee.com/',1440,()=>{const cs=(e,p)=>getComputedStyle(e)[p];const r=e=>{const x=e.getBoundingClientRect();return [Math.round(x.x),Math.round(x.y+scrollY),Math.round(x.width),Math.round(x.height)]};
 const tables=[...document.querySelectorAll('table')].map(t=>({r:r(t),cp:t.cellPadding,cs:t.cellSpacing,w:t.getAttribute('width'),bg:cs(t,'backgroundImage').split('/').pop().slice(0,40),depth:(()=>{let d=0,e=t;while(e=e.parentElement?.closest('table'))d++;return d})()}));
 const links=[...document.querySelectorAll('a')].slice(0,6).map(a=>({t:a.innerText.trim().slice(0,25),c:cs(a,'color'),fs:cs(a,'fontSize'),fw:cs(a,'fontWeight'),ff:cs(a,'fontFamily'),d:cs(a,'textDecorationLine'),r:r(a)}));
 const imgs=[...document.images].map(i=>[i.src.split('/').pop(),i.width,i.height,...r(i).slice(0,2)]);
 const tds=[...document.querySelectorAll('td')].filter(t=>(t.innerText||'').length>50).slice(0,4).map(t=>({r:r(t),ff:cs(t,'fontFamily'),fs:cs(t,'fontSize'),c:cs(t,'color'),lh:cs(t,'lineHeight')}));
 const css=[...document.styleSheets].map(s=>s.href||'inline');const style=[...document.querySelectorAll('style')].map(s=>s.textContent.slice(0,700));
 return {tables,links,imgs,tds,css,style,html:document.documentElement.outerHTML.slice(0,1500)}},null)));
await b.close();
