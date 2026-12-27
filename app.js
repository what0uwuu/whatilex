'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const doc=document.documentElement;
const en=()=>doc.lang==='en';
const local=pair=>pair[en()?1:0];
const query=new URLSearchParams(location.search);
const dialog=$('#dialog'), gallery=$('#gallery'), menu=$('#menu');
const inquiry=$('#inquiry'), service=$('#service'), category=$('#category'), brief=$('#brief');
const mode=$('[data-mode]')?.dataset.mode;
let prefs=null, portfolio=[], active='all', limit=6, failed=false, fetching=false, lastProject=null;
const dictionary=$$('[data-en]').map(el=>[el,[el.textContent,el.dataset.en]]);
const labels=$$('[data-label]').map(el=>[el,[el.getAttribute('aria-label'),el.dataset.label]]);
const hints=$$('[data-ph]').map(el=>[el,[el.placeholder,el.dataset.ph]]);
const meta=$('meta[name=description]');
const titles=[document.title,$('title').dataset.alt], descriptions=[meta.content,meta.dataset.alt];
const remember=(key,v)=>{try{localStorage.setItem('whatilex-'+key,v)}catch{}};
function theme(){
 const dark=doc.dataset.theme==='dark';
 $('.appearance').setAttribute('aria-pressed',String(dark));
 $('meta[name=theme-color]').content=dark?'#0b1122':'#f8faff';
}
$('.appearance').onclick=()=>{
 doc.dataset.theme=doc.dataset.theme==='dark'?'light':'dark';
 remember('theme',doc.dataset.theme);
 theme();
};
theme();
function setMenu(open){
 menu.setAttribute('aria-expanded',String(open));
 $('.topbar').classList.toggle('open',open);
 quick();
}
menu.onclick=()=>setMenu(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
document.addEventListener('focusin',e=>{if(!$('.topbar').contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus()}});
function quick(){
 $('.quick').hidden=!!inquiry||scrollY<innerHeight*.85||$('.map').getBoundingClientRect().top<innerHeight||menu.getAttribute('aria-expanded')==='true';
}
window.addEventListener('scroll',quick,{passive:true});
quick();
$('#year').textContent=new Date().getFullYear();

function applySettings(){
 const number=prefs?.phone||'38267928431', handle=prefs?.instagram||'whatilex';
 const wa='https://wa.me/'+number;
 if(inquiry){
   inquiry.action=wa;
   $('#number').textContent=formatPhone(number);
   $('#handle').textContent='@'+handle;
 }
 if(prefs && $('#intro-copy'))$('#intro-copy').textContent=en()?prefs.intro_en:prefs.intro;
 const text=local(['Merhaba, WHATILEX ile bir proje hakkında konuşmak istiyorum.','Hello, I’d like to talk to WHATILEX about a project.']);
 $$('.whatsapp').forEach(el=>el.href=wa+'?text='+encodeURIComponent(text));
 $$('a[href*="instagram.com/"]').forEach(el=>el.href='https://www.instagram.com/'+handle+'/');
}
function setLanguage(lang){
 doc.lang=lang==='en'?'en':'tr';
 document.title=local(titles);
 meta.content=local(descriptions);
 dictionary.forEach(([el,v])=>el.textContent=local(v));
 labels.forEach(([el,v])=>el.setAttribute('aria-label',local(v)));
 hints.forEach(([el,v])=>el.placeholder=local(v));
 $$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===doc.lang)));
 $$('[data-phone]').forEach(el=>el.innerHTML=phoneMock(en()));
 $$('[data-concept]').forEach(el=>el.replaceChildren(cover({id:el.dataset.concept},en())));
 if($('#result'))$('#result').textContent='';
 applySettings();
 drawGallery();
 if($('#ledger'))drawWallet();
 if(lastProject&&dialog.open)showProject(lastProject);
}
$$('[data-lang]').forEach(b=>b.onclick=()=>{
 setLanguage(b.dataset.lang);
 remember('language',doc.lang);
 if(query.has('lang')){
   const url=new URL(location.href);
   url.searchParams.set('lang',doc.lang);
   history.replaceState(null,'',url);
 }
});

