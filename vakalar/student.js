'use strict';
/* ---------- Durum ---------- */

let KEY='',frozen=false,pending=false,sessionOpen=false,online=false,remote=null;
S=clone(DEF);
let saveT,failed=false,draftReady=false;
// İlk okuma tamamlanmadan veya kayıt bozuksa tarayıcı içeriğinin üzerine yazma.
function persist(){if(!KEY||frozen||!draftReady)return;try {localStorage.setItem(KEY,JSON.stringify(S))}catch(e){if(!failed){failed=true;document.querySelector('#store').textContent='Tarayıcı taslağı kaydedemiyor. Sekmeyi kapatmadan PDF oluşturun.'}}}
function save(){if(!pending)$("#ack").checked=false;clearTimeout(saveT);saveT=setTimeout(persist,180);invalidatePdf();refresh()}
addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
const $ = s => document.querySelector(s);
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }
function grow(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; }

/* ---------- Adımlar ---------- */
const secs = [...document.querySelectorAll('section')];
const stepsEl = $('#steps');
secs.forEach((s, i) => { const b = document.createElement('button'); b.textContent = (i + 1) + ' ' + s.dataset.t; b.onclick = () => go(i); stepsEl.appendChild(b); });
function go(i) {
  S.step = Math.max(0, Math.min(secs.length - 1, i)); save();
  secs.forEach((s, j) => s.classList.toggle('on', j === S.step));
  [...stepsEl.children].forEach((b, j) => { b.classList.toggle('on', j === S.step); b.classList.toggle('done', j < S.step); });
  $('#back').disabled = S.step === 0;
  $('#next').textContent = S.step === secs.length - 1 ? 'Başa dön' : 'İleri';
  if (S.step === 2) renderG();
  if (S.step === 3) renderR();
  if (S.step === 4) renderCheck();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  requestAnimationFrame(() => document.querySelectorAll('section.on textarea').forEach(grow));
}
$('#back').onclick = () => {if(S.step===2 && S.gi>0){S.gi--;save();renderG();return}go(S.step - 1)};
$('#next').onclick = () => {if(S.step===2 && S.gi<2){S.gi++;save();renderG();window.scrollTo(0,0);return} go(S.step === secs.length - 1 ? 0 : S.step + 1);};

/* ---------- Basit alanlar ---------- */
document.querySelectorAll('[data-f]').forEach(el => {
  el.value = S[el.dataset.f] || '';
  el.addEventListener('input', () => { S[el.dataset.f] = el.value; if (el.tagName === 'TEXTAREA') grow(el); save(); updWC(); });
});

/* ---------- Cümle listesi bileşeni ---------- */
function sentList(host, arr, ph) {
  host.innerHTML = '';
  arr.forEach((c, i) => {
    const d = document.createElement('div'); d.className = 'sent' + (c.t.trim() && !c.tag ? ' untagged' : '');
    const ta = document.createElement('textarea'); ta.maxLength=2000;ta.value = c.t; ta.placeholder = ph(i);
    ta.addEventListener('input', () => { c.t = ta.value; grow(ta); d.classList.toggle('untagged', !!(c.t.trim() && !c.tag)); save(); updWC(); updTabs(); });
    const bar = document.createElement('div'); bar.className = 'bar';
    Object.entries(TAGS).forEach(([k, v]) => {
      const b = document.createElement('button'); b.className = 'tag ' + k + (c.tag === k ? ' on' : ''); b.textContent = v; b.type = 'button';
      b.onclick = () => { c.tag = c.tag === k ? '' : k; bar.querySelectorAll('.tag').forEach(x => x.classList.toggle('on', x.classList.contains(c.tag) && !!c.tag)); d.classList.toggle('untagged', !!(c.t.trim() && !c.tag)); save(); updTabs(); };
      bar.appendChild(b);
    });
    const del = document.createElement('button'); del.className = 'del'; del.textContent = 'Sil'; del.type = 'button';
    del.onclick = () => { if (arr.length === 1) { c.t = ''; c.tag = ''; } else arr.splice(i, 1); save(); sentList(host, arr, ph); updWC(); updTabs(); };
    bar.appendChild(del);
    d.append(ta, bar); host.appendChild(d);
    requestAnimationFrame(() => grow(ta));
  });
  const add = document.createElement('button'); add.className = 'add'; add.type = 'button'; add.textContent = '+ Cümle ekle';
  add.onclick = () => { if(arr.length>=40)return toast('En fazla 40 cümle ekleyebilirsiniz.');arr.push({ t: '', tag: '' }); save(); sentList(host, arr, ph); const tas = host.querySelectorAll('textarea'); tas[tas.length - 1].focus(); };
  host.appendChild(add);
}

