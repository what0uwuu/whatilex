'use strict';
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const editor=$('#editor'), upload=$('#upload'), fields=upload.elements;
const profile=$('#profile'), confirmBox=$('#confirm');
let projects=[],settings=null,statusFilter='all',editing=null,photo=null,previewURL='',busy=false,reading=false,toastTimer,photoID=0;

for(const [key,names] of Object.entries(categoryNames))fields.category.add(new Option(names[0],key));

function note(text){
 clearTimeout(toastTimer);$('#notice').textContent=text;$('#notice').hidden=false;
 toastTimer=setTimeout(()=>$('#notice').hidden=true,3300);
}
function warn(err){
 const text=err instanceof TypeError?'Bağlantı kesildi. Sayfayı yenileyip çalışmanı kontrol et.':err.message;
 if(editor.open){$('#error').hidden=false;$('#error').textContent=text;$('#error').scrollIntoView({block:'nearest'});}
 else{$('#alert').hidden=false;$('#alert span').textContent=text;$('#alert').scrollIntoView({block:'nearest'});}
}
function lock(value){
 busy=value;
 $$('button, fieldset, #upload input, #upload select, #upload textarea').forEach(el=>el.disabled=value);
}
async function load(){
 try{
  $('#alert').hidden=true;
  const data=await Studio.read(true);
  projects=data.projects;settings=data.settings;
  for(const key of ['intro','intro_en','phone','instagram'])profile.elements[key].value=settings[key];
  profile.elements.phone.value=formatPhone(settings.phone);
  profile.elements.instagram.value='@'+settings.instagram;
  $('#new').disabled=false;
  $$('#profile fieldset,#profile button').forEach(el=>el.disabled=false);
  render();
 }catch(e){$('#empty').textContent='Çalışmalar yüklenemedi.';warn(e);}
}
$('#retry').onclick=()=>location.reload();

function render(){
 const query=$('.search input').value.trim().toLocaleLowerCase('tr-TR');
 const cards=$('#cards');cards.replaceChildren();
 const count=projects.filter(p=>p.published).length;
 const totals={all:projects.length,live:count,draft:projects.length-count};
 for(const button of $$('[data-status]')){
   button.querySelector('span').textContent=totals[button.dataset.status];
   button.setAttribute('aria-pressed',String(button.dataset.status===statusFilter));
 }
 for(const item of projects){
   if(statusFilter!=='all'&&(statusFilter==='live')!==item.published)continue;
   const cat=categoryNames[item.category][0];
   if(query&&![item.title,item.title_en,cat].join(' ').toLocaleLowerCase('tr-TR').includes(query))continue;
   const tile=$('#tile').content.firstElementChild.cloneNode(true);
   tile.classList.toggle('live',item.published);
   tile.querySelector('h3').textContent=item.title;
   tile.querySelector('.summary p').textContent=cat;
   const visit=tile.querySelector('.visit');visit.hidden=!item.published;visit.href='../projeler.html#p-'+item.id;visit.setAttribute('aria-label',item.title+' projesini sitede gör');
   tile.querySelector('.tag').textContent=item.published?'Yayında':'Taslak';
   tile.querySelector('.tile-image').append(cover(item));
   for(const b of tile.querySelectorAll('.poster,.change')){
     b.setAttribute('aria-label',item.title+' çalışmasını düzenle');
     b.onclick=()=>openEditor(item);
   }
   const sw=tile.querySelector('.visibility');
   sw.setAttribute('aria-checked',String(item.published));
   sw.setAttribute('aria-label',item.title+' yayında');
   sw.querySelector('span').textContent=item.published?'Yayında':'Yayınla';
   sw.onclick=()=>save(item,{...item,published:!item.published},null,false);
   cards.append(tile);
 }
 $('#empty').hidden=!!cards.children.length;
 $('#empty').textContent=query?'Eşleşen çalışma yok.':statusFilter==='draft'?'Henüz taslak yok.':statusFilter==='live'?'Yayında çalışma yok.':'İlk çalışman için Görsel ekle’ye dokun.';
}
$$('[data-status]').forEach(btn=>btn.onclick=()=>{statusFilter=btn.dataset.status;render()});
$('.search input').oninput=render;
function view(prefs){
 $('#portfolio').hidden=prefs;$('#prefs').hidden=!prefs;
 $('#gallery-tab').setAttribute('aria-pressed',String(!prefs));$('#settings-tab').setAttribute('aria-pressed',String(prefs));
}
$('#gallery-tab').onclick=()=>view(false);
$('#settings-tab').onclick=()=>view(true);
function freePreview(){
 if(previewURL)URL.revokeObjectURL(previewURL);
 previewURL='';photo=null;photoID++;
}
function openEditor(item=null){
 freePreview();upload.reset();$('#error').hidden=true;
 editing=item;$('#editor-title').textContent=item?'Çalışmayı düzenle':'Görsel ekle';
 $('#del').hidden=!item;
 $('#draft').textContent=item?.published?'Taslağa al':'Taslak kaydet';
 $('#publish').textContent=item?.published?'Kaydet':'Yayınla';
 $('#prompt').hidden=!!item;$('#swap').hidden=!item;
 $('#hint').textContent='JPG, PNG veya WebP · En fazla 20 MB';
 $('#sample').replaceChildren();$('#upload details').open=false;
 $('.checkline').hidden=!item;
 if(item){
   for(const key of ['title','title_en','category','description','description_en'])fields[key].value=item[key];
   $('#sample').append(cover(item));
 }else fields.category.value='design';
 editor.showModal();editor.scrollTop=0;
}
$('#new').onclick=()=>openEditor();
$('.x').onclick=()=>{if(!busy)editor.close()};
editor.oncancel=e=>{if(busy)e.preventDefault()};
editor.onclose=()=>{freePreview();reading=false;$('#draft').disabled=$('#publish').disabled=busy;};
$('#swap').onclick=$('#choose').onclick=()=>{if(!reading){$('#file').value='';$('#file').click()}};
const drop=$('#drop');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
drop.ondragleave=()=>drop.classList.remove('over');
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');if(!reading&&!busy)readImage(e.dataTransfer.files[0]);};
$('#file').onchange=e=>readImage(e.target.files[0]);