if(inquiry){
 for(const [el,key] of [[service,'hizmet'],[category,'tur']]){
   const value=query.get(key);
   if([...el.options].some(opt=>opt.value===value))el.value=value;
 }
 const showCategory=()=>$('#design-type').hidden=service.value!=='design';
 showCategory();
 service.onchange=showCategory;
 $$('.choices button').forEach(b=>b.onclick=()=>{b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));$('#result').textContent=''});
 const nameField=$('#person');
 function message(){
   for(const el of [nameField,brief])if(!el.value.trim())el.value='';
   if(!inquiry.reportValidity())return '';
   const chosen=el=>el.selectedOptions[0].textContent;
   const lines=[
     (en()?'Hello WHATILEX, I’m ':'Merhaba WHATILEX, ben ')+nameField.value.trim()+'.',
     (en()?'Service: ':'Hizmet: ')+chosen(service)+(service.value==='design' && category.value!=='general'?' / '+chosen(category):'')
   ];
   const extras=$$('.choices [aria-pressed="true"]').map(el=>el.textContent);
   if(extras.length)lines.push((en()?'Extras: ':'Ek ihtiyaçlar: ')+extras.join(', '));
   lines.push((en()?'Budget: ':'Bütçe: ')+chosen($('#budget')),(en()?'Timeline: ':'Hedef süre: ')+chosen($('#deadline')),'',brief.value.trim());
   return lines.join('\n');
 }
 inquiry.onsubmit=e=>{
   const value=message();
   if(!value)e.preventDefault();
   else $('#message').value=value;
 };
 $('#copy-brief').onclick=async()=>{
   const value=message();
   if(!value)return;
   try{
     await navigator.clipboard.writeText(value);
     $('#result').textContent=local(['Proje özeti kopyalandı.','Project brief copied.']);
   }catch{
     $('#result').textContent=value;
     const range=document.createRange();range.selectNodeContents($('#result'));
     getSelection().removeAllRanges();getSelection().addRange(range);
   }
 };
 inquiry.oninput=()=>$('#result').textContent='';
}
function showProject(item){
 const media=cover(item,en());
 if(media.tagName==='IMG')media.loading='eager';
 $('.media').replaceChildren(media);
 $('#dialog-title').textContent=en()&&item.title_en?item.title_en:item.title;
 $('.detail p').textContent=(en()&&item.description_en?item.description_en:item.description)||local(categoryNames[item.category]);
 const key=['mobile','web','ui','software','api','cloud','support','security','ai','shop'].includes(item.category)?item.category:'design';
 $('.detail .btn').href='iletisim.html?hizmet='+key+(['identity','social','print'].includes(item.category)?'&tur='+item.category:'');
 $('#lab-link').hidden=!!item.src||item.id!=='mobile';
 dialog.classList.add('showcase');
 lastProject=item;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
$('.x').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{
 lastProject=null;
 if(!dialog.open&&location.hash.startsWith('#p-'))history.replaceState(null,'',location.pathname+location.search);
};
function drawGallery(){
 if(!gallery)return;
 const filters=$('#filters'), status=$('#gallery-message');
 const visible=mode==='design'?portfolio.filter(p=>['design','social','identity','print','ui'].includes(p.category)):portfolio;
 const kinds=[...new Set(visible.map(p=>p.category))];
 if(!kinds.includes(active))active='all';
 filters.replaceChildren();filters.hidden=mode==='home'||kinds.length<2;
 for(const key of ['all',...kinds]){
   const b=document.createElement('button');
   b.textContent=local(key==='all'?['Tümü','All']:categoryNames[key]);
   b.setAttribute('aria-pressed',String(active===key));
   b.onclick=()=>{active=key;limit=6;drawGallery();filters.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
   filters.append(b);
 }
 const selected=visible.filter(item=>active==='all'||item.category===active);
 gallery.replaceChildren();
 for(const item of selected.slice(0,mode==='home'?3:limit)){
   const project=document.createElement('button');
   project.className='work';
   project.innerHTML='<span class="frame"></span><span class="caption"><span><strong></strong><span></span></span><svg class="icon" aria-hidden="true"><use href="#magnify"/></svg></span>';
   project.querySelector('.frame').append(cover(item,en()));
   project.querySelector('strong').textContent=en()&&item.title_en?item.title_en:item.title;
   project.querySelector('.caption span span').textContent=local(categoryNames[item.category])+(!item.src&&item.id!=='identity'?local([' · Konsept',' · Concept']):'');
   project.onclick=()=>{
     if(mode==='all')history.replaceState(null,'','#p-'+item.id);
     showProject(item);
   };
   gallery.append(project);
 }
 $('#more-work').hidden=mode==='home'||selected.length<=limit;
 status.textContent=failed?local(['Galeri yüklenemedi.','Gallery unavailable.']):!prefs?local(['Yükleniyor…','Loading…']):!visible.length?local(['Yeni çalışmalar yakında burada.','New projects coming soon.']):'';
 if(failed){
   const b=document.createElement('button');b.textContent=local(['Tekrar dene','Try again']);b.onclick=refresh;
   status.append(' ',b);
 }
 if(mode==='all' && location.hash.startsWith('#p-') && !dialog.open){
   const item=visible.find(i=>'#p-'+i.id===location.hash);
   if(item)showProject(item);
 }
}
if(gallery)$('#more-work').onclick=()=>{limit+=6;drawGallery()};
window.addEventListener('hashchange',()=>{
 if(mode!=='all')return;
 const item=portfolio.find(p=>'#p-'+p.id===location.hash);
 if(item)showProject(item);
 else if(dialog.open)dialog.close();
});
async function refresh(){
 if(fetching||document.hidden)return;
 fetching=true;
 try{
   const {projects,settings}=await Studio.read();
   if(!failed && JSON.stringify(portfolio)===JSON.stringify(projects)&&JSON.stringify(prefs)===JSON.stringify(settings))return;
   if(lastProject){
     const current=projects.find(p=>p.id===lastProject.id&&p.modified===lastProject.modified);
     if(!current)dialog.close();
     else if(dialog.open&&(current.src!==lastProject.src||current.mediaUnavailable!==lastProject.mediaUnavailable))showProject(current);
   }
   failed=false;portfolio=projects;prefs=settings;
   applySettings();drawGallery();
 }catch{failed=true;drawGallery()}
 finally{fetching=false}
}
const samples=[[-85,['Kahve','Coffee']],[200,['Transfer','Transfer']],[-450,['Alışveriş','Shopping']]];
let transactions=[], balances=[21500,23300,21400,22500,25100,23800,24935,24850];
function drawWallet(){
 const format=n=>new Intl.NumberFormat(en()?'en-US':'tr-TR',{style:'currency',currency:'TRY',currencyDisplay:'narrowSymbol'}).format(n);
 $('#total').textContent=format(balances.at(-1));
 const min=Math.min(...balances), max=Math.max(...balances);
 $('#graph').setAttribute('d',balances.map((v,i)=>(i?'L':'M')+(4+292*i/(balances.length-1))+','+(69-60*(v-min)/(max-min||1))).join(' '));
 $('#ledger').replaceChildren();
 for(const [n,title] of [...transactions,...samples].slice(0,3)){
   const line=document.createElement('div');
   const value=document.createElement('strong');
   value.textContent=(n>0?'+':'')+format(n);
   line.className=n>0?'positive':'negative';
   line.append(local(title),value);$('#ledger').append(line);
 }
 $('#reset').disabled=transactions.length===0;
 $('#minus-expense').disabled=balances.at(-1)<850;
 $('#plus-income').disabled=balances.at(-1)>990000;
}
if($('#ledger')){
 function change(value){
   if(value){
     balances=[...balances.slice(-7),balances.at(-1)+value];
     transactions=[[value,value>0?['Örnek gelir','Sample income']:['Örnek gider','Sample expense']],...transactions].slice(0,3);
   }else{transactions=[];balances=[21500,23300,21400,22500,25100,23800,24935,24850]}
   drawWallet();
 }
 $('#plus-income').onclick=()=>change(4200);
 $('#minus-expense').onclick=()=>change(-850);
 $('#reset').onclick=()=>change(0);
}
let language=query.get('lang');
try{language=language||localStorage.getItem('whatilex-language')}catch{}
setLanguage(language);
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pageshow',refresh);
window.addEventListener('focus',refresh);
setInterval(refresh,45000);
refresh();