/* ---------- Gerekçeler ---------- */
function updTabs() {
  const t = $('#gtabs'); if (!t.children.length) return;
  S.g.forEach((g, i) => {
    const n = g.cumleler.filter(c => c.t.trim()).length, k = g.cumleler.filter(c => c.t.trim() && c.tag === 'kanit').length;
    t.children[i].querySelector('.c').textContent = n ? `${n} cümle · ${k} kanıt` : 'boş';
  });
}
function renderG() {
  const t = $('#gtabs'); t.innerHTML = '';
  S.g.forEach((g, i) => { const b = document.createElement('button'); b.innerHTML = `Gerekçe ${i + 1}<span class="c"></span>`; b.className = i === S.gi ? 'on' : ''; b.onclick = () => { S.gi = i; save(); renderG(); }; t.appendChild(b); });
  $('#next').textContent=S.gi<2?'Sonraki gerekçe':'Plana geç';updTabs();
  const g = S.g[S.gi], p = $('#gpanel'); p.innerHTML = '';
  const c = document.createElement('div'); c.className = 'card';
  c.innerHTML = `<label>Gerekçe ${S.gi + 1} <small>· ana kararı destekleyen tek bir iddia</small></label>`;
  const inp = document.createElement('textarea'); inp.maxLength=500;inp.value = g.baslik; inp.placeholder=VAKA.reasons[S.gi];
  inp.style.fontWeight = '600'; inp.style.minHeight = '56px';
  inp.addEventListener('input', () => { g.baslik = inp.value; grow(inp); save(); updWC(); });
  c.appendChild(inp);
  const lab = document.createElement('label'); lab.innerHTML = 'Destekleyen cümleler <small>· her birini etiketleyin</small>'; c.appendChild(lab);
  const host = document.createElement('div'); c.appendChild(host);
  sentList(host, g.cumleler, i => i === 0 ? 'Örn. vaka dosyasındaki bir rakam ya da olgu (Tablo/Şekil)...' : 'Bu kanıttan ne sonuç çıkarıyorsunuz?');
  p.appendChild(c);
  requestAnimationFrame(() => grow(inp));
}
function renderR() { sentList($('#rpanel'), S.risk, () => 'Bir risk ya da uygulama koşulu...'); }

function updWC() { const n = wcount(), e = $('#wc'); e.textContent = n; e.style.color = n < 400 ? 'var(--navy)' : n <= 600 ? 'var(--ok)' : 'var(--red)'; }
function updateCash(){
 const {a,end,liq}=hesap();
 const bad=numbers.some((k,i)=>S[k].trim()&&a[i]===null);
 $('#calc').textContent=bad?'Geçersiz tutarı düzeltin. Örnek yazım 1.234,5 veya -120,5.':'Dönem sonu nakdi   '+fmt(end)+'   /   Likidite   '+fmt(liq);
}
numbers.forEach(k=>document.getElementById(k).addEventListener('input',updateCash));updateCash();
function renderCheck() {
  const n = wcount();
  $('#wc2').innerHTML = `<b style="color:var(--navy);font-size:18px">${n}</b> kelime`;
  $('#wbar').style.width = Math.min(100, n / 7) + '%';
  $('#wbar').style.background = n < 400 ? 'var(--teal)' : n <= 600 ? 'var(--ok)' : 'var(--red)';
  $('#checks').innerHTML = checks().map(c => `<div class="chk ${c.s}"><span class="i">${c.s === 'ok' ? '✓' : '!'}</span><div><b>${c.t}</b>${c.d ? `<div class="d">${c.d}</div>` : ''}</div></div>`).join('');
  $('#pyr').innerHTML = pyramidSVG();
}
let pdfFile = null, pdfGen = 0;
function invalidatePdf() { window.__pdfReady=false;pdfGen++; if (pdfFile) { pdfFile = null; $('#ready').classList.add('hide'); $('#mk').textContent = 'PDF\'yi yeniden hazırla'; } }

