'use strict';
/* Galeri ve ortak yardımcılar */
function phoneMock(en=false) {
 const local = pair=>pair[en?1:0];
 return `<span class="prototype" aria-hidden="true"><span class="phone">
   <span class="island"></span><span class="phone-title">What Wallet</span>
   <span class="balance">${local(['Toplam bakiye','Total balance'])}<b>${local(['₺24.850,00','₺24,850.00'])}</b>
   <svg viewBox="0 0 240 70" fill="none"><path d="M0 59Q12 63 24 46T57 42T90 35T118 26T148 31T179 19T207 17T235 6" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="235" cy="6" r="5" fill="#fff"/></svg></span>
   <span class="pay"><b>${local(['Gönder','Send'])}</b><b>${local(['Para ekle','Add funds'])}</b></span>
   <b class="last">${local(['Son işlemler','Recent activity'])}</b>
   <span class="item"><i>☕</i>${local(['Kahve','Coffee'])}<b>−₺85</b></span>
   <span class="item"><i>W</i>${local(['Para transferi','Transfer'])}<b>+₺200</b></span>
 </span></span>`;
}
const categoryNames={web:['Web tasarım','Web design'],ui:['UI/UX tasarım','UI/UX design'],identity:['Marka kimliği','Brand identity'],social:['Sosyal medya','Social media'],print:['Baskı','Print'],design:['Grafik tasarım','Graphic design'],mobile:['Mobil uygulama','Mobile apps'],software:['Özel yazılım','Custom software'],shop:['E-ticaret','E-commerce'],ai:['Yapay zekâ','AI'],cloud:['Bulut','Cloud'],security:['Siber güvenlik','Cybersecurity'],api:['API ve entegrasyon','APIs and integrations'],support:['Bakım ve destek','Maintenance']};
function cover(item,en=false) {
 const el=document.createElement('span');
 if(item.mediaUnavailable){el.className='missing-cover';el.textContent=en?'Image unavailable':'Görsel yüklenemedi';return el;}
 if(item.src || item.id==='identity'){
   const img=document.createElement('img');
   img.src=item.src||(document.body.classList.contains('admin')?'../':'')+'assets/whatilex.webp';img.loading='lazy';img.alt='';
   return img;
 }
 if(item.id==='mobile'){el.innerHTML=phoneMock(en);return el.firstElementChild;}
 el.className='katman';
 el.innerHTML='<span class="kt-top">K / M <i></i></span><b>katman.</b><small>'+(en?'Architecture studio':'Mimarlık stüdyosu')+'</small><span class="kt-bottom">'+(en?'Coastal residence':'Sahil evi')+'<i></i></span>';
 return el;
}
function formatPhone(phone){
 if(/^382\d{8}$/.test(phone))return '+382 '+phone.slice(3,5)+' '+phone.slice(5,8)+' '+phone.slice(8);
 return '+'+phone;
}