// Downsample on the device, including phone photos. The exported bitmap carries no EXIF metadata.
async function prepare(file){
 if(file.size>20*1024*1024)throw Error('20 MB veya daha küçük bir görsel seç.');
 if(!/^image\/(png|jpeg|webp|heic|heif)$/i.test(file.type))throw Error('JPG, PNG veya WebP biçimini kullan.');
 const input=URL.createObjectURL(file);const img=new Image();
 try{
   img.src=input;
   try{await img.decode();}catch{throw Error('Görsel açılamadı. JPG, PNG veya WebP olarak tekrar seç.');}
   const width=img.naturalWidth,height=img.naturalHeight;
   if(!width||!height||width*height>80000000)throw Error('Lütfen daha düşük çözünürlüklü bir görsel seç.');
   const canvas=document.createElement('canvas');
   const ratio=Math.min(1,2400/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
   const context=canvas.getContext('2d');
   if(!context)throw Error('Görsel hazırlanamadı. Daha küçük bir dosya dene.');
   context.imageSmoothingQuality='high';
   context.drawImage(img,0,0,canvas.width,canvas.height);
   const encode=(mime,q)=>new Promise(resolve=>canvas.toBlob(resolve,mime,q));
   let result=await encode(file.type==='image/jpeg'?'image/jpeg':'image/webp',.91);
   if(!result||result.size>6*1024*1024){
     context.globalCompositeOperation='destination-over';context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
     result=await encode('image/jpeg',.84);
   }
   if(!result||result.size>6*1024*1024)throw Error('Görsel çok büyük. Daha küçük bir dosya seç.');
   return {result,size:canvas.width+' × '+canvas.height};
 }finally{URL.revokeObjectURL(input);}
}
async function readImage(file){
 if(!file)return;
 const token=++photoID;
 reading=true;$('#draft').disabled=$('#publish').disabled=true;
 $('#error').hidden=true;$('#hint').textContent='Görsel hazırlanıyor…';
 try{
   const {result,size}=await prepare(file);
   if(token!==photoID)return;
   if(previewURL)URL.revokeObjectURL(previewURL);
   photo=result;previewURL=URL.createObjectURL(result);const img=new Image();
   img.src=previewURL;img.alt='Seçilen görsel';$('#sample').replaceChildren(img);
   $('#hint').textContent=size+' px · '+Math.max(1,Math.round(result.size/1024))+' KB';
   $('#swap').hidden=false;$('#prompt').hidden=true;
   if(!fields.title.value.trim())fields.title.value=file.name.replace(/\.[a-z0-9]+$/i,'').replace(/[-_]+/g,' ').slice(0,90);
 }catch(err){if(token===photoID){$('#hint').textContent='JPG, PNG veya WebP · En fazla 20 MB';warn(err);}}
 finally{if(token===photoID){reading=false;$('#draft').disabled=$('#publish').disabled=false;}}
}
async function save(previous,info,picture,form){
 if(busy||reading)return;
 lock(true);$('#error').hidden=true;$('#alert').hidden=true;
 const action=info.published?$('#publish'):$('#draft');
 const label=action.textContent;
 if(form)action.textContent='Kaydediliyor…';
 try{
   const saved=await Studio.save(previous,info,picture);
   projects=projects.filter(x=>x.id!==saved.id);
   projects.push(saved);projects.sort((a,b)=>b.position-a.position||b.modified-a.modified);
   if(form){editor.close();statusFilter='all';$('.search input').value='';}
   render();
   note(saved.published?'Çalışma yayında.':'Taslak kaydedildi. Sitede görünmüyor.');
 }catch(e){warn(e);}
 finally{action.textContent=label;lock(false);}
}
upload.onsubmit=e=>{
 e.preventDefault();
 if(reading||busy)return;
 if(!photo&&!editing){warn(Error('Önce bir görsel seç.'));return;}
 if(!fields.title.value.trim()){fields.title.value='';fields.title.reportValidity();return;}
 const info={published:e.submitter?.value==='live',front:fields.front.checked,modified:editing?.modified};
 for(const key of ['title','title_en','description','description_en','category'])info[key]=fields[key].value.trim();
 save(editing,info,photo,true);
};
$('#del').onclick=()=>{
 if(!editing||reading)return;
 $('#confirm p').textContent='“'+editing.title+'” portföyünden kaldırılacak. Bu işlemi geri alamazsın. Sadece gizlemek istersen taslağa alabilirsin.';
 confirmBox.showModal();$('#cancel').focus();
};
$('#cancel').onclick=()=>confirmBox.close();
$('#remove').onclick=async()=>{
 if(busy||!editing)return;
 lock(true);confirmBox.close();
 try{
   await Studio.remove(editing);
   projects=projects.filter(p=>p.id!==editing.id);
   editor.close();render();note('Çalışma silindi.');
 }catch(e){warn(e);}
 finally{lock(false);}
};
profile.onsubmit=async e=>{
 e.preventDefault();if(busy||!settings)return;
 const data={...Object.fromEntries(new FormData(profile)),modified:settings.modified};
 lock(true);$('#alert').hidden=true;
 try{
   const result=await Studio.settings(data);
   if(result.ok){await load();note('Site ayarları güncellendi.');}
 }catch(err){warn(err);}
 finally{lock(false);}
};

const login=$('#login'),verify=$('#verify');
let client,factorId;
function message(text){$('#login-state').textContent=text}
async function attempt(task){
 if(busy)return;
 busy=true;
 const controls=$('#access button');
 controls.forEach(b=>b.disabled=true);
 message('Kontrol ediliyor…');
 try{await task()}
 catch(error){message(error.message||'Tekrar dene.')}
 finally{controls.forEach(b=>b.disabled=false);busy=false}
}
async function authorize(){
 const result=await client.rpc('wlx_admin');
 if(result.error || result.data!==true){
   await client.auth.signOut({scope:'local'});
   $('#secret').textContent='';verify.hidden=true;login.hidden=false;
   throw Error('Bu hesabın yönetim izni yok. Panel kurulumunu ve hesap yetkisini kontrol et.');
 }
 $('#secret').textContent='';$('#access').hidden=true;$('#dashboard').hidden=false;
 await load();
}
async function session(){
 const status=await client.auth.getSession();
 if(status.error)throw status.error;
 if(!status.data.session){login.hidden=false;message('');return}
 const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
 if(assurance.error)throw assurance.error;
 if(assurance.data.currentLevel==='aal2')return authorize();
 login.hidden=true;verify.hidden=false;$('#enroll').hidden=true;$('#secret').textContent='';
 const factors=await client.auth.mfa.listFactors();
 if(factors.error)throw factors.error;
 let factor=factors.data.totp.find(f=>f.status==='verified');
 if(!factor){
   const setup=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'WHATILEX '+Date.now()});
   if(setup.error)throw setup.error;
   factor=setup.data;
   $('#enroll').hidden=false;
   $('#secret').textContent=factor.totp.secret;
 }
 factorId=factor.id;message('');$('#code').focus();
}
login.onsubmit=e=>{e.preventDefault();attempt(async()=>{
 const result=await client.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});
 $('#password').value='';
 if(result.error)throw Error('Giriş başarısız. E-posta ve parolanı kontrol et.');
 await session();
})};
verify.onsubmit=e=>{e.preventDefault();attempt(async()=>{
 const result=await client.auth.mfa.challengeAndVerify({factorId,code:$('#code').value.trim()});
 $('#code').value='';
 if(result.error)throw Error('Doğrulama başarısız. Yeni kodu dene.');
 await authorize();
})};
$('#back').onclick=$('#signout').onclick=async()=>{
 const result=await client.auth.signOut({scope:'local'});
 if(result.error){alert('Çıkış yapılamadı. Bağlantıyı kontrol edip tekrar dene.');return}
 location.reload();
};
if(Studio.configured){
 attempt(async()=>{client=await Studio.client(true);login.hidden=false;await session()});
}else{
 message('Panel henüz bağlanmadı. Paket içindeki KURULUM.txt dosyasını takip et. Supabase ayarları tamamlandığında buradan giriş yapabilirsin.');
}