$('#mk').onclick = async () => {
  if (!S.ad.trim() || !S.no.trim()) { toast('Önce ad ve öğrenci numarasını yazın.'); go(0); setTimeout(() => $('#ad').focus(), 400); return; }
  const b = $('#mk'); b.disabled = true; b.textContent = 'Hazırlanıyor…';
  try {
    const gen = pdfGen;
    const pages = layoutPages();
    const blob = await buildPdf(pages);
    if (gen !== pdfGen) { b.disabled = false; b.textContent = 'PDF\'yi yeniden hazırla'; toast('Hazırlarken metin değişti; PDF\'yi yeniden hazırlayın.'); return; }
    const name = `${VAKA.id}_Minto_${asciiName(S.ad) || 'Ogrenci'}_${asciiName(S.no) || 'No'}.pdf`;
    pdfFile = new File([blob], name, { type: 'application/pdf' });
    const th = $('#thumbs'); th.innerHTML = '';
    pages.forEach(c => { const im = new Image(); im.src = c.toDataURL('image/jpeg', .5); th.appendChild(im); });
    $('#ready').classList.remove('hide');
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [pdfFile] }));
    $('#share').classList.toggle('hide', !canShare);
    $('#dlhint').textContent = 'Teslim için ayrıca yukarıdaki düğmeyi kullanın.';
    b.textContent = `PDF hazır · ${pages.length} sayfa · ${(blob.size / 1024 / 1024).toFixed(1)} MB`;
    window.__pdfReady = true;
  } catch (e) { b.textContent = 'PDF\'yi hazırla'; toast('PDF oluşturulamadı: ' + e.message); }
  b.disabled = false;
};
$('#share').onclick = async () => {
  if (!pdfFile) return;
  try { await navigator.share({ files: [pdfFile], title: VAKA.name+' Minto raporu', text: `${VAKA.name} Minto raporu · ${S.ad} · ${S.no}` }); toast('Paylaşım menüsü açıldı.'); }
  catch (e) { if (e.name !== 'AbortError') { toast('Paylaşım açılamadı. PDF’yi indirmeyi deneyin.'); } }
};
$('#dl').onclick = () => {
  if (!pdfFile) return;
  const u = URL.createObjectURL(pdfFile), a = document.createElement('a');
  a.href = u; a.download = pdfFile.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
  toast('PDF indirildi: ' + pdfFile.name);
};
$('#reset').onclick = () => {
  if (!confirm('Bu telefondaki taslak silinsin mi? Bu işlem geri alınamaz.')) return;
  try { localStorage.removeItem(KEY); } catch (e) {toast('Taslak silinemedi. Tarayıcı ayarlarını denetleyin.');return}
  draftReady=true;failed=false;put('store','Taslak bu tarayıcıya kaydedilir.');
  S = clone(DEF); document.querySelectorAll('[data-f]').forEach(el => el.value = S[el.dataset.f] || ''); invalidatePdf(); updWC(); updateCash(); go(0);
};