/* Supabase veri katmanı */
const Studio=(()=>{
 const bundled={"projects":[{"published":true,"modified":0,"title_en":"","id":"architecture","title":"Katman","category":"web","position":3,"description":"Bir mimarlık ofisi için web tasarım konsepti. Büyük fotoğraflarla projeleri öne çıkaran sade bir arşiv ve mobil menü.","description_en":"A website concept for an architecture studio, with full-bleed photography, a clean project archive and mobile navigation.","src":""},{"published":true,"modified":0,"title_en":"","id":"mobile","title":"What Wallet","category":"ui","position":2,"description":"Dijital cüzdan için mobil arayüz konsepti. Bakiye, harcama grafiği ve son işlemler tek ekranda.","description_en":"A mobile wallet interface concept with the balance, spending history and recent transactions on a single screen.","src":""},{"published":true,"modified":0,"title_en":"","id":"identity","title":"WHATILEX","category":"identity","position":1,"description":"WHATILEX’in gümüş alev logosunu, tipografisini ve yazılım hizmetlerini bir araya getiren sosyal medya afişi.","description_en":"A social post pairing the silver WHATILEX flame with typography and the studio’s software services.","src":""}],"settings":{"intro":"Markanız için web siteleri, mobil uygulamalar ve özel yazılımlar geliştiriyor, görsel kimliğinizi tasarlıyoruz.","intro_en":"We design brand identities and build websites, mobile apps and custom software for your business.","phone":"38267928431","instagram":"whatilex","modified":0}};
 const cfg=window.WHATILEX_CONFIG||{};
 const configured=!!(cfg.url&&cfg.key);
 const bucket='whatilex-studio';
 let db, last, expires=0;
 const signed=new Map();
 function unwrap(result){
   if(result.error)throw Error(result.error.message);
   return result.data;
 }
 async function client(admin=false){
   if(db)return db;
   if(!configured)throw Error('Kurulum gerekiyor. Kurulum kılavuzuna göre config.js dosyasını tamamla.');
   const url=new URL(cfg.url);
   let role='';
   if(cfg.key.split('.').length===3){
     try{const part=cfg.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');role=JSON.parse(atob(part)).role;}catch{}
   }
   if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co')||url.username||url.password||(!cfg.key.startsWith('sb_publishable_')&&role!=='anon'))throw Error('Site bağlantısını kontrol et. Yalnızca publishable veya anon anahtar kullan.');
   const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
   db=createClient(url.origin,cfg.key,{auth:{persistSession:admin,autoRefreshToken:admin,detectSessionInUrl:false,storageKey:admin?'wlx-studio':'wlx-site'}});
   return db;
 }
 async function resolveImages(rows){
   const files=rows.map(r=>r.media).filter(Boolean);
   if(Date.now()>=expires){signed.clear();expires=Date.now()+210000;}
   const missing=files.filter(p=>!signed.has(p));
   for(let i=0;i<missing.length;i+=50){
     const group=missing.slice(i,i+50);
     const links=unwrap(await db.storage.from(bucket).createSignedUrls(group,300));
     links.forEach((obj,n)=>{
       if(obj.signedUrl)signed.set(obj.path||group[n],obj.signedUrl);
     });
   }
   return rows.map(row=>({...row,src:row.media?(signed.get(row.media)||''):'',mediaUnavailable:!!row.media&&!signed.has(row.media)}));
 }
 async function read(admin=false){
   if(!configured && !admin)return bundled;
   const c=await client(admin);
   let q=c.from('wlx_projects').select('*').order('position',{ascending:false});
   if(!admin)q=q.eq('published',true);
   const [list,settings]=await Promise.all([q,c.from('wlx_settings').select('*').eq('id',1).single()]);
   const rows=unwrap(list);
   last=unwrap(settings);
   return {projects:await resolveImages(rows),settings:last};
 }
 async function save(prev,data,pic){
   const modified=Math.max(Date.now(),(prev?.modified||0)+1);
   const row={modified,position:!prev||data.front?modified:prev.position,media:prev?.media||''};
   for(const k of ['title','title_en','category','description','description_en','published'])row[k]=data[k];
   if(pic){
     row.media=crypto.randomUUID()+({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[pic.type]||'.webp');
     unwrap(await db.storage.from(bucket).upload(row.media,pic,{contentType:pic.type,upsert:false,cacheControl:'60'}));
   }
   const q=db.from('wlx_projects');
   const result=await (prev?q.update(row).eq('id',prev.id).eq('modified',prev.modified):q.insert(row)).select('*').single();
   if(result.error){
     if(pic)await db.storage.from(bucket).remove([row.media]);
     throw Error('Kayıt yapılamadı. Sayfayı yenileyip tekrar dene.');
   }
   if(pic && prev?.media)await db.storage.from(bucket).remove([prev.media]);
   return (await resolveImages([result.data]))[0];
 }
 async function remove(row){
   unwrap(await db.from('wlx_projects').delete().eq('id',row.id).eq('modified',row.modified).select('id').single());
   if(row.media)await db.storage.from(bucket).remove([row.media]);
 }
 async function settings(data){
   const phone=data.phone.replace(/[+\s()-]/g,''), instagram=data.instagram.trim().replace(/^@/,'');
   if(!/^[1-9]\d{7,14}$/.test(phone)||!/^\w[\w.]{0,29}$/.test(instagram))throw Error('Telefon veya Instagram adını kontrol et.');
   const row={phone,instagram,intro:data.intro.trim(),intro_en:data.intro_en.trim(),modified:Math.max(Date.now(),data.modified+1)};
   unwrap(await db.from('wlx_settings').update(row).eq('id',1).eq('modified',data.modified).select('id').single());
   return {ok:true};
 }
 return {configured,client,read,save,remove,settings};
})();