const session=new URLSearchParams(location.search).get('s')||'';
let room='',errorMsg='',stopMeta,stopNet;
function put(id,v){$('#'+id).textContent=v??''}
function status(t,bad=false){put('status',t);$('#status').classList.toggle('bad',bad)}
function refresh(){
  if(frozen)return;
  const ack=$('#ack').checked;
  $('#send').disabled=pending||!sessionOpen||!online||!ack;
  $('#send').textContent=pending?'Teslim onayı bekleniyor…':DEMO?'Prova teslimi yap':'Raporu teslim et';
  if(!remote)return;
  const label=room?room+' · ':'';
  status(label+(!online?'Bağlantı bekleniyor':!sessionOpen?'Teslime kapalı':'Teslime açık'),!online||!sessionOpen);
  put('message',pending?'Onay gelene kadar sayfayı açık tutun.':errorMsg||(!online?'Bağlantı kurulunca tekrar deneyin.':!sessionOpen?'Oturum şu anda teslim almıyor. PDF kopyanızı indirebilirsiniz.':'Öğrenci numaranızı kontrol edin. Her tarayıcı oturumunda bir rapor teslim edebilirsiniz.'));
}
function populate(){
 document.title=VAKA.name+' · Minto karar raporu';
 $('#demo').hidden=!DEMO;
 put('title',VAKA.name+'   /   Minto Atölyesi');put('asof',VAKA.date+'   /   Yönetim kurulu');
 put('task',VAKA.task);put('intro',VAKA.intro+' Yönetim kuruluna 400–600 kelimelik bir karar raporu yazın.');
 $('#options').hidden=!VAKA.options.length;
 VAKA.options.forEach((label,i)=>{const span=document.createElement('span'),b=document.createElement('b');b.textContent=String.fromCharCode(65+i);span.append(b,document.createTextNode(label));$('#opts').append(span)});
 put('optionHint',VAKA.optionsHint);put('cutoff','Yalnızca vaka metnini ve '+VAKA.date+' için tanımlanan kurul verilerini kullanın.');
 $('#karar').placeholder=VAKA.recommend;$('#alt').placeholder=VAKA.alternative;
 $('#cashBlock').hidden=!VAKA.cash;
 put('period',VAKA.period);put('unit','Birim olarak '+VAKA.currency+' kullanın. Çıkışlara eksi işareti koyun. Değişim yoksa 0 yazın. Bu kutudaki sayılar kelime sayısına girmez.');
 put('rev',VAKA.revenue);put('cashHint',VAKA.cashHint);put('planLabel',VAKA.plan);$('#plan').placeholder=VAKA.planHint;
 if(!VAKA.values.length)$('#checks + .hint').textContent='Kontroller hatırlatma amaçlıdır. Birim, tarih ve hesapları kendiniz doğrulayın.';
 if(DEMO)$('#store').parentNode.lastChild.textContent=' Bu denemede bilgiler sadece bu tarayıcıda saklanır. Firebase’e iletilmez.';
 document.querySelectorAll('textarea[data-f]').forEach(el=>el.maxLength=5000);
 numbers.forEach(k=>$('#'+k).maxLength=32);
 $('#steps').hidden=true;
}
function clearLocal(){
  clearTimeout(saveT);
  try{
    const raw=localStorage.getItem(KEY);
    if(raw!==null){MintoReport.restore(raw);localStorage.removeItem(KEY)}
  }catch{} // Okunamayan kayda yalnızca öğrencinin açık sıfırlama eylemi dokunabilir.
}
function receipt(record){
 if(!record||!Number.isFinite(record.submitted)||typeof record.body!=='string')throw Error('Onay okunamadı');
 const done=MintoReport.read(record.body);
 frozen=true;stopMeta?.();stopNet?.();clearLocal();S=done;
 $('#work').hidden=$('nav').hidden=$('#steps').hidden=true;
 $('#work').inert=false;$('#receipt').hidden=false;
 put('received',DEMO?'Prova tamamlandı':'Raporunuz teslim edildi');
 status(VAKA.name+'   /   '+room);
 put('proof',(DEMO?'Gerçek teslim yapılmadı. ':'')+'Kayıt zamanı '+new Date(record.submitted).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})+' · '+wcount()+' kelime · Öğrenci no …'+S.no.trim().slice(-4));
 $('#localPDF').onclick=async()=>{
    const btn=$('#localPDF');btn.disabled=true;
    try{const blob=await MintoReport.pdf(S),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=VAKA.id+'_Minto_'+asciiName(S.no)+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
    catch{toast('Rapor alındı. PDF oluşturulamadı.')}finally{btn.disabled=false}
 };
 if(DEMO)put('leaveHint','Bu yerel provada gerçek değerlendirme PDF’si yayımlanmaz. Çıkış yaparsanız prova teslim oturumunuz kapanır.');
 $('#leave').onclick=async()=>{
   if(!confirm(DEMO?'Çıkıştan sonra bu prova teslim oturumuna yeniden erişemezsiniz. Çıkış yapmak istiyor musunuz?':'Çıkıştan sonra bu anonim teslim oturumuna yeniden erişemezsiniz. Kişisel cihazınızda değerlendirme PDF’sini daha sonra açmak için sekmeyi kapatmanız yeterli. Ortak cihazdaysanız çıkış yapın. Çıkış yapmak istiyor musunuz?'))return;
   const btn=$('#leave');btn.disabled=true;
   try{await remote.logout();location.replace(location.pathname+'?v='+encodeURIComponent(VAKA.id))}
   catch{btn.disabled=false;toast('Çıkış yapılamadı. Yeniden deneyin.')}
 };
 window.scrollTo(0,0);
}
$('#ack').onchange=()=>{errorMsg='';refresh()};
$('#send').onclick=async()=>{
 if(!MintoFocus.sync()||pending||frozen||!remote||!online||!sessionOpen||!$('#ack').checked)return;
 if(!S.ad.trim()||!S.no.trim()){go(0);toast('Ad ve öğrenci numaranızı girin.');return}
 if(!S.karar.trim()){go(1);toast('Ana kararınızı yazın.');return}
 let body;
 try{body=JSON.stringify(MintoReport.validate(S));MintoReport.read(body)}catch(e){errorMsg=e.message;refresh();return}
 pending=true;errorMsg='';persist();refresh();
 for(const el of [$('#work'),$('nav'),$('#steps')])el.inert=true;
 try{receipt(await remote.send(body))}
 catch{
   try{const prev=await remote.previous();if(prev){receipt(prev);return}}catch{}
   errorMsg='Teslim onaylanmadı. Bağlantıyı ve oturumun açık olduğunu kontrol edin. Taslağınızı koruyarak yeniden deneyebilirsiniz.';
 }finally{
   pending=false;for(const el of [$('#work'),$('nav'),$('#steps')])el.inert=false;
   refresh();MintoFocus.sync()
 }
};
window.addEventListener('beforeunload',e=>{if(pending&&!frozen){e.preventDefault();e.returnValue=''}});
async function start(){
 populate();
 if(caseMissing||!/^[A-Za-z0-9_-]{20}$/.test(session)||(!DEMO&&location.protocol!=='https:')){
   if(!caseMissing){$('#lobby').hidden=false;put('question',VAKA.task)}
   status('Raporu açmak için derste gösterilen güncel QR kodunu okutun.',true);return
 }
 const warn=setTimeout(()=>status('Bağlantı gecikti. İnternet bağlantınızı kontrol edin.',true),12000);
 try{
  remote=await MintoNet.student(session);
  KEY=['minto-v1',DEMO?'prova':'ders',VAKA.id,session,remote.uid].join('/');
  const prev=await remote.previous();
  if(prev){receipt(prev);return}
  let hadDraft=false;
  try{
    const raw=localStorage.getItem(KEY);
    if(raw!==null){S=MintoReport.restore(raw);hadDraft=true}
    draftReady=true;
  }catch{
    put('store','Taslak okunamadı. Üzerine yazılmayacak. Yeni yanıtlar bu sekmede kalır. Otomatik kayıt için önce mevcut taslağı son adımda silin.');
  }
  document.querySelectorAll('[data-f]').forEach(el=>el.value=S[el.dataset.f]||'');
  updWC();updateCash();
  stopNet=remote.connected(value=>{online=value;refresh()});
  stopMeta=remote.meta(meta=>{
    if(!meta){sessionOpen=false;refresh();status('Bu oturum bulunamadı. Güncel QR kodunu okutun.',true);return}
    room=meta.title;sessionOpen=meta.open===true;errorMsg='';
    if($('#work').hidden&&(sessionOpen||hadDraft)){
      $('#work').hidden=$('nav').hidden=$('#steps').hidden=false;go(S.step||0);
    }refresh()
  },()=>{sessionOpen=false;refresh();status('Oturuma erişilemedi. Öğretim elemanınıza bildirin.',true)});
 }catch{status('Rapor bağlantısı doğrulanamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin. Sorun sürerse öğretim elemanınıza bildirin.',true)}
 finally{clearTimeout(warn)}
}
start();

