'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const TAGS = { kanit: 'Kanıt', cikarim: 'Çıkarım', varsayim: 'Varsayım' };
const blankG = () => ({ baslik: '', cumleler: [{ t: '', tag: '' }, { t: '', tag: '' }] });
const DEF = { ad: '', no: '', durum: '', komp: '', soru: '', plan: '', bas: VAKA.initial||'', faal:'', yat:'', finans:'', hat:'', gelir:'', karar: '', g: [blankG(), blankG(), blankG()], alt: '', uyg: '', risk: [{ t: '', tag: '' }], step: 0, gi: 0 };
let S;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const words = s => (String(s || '').trim().match(/[0-9A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû%’'.,-]+/g) || []).filter(w => /[0-9A-Za-zÇĞİÖŞÜçğıöşü]/.test(w)).length;
/* ---------- Kelime sayısı ---------- */
const allText = () => [S.durum, S.komp, S.soru, S.karar, ...S.g.flatMap(g => [g.baslik, ...g.cumleler.map(c => c.t)]), S.alt, S.plan, S.uyg, ...S.risk.map(c => c.t)];
const wcount = () => allText().reduce((a, s) => a + words(s), 0);
const CASE_NUMS=new Set(VAKA.values.map(String).map(normNum));
const numbers=['bas','faal','yat','finans','hat','gelir'];
const amount=t=>{let x=String(t||'').replace(/\s/g,'').replace('−','-');if(!/^[+-]?(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d{1,2})?)$/.test(x))return null;
if(x.includes(',')||/\.\d{3}/.test(x)) x=x.replace(/\./g,'').replace(',','.');
const val=Number(x);return Number.isFinite(val)&&Math.abs(val)<1000000?val:null};
const fmt=n=>n==null?'—':n.toLocaleString('tr-TR',{minimumFractionDigits:1,maximumFractionDigits:2});
function hesap(){
 let a=numbers.map(k=>amount(S[k]));
 const end=a.slice(0,4).includes(null)?null:a.slice(0,4).reduce((x,y)=>x+y,0);
 const liq=end==null||a[4]==null?null:end+a[4];
 return {a,end,liq};
}
function normNum(tok) {
  // "12.3" → "12,3" (ondalık nokta), "1300" → "1.300", "12,30" → "12,3"
  let s = tok;
  if (/^\d+\.\d{1,2}$/.test(s)) s = s.replace('.', ',');
  let [i, d] = s.split(',');
  i = i.replace(/\./g, '');
  if (i.length > 3 && !(+i >= 1800 && +i <= 2100)) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (d !== undefined) { d = d.replace(/0+$/, ''); if (!d) d = undefined; }
  return d === undefined ? i : i + ',' + d;
}
function numIssues(text) {
  const out = []; if(!CASE_NUMS.size)return out;
  const re = /(\d[\d.,]*\d|\d)/g; let m;
  while ((m = re.exec(text))) {
    let tok = m[1].replace(/[.,]$/, '');
    const before = text.slice(Math.max(0, m.index - 8), m.index).toLocaleLowerCase('tr');
    if (/(tablo|şekil|bölüm|ç)\s*$/.test(before)) continue;
    if (/^\d$/.test(tok) && text[m.index - 1] !== '%') continue;
    if (/^(19|20)\d\d$/.test(tok)) continue; // yıllar tarih denetiminde
    const n = normNum(tok);
    if (CASE_NUMS.has(n) || CASE_NUMS.has(tok)) continue;
    if (/^\d+,\d+$/.test(n) && CASE_NUMS.has(n.replace(/,(\d)$/, ',$10'))) continue;
    out.push(tok);
  }
  return out;
}

function later(t){
  if(!VAKA.cutoff)return false;
  const cutoff=Number(VAKA.cutoff.replaceAll('-',''));
  const months='ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık'.split(' ');
  const s=t.toLocaleLowerCase('tr-TR');
  for(const m of s.matchAll(/(?:\b(\d{1,2})\s+)?([a-zğıöçşü]+)\s+(20\d\d)\b/gu)){
    const month=months.indexOf(m[2])+1;
    if(month&&+m[3]*10000+month*100+Number(m[1]||1)>cutoff)return true;
  }
  for(const m of s.matchAll(/\b(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)\b/g))
    if(+m[3]*10000+Number(m[2])*100+Number(m[1])>cutoff)return true;
  return [...s.matchAll(/\b20\d{2}\b/g)].some(m=>Number(m[0])>Math.floor(cutoff/10000));
}
function checks() {
  const C = [], n = wcount();
  C.push({ s: S.ad.trim() && S.no.trim() ? 'ok' : 'bad', t: 'Ad ve öğrenci numarası', d: S.ad.trim() && S.no.trim() ? '' : 'Adım 1\'de doldurun.' });
  const kw = words(S.karar);
  C.push({ s: !S.karar.trim() ? 'bad' : kw > 45 ? 'warn' : 'ok', t: 'Ana karar', d: !S.karar.trim() ? 'Piramidin tepesi boş.' : kw > 45 ? `Ana karar ${kw} kelime: tek ve kısa bir cümleye indirmeyi deneyin.` : '' });
  C.push({ s: S.durum.trim() && S.komp.trim() ? 'ok' : 'warn', t: 'Durum ve karmaşıklık', d: S.durum.trim() && S.komp.trim() ? '' : 'Giriş eksik kalmış.' });
  const gb = S.g.filter(g => g.baslik.trim()).length;
  C.push({ s: gb === 3 ? 'ok' : 'bad', t: 'Üç gerekçe', d: gb === 3 ? '' : `${gb}/3 gerekçe yazıldı.` });
  const noK = S.g.map((g, i) => g.cumleler.some(c => c.t.trim() && c.tag === 'kanit') ? 0 : i + 1).filter(Boolean);
  C.push({ s: noK.length ? 'warn' : 'ok', t: 'Her gerekçede en az bir kanıt', d: noK.length ? 'Kanıtsız gerekçe: ' + noK.join(', ') : '' });
  const all = [...S.g.flatMap(g => g.cumleler), ...S.risk].filter(c => c.t.trim());
  const un = all.filter(c => !c.tag).length;
  C.push({ s: un ? 'warn' : all.length ? 'ok' : 'bad', t: 'Cümle etiketleri', d: un ? `${un} cümle etiketsiz.` : all.length ? `${all.filter(c => c.tag === 'kanit').length} kanıt · ${all.filter(c => c.tag === 'cikarim').length} çıkarım · ${all.filter(c => c.tag === 'varsayim').length} varsayım` : 'Henüz cümle yok.' });
  if (all.length && !all.some(c => c.tag === 'varsayim')) C.push({ s: 'warn', t: 'Varsayım', d: 'Hiç varsayım etiketlemediniz. Kabul ettiğiniz koşulları belirtin.' });
  C.push({ s: n >= 400 && n <= 600 ? 'ok' : 'warn', t: 'Uzunluk', d: n < 400 ? `${n} kelime: ${400 - n} kelime daha gerekli.` : n > 600 ? `${n} kelime: ${n - 600} kelime fazla.` : `${n} kelime` });
  const ev=all.filter(c=>c.tag==='kanit'), refs=S.g.map((g,i)=>g.cumleler.some(c=>c.tag==='kanit'&&/(?:tablo|şekil|bölüm)\s*\d+/i.test(c.t.toLocaleLowerCase('tr')))?0:i+1).filter(Boolean);
  const nums=[...new Set(ev.flatMap(c=>numIssues(c.t)))].slice(0,10);
  const ck=(v,t,d)=>C.push({s:v?'ok':'warn',t,d:v?'':d});
  ck(S.soru.trim(),'Karar sorusu','Girişte soruyu açıkça yazın.');
  ck(refs.length===0,'Kanıtlarda tablo, şekil veya bölüm numarası','Kaynak numarası eksik olan gerekçeler  '+refs.join(', '));
  if(nums.length)C.push({s:'warn',t:'Kanıtlardaki sayılar',d:'Metinde aynı biçimde bulunamayan değerler  '+nums.join(', ')+'. Kendi hesabınızı çıkarım olarak etiketleyin.'});
  if(ev.some(c=>later(c.t)))C.push({s:'warn',t:VAKA.date+' bilgi sınırı',d:'İleri tarihli bir kanıt var. O gün bilinen planlarla sonradan gerçekleşen sonuçları ayırın.'});
  ck(S.alt.trim(),'Seçeneklerin karşılaştırılması','Bir alternatifle iki ortak ölçüt kullanarak karşılaştırın.');
  if(VAKA.cash){
  const {a,end,liq}=hesap();
  ck(!a.includes(null)&&a[0]>=0&&a[4]>=0&&a[5]>=0,'Nakit planı','Bütün alanlara tutar girin. Başlangıç nakdi, kalan limit ve gelir eksi olamaz.');
  if(Number.isFinite(VAKA.limit)&&a[4]>VAKA.limit)C.push({s:'warn',t:'Kredi limiti',d:'Mevcut kapasiteyi aşan kısım için yeni finansman varsayımınızı belirtin.'});
  if(end!=null&&end<0)C.push({s:'warn',t:'Finansman açığı',d:'Eksi nakit bakiyesini nasıl karşılayacağınızı açıklayın.'});
  }
  ck(S.plan.trim(),VAKA.plan,'Kararınızı dayandırdığınız varsayımları belirtin.');
  ck(/\d/.test(S.uyg)&&S.risk.some(c=>c.t.trim()),'İzleme ve risk','Sayısal eşik, izleme tarihi ve etiketlenmiş risk cümlesi ekleyin.');
  return C;
}
function clip(s, n) { s = (s || '').trim().replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function wrapSVG(s, max) { const w = s.split(' ').flatMap(x=>x.match(new RegExp('.{1,'+max+'}','gu'))||[]), L = []; let l = ''; for (const x of w) { if ((l + ' ' + x).trim().length > max) { if (l) L.push(l); l = x; } else l = (l + ' ' + x).trim(); } if (l) L.push(l); return L; }
function pyramidSVG() {
  const top = wrapSVG(clip(S.karar, 117) || 'Ana karar', 39).slice(0, 3);
  let o = `<svg viewBox="0 0 360 250" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system,Segoe UI,Roboto,Arial,sans-serif">`;
  o += `<rect x="20" y="6" width="320" height="${22 + top.length * 15}" rx="10" fill="#18364B"/>`;
  top.forEach((l, i) => o += `<text x="180" y="${26 + i * 15}" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">${esc(l)}</text>`);
  const yb = 28 + top.length * 15;
  S.g.forEach((g, i) => {
    const x = 6 + i * 118, cx = x + 55;
    o += `<path d="M180 ${yb} V${yb + 14} H${cx} V${yb + 28}" fill="none" stroke="#087E83" stroke-width="1.5"/>`;
    const L = wrapSVG(clip(g.baslik, 57) || `Gerekçe ${i + 1}`, 15).slice(0, 4);
    o += `<rect x="${x}" y="${yb + 28}" width="110" height="${16 + 4 * 13}" rx="8" fill="#fff" stroke="#087E83" stroke-width="1.5"/>`;
    L.forEach((l, j) => o += `<text x="${cx}" y="${yb + 44 + j * 13}" text-anchor="middle" fill="#14232F" font-size="10" font-weight="600">${esc(l)}</text>`);
    const cs = g.cumleler.filter(c => c.t.trim()), k = cs.filter(c => c.tag === 'kanit').length, c2 = cs.filter(c => c.tag === 'cikarim').length, v = cs.filter(c => c.tag === 'varsayim').length;
    const y3 = yb + 28 + 16 + 52 + 10;
    [['K', k, '#087E83'], ['Ç', c2, '#18364B'], ['V', v, '#C9661A']].forEach(([a, b, col], j) => {
      o += `<rect x="${x + 4 + j * 35}" y="${y3}" width="32" height="20" rx="10" fill="${b ? col : '#DCE9EC'}"/><text x="${x + 20 + j * 35}" y="${y3 + 14}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${b ? '#fff' : '#5B6B78'}">${a} ${b}</text>`;
    });
  });
  return o + `</svg>`;
}

/* ---------- PDF (tarayıcıda; kütüphanesiz) ---------- */
const PW = 1240, PH = 1754, SC = 1.3, M = 96, FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans","Helvetica Neue",Arial,sans-serif';

function layoutPages() {
  const pages = []; let ctx, y;
  const now = new Date(), stamp = now.toLocaleDateString('tr-TR') + ' ' + now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  function newPage() {
    const c = document.createElement('canvas'); c.width = PW * SC; c.height = PH * SC;
    ctx = c.getContext('2d'); ctx.scale(SC, SC); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
    ctx.textBaseline = 'alphabetic';
    pages.push(c);
    if (pages.length === 1) {
      ctx.fillStyle = '#18364B'; ctx.fillRect(0, 0, PW, 190);
      ctx.fillStyle = '#087E83'; ctx.fillRect(0, 190, PW, 8);
      ctx.fillStyle = '#fff'; ctx.font = `800 30px ${FONT}`; ctx.fillText('BURDUR MEHMET AKİF ERSOY ÜNİVERSİTESİ', M, 78);
      ctx.font = `500 23px ${FONT}`; ctx.fillStyle = '#CFE3E8'; ctx.fillText('Ekonomi ve Finans Bölümü  /  Ekonomi ve Finansta Vaka Analizi', M, 118);
      ctx.fillText('Minto Piramidi Karar Raporu  ·  '+VAKA.name+' Vakası', M, 152);
      y = 258;
      ctx.fillStyle = '#18364B'; ctx.font = `800 40px ${FONT}`; ctx.fillText(VAKA.name+' Yönetim Kuruluna Karar Raporu', M, y,PW-2*M); y += 44;
      ctx.fillStyle = '#5B6B78'; ctx.font = `400 23px ${FONT}`; ctx.fillText('Karar tarihi    '+VAKA.date, M, y); y += 34;
      ctx.fillStyle = '#F1F6F7'; roundRect(M, y, PW - 2 * M, 92, 14); ctx.fill();
      ctx.fillStyle = '#5B6B78'; ctx.font = `700 17px ${FONT}`;
      ctx.fillText('AD SOYAD', M + 26, y + 34); ctx.fillText('ÖĞRENCİ NO', M + 480, y + 34); ctx.fillText('OLUŞTURULDU', M + 720, y + 34);
      ctx.fillStyle = '#14232F'; ctx.font = `700 25px ${FONT}`;
      ctx.fillText(S.ad || '—', M + 26, y + 70,436); ctx.fillText(clip(S.no, 16) || '—', M + 480, y + 70,215);
      ctx.font = `500 21px ${FONT}`; ctx.fillText(stamp + '  ·  ' + wcount() + ' kelime', M + 720, y + 70,303);
      y += 128;
    } else {
      ctx.fillStyle = '#18364B'; ctx.font = `700 18px ${FONT}`; ctx.fillText(VAKA.name+' · Minto karar raporu', M, 64);
      ctx.fillStyle = '#5B6B78'; ctx.font = `400 18px ${FONT}`; const r = `${clip(S.ad, 40)} · ${clip(S.no, 16)}`; ctx.fillText(r, PW - M - ctx.measureText(r).width, 64);
      ctx.fillStyle = '#C9D5DB'; ctx.fillRect(M, 80, PW - 2 * M, 2);
      y = 128;
    }
  }
  function roundRect(x, yy, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r); ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath(); }
  function lines(text, font, maxW) {
    ctx.font = font; const out = [];
    String(text || '').split(/\n+/).forEach(par => {
      const w = par.trim().split(/\s+/); let l = '';
      w.flatMap(x=>{let a=[],v='';for(const c of x){if(ctx.measureText(v+c).width>maxW){a.push(v);v=''}v+=c}return a.concat(v)}).forEach(x => { const t = l ? l + ' ' + x : x; if (ctx.measureText(t).width > maxW && l) { out.push(l); l = x; } else l = t; });
      if (l) out.push(l);
    });
    return out;
  }
  const BOTTOM = PH - 110;
  function need(h) { if (y + h > BOTTOM) newPage(); }
  function heading(t) { need(90); y += 18; ctx.fillStyle = '#087E83'; ctx.fillRect(M, y - 22, 6, 28); ctx.fillStyle = '#18364B'; ctx.font = `800 28px ${FONT}`; ctx.fillText(t, M + 18, y); y += 40; }
  function para(text, o = {}) {
    const x = M + (o.indent || 0), w = PW - M - x - (o.padR || 0), lh = o.lh || 34, font = o.font || `400 24px ${FONT}`;
    const L = lines(text || '—', font, w - (o.tag ? 132 : 0));
    L.forEach((l, i) => {
      need(lh+(i===0&&o.label?26:0));
      if (i === 0 && o.label) { ctx.fillStyle = '#5B6B78'; ctx.font = `700 17px ${FONT}`; ctx.fillText(o.label.toLocaleUpperCase('tr-TR'), x, y); y += 26; need(lh); }
      if (i === 0 && o.tag) {
        const col = { kanit: '#087E83', cikarim: '#18364B', varsayim: '#C9661A' }[o.tag] || '#B8322A';
        const tx = o.tag ? TAGS[o.tag] : 'ETİKETSİZ';
        ctx.fillStyle = col; roundRect(x, y - 21, 118, 28, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 15px ${FONT}`; const tw = ctx.measureText((tx || 'Etiketsiz').toLocaleUpperCase('tr-TR')).width; ctx.fillText((tx || 'Etiketsiz').toLocaleUpperCase('tr-TR'), x + 59 - tw / 2, y - 2);
      }
      ctx.fillStyle = o.color || '#14232F'; ctx.font = font; ctx.fillText(l, x + (o.tag ? 132 : 0), y); y += lh;
    });
    y += o.after ?? 12;
  }
  function untaggedPara(c) { para(c.t, { tag: c.tag || 'x', indent: 24 }); }

  newPage();
  // Piramit
  heading('Piramit');
  const topL = lines(clip(S.karar,260) || '—', `700 23px ${FONT}`, PW - 2 * M - 60);
  const th = 34 + topL.length * 31;
  need(th + 230);
  ctx.fillStyle = '#18364B'; roundRect(M, y, PW - 2 * M, th, 14); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `700 23px ${FONT}`; topL.forEach((l, i) => { const tw = ctx.measureText(l).width; ctx.fillText(l, PW / 2 - tw / 2, y + 38 + i * 31); });
  y += th;
  const bw = (PW - 2 * M - 40) / 3, bh = 170;
  ctx.strokeStyle = '#087E83'; ctx.lineWidth = 3;
  S.g.forEach((g, i) => {
    const bx = M + i * (bw + 20), cx = bx + bw / 2;
    ctx.beginPath(); ctx.moveTo(PW / 2, y); ctx.lineTo(PW / 2, y + 20); ctx.lineTo(cx, y + 20); ctx.lineTo(cx, y + 40); ctx.stroke();
    ctx.fillStyle = '#F1F6F7'; roundRect(bx, y + 40, bw, bh, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#087E83'; ctx.font = `800 16px ${FONT}`; ctx.fillText('GEREKÇE ' + (i + 1), bx + 18, y + 70);
    const L = lines(g.baslik || '—', `600 19px ${FONT}`, bw - 36).slice(0, 5);
    ctx.fillStyle = '#14232F'; ctx.font = `600 19px ${FONT}`; L.forEach((l, j) => ctx.fillText(l, bx + 18, y + 100 + j * 25));
  });
  y += 40 + bh + 30;

  heading('Giriş');
  para(S.durum, { label: 'Durum' });
  para(S.komp, { label: 'Karmaşıklık' });
  para(S.soru, { label: 'Soru', font: `600 24px ${FONT}` });
  para(S.karar, { label: 'Cevap · Ana karar', font: `700 24px ${FONT}`, color: '#18364B', after: 18 });

  S.g.forEach((g, i) => {
    heading('Gerekçe ' + (i + 1));
    para(g.baslik, { font: `700 24px ${FONT}`, color: '#18364B', after: 14 });
    g.cumleler.filter(c => c.t.trim()).forEach(untaggedPara);
    y += 6;
  });
  heading('En güçlü alternatifle karşılaştırma'); para(S.alt);
  if(VAKA.cash){
  need(315);
  heading('Nakit planı   /   '+VAKA.currency);
  const {a,end,liq}=hesap();
  [['Başlangıç nakdi',a[0],'Faaliyet akışı',a[1]],['Yatırım akışı',a[2],'Finansman ve diğer',a[3]],['Dönem sonu nakdi',end,'Kalan kredi limiti',a[4]],['Dönem sonu likiditesi',liq,VAKA.revenue,a[5]]].forEach((row,i)=>{
    ctx.fillStyle=i%2?'#F1F6F7':'#E4F0F1';ctx.fillRect(M,y-26,PW-2*M,45);ctx.fillStyle='#18364B';ctx.font='600 21px '+FONT;
    for (let j=0;j<2;j++){const bx=M+j*(PW-2*M)/2;ctx.fillText(row[2*j],bx+12,y+4);const t=fmt(row[2*j+1]);ctx.fillText(t,bx+(PW-2*M)/2-22-ctx.measureText(t).width,y+4)}
    y+=46;
  });y+=28;}
  para(S.plan,{label:VAKA.plan});
  heading('Uygulama ve izleme'); para(S.uyg);
  heading('Riskler'); S.risk.filter(c => c.t.trim()).forEach(untaggedPara); if (!S.risk.some(c => c.t.trim())) para('—');

  // Kontrol özeti
  const C = checks();
  heading('Otomatik kontrol özeti');
  para('Bu bölüm biçim ve tutarlılık kontrolü için otomatik oluşturuldu. Puanlama öğretim elemanına aittir.', { font: `italic 400 19px ${FONT}`, color: '#5B6B78', lh: 28 });
  C.forEach(c => {
    const d = c.d.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    para(`${c.s === 'ok' ? '✓' : '!'}  ${c.t}${d ? ': ' + d : ''}`, { font: `400 19px ${FONT}`, lh: 27, after: 4, color: c.s === 'ok' ? '#1E7F4F' : c.s === 'warn' ? '#8A5A00' : '#B8322A' });
  });

  // altbilgi
  pages.forEach((c, i) => {
    const x = c.getContext('2d');
    x.fillStyle = '#C9D5DB'; x.fillRect(M, PH - 78, PW - 2 * M, 1.5);
    x.fillStyle = '#5B6B78'; x.font = `400 16px ${FONT}`;
    x.fillText('Ekonomi ve Finansta Vaka Analizi    /    Ders tasarımı ve içerik    Dr. Hakan Kırbaş', M, PH - 48);
    const p = `${i + 1} / ${pages.length}`; x.fillText(p, PW - M - x.measureText(p).width, PH - 48);
  });
  return pages;
}

function toJpeg(c) { return new Promise((r, j) => c.toBlob(b => b ? b.arrayBuffer().then(a => r(new Uint8Array(a)), j) : j(new Error('sayfa görüntüsü oluşturulamadı')), 'image/jpeg', 0.86)); }
async function buildPdf(pages) {
  const enc = new TextEncoder(), chunks = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  put(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
  const n = pages.length, W = 595.28, H = 841.89;
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  for (let i = 0; i < n; i++) {
    const p = 3 + i * 3, jpg = await toJpeg(pages[i]);
    const cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(p, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`));
    obj(p + 1, () => put(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(p + 2, () => { put(`<< /Type /XObject /Subtype /Image /Width ${pages[i].width} /Height ${pages[i].height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); put(jpg); put('\nendstream'); });
  }
  const info = 3 + n * 3;
  obj(info, () => put('<< /Title (Minto Karar Raporu) /Producer (Minto Rapor Atolyesi) >>'));
  const xref = len, size = info + 1;
  let x = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  put(x + `trailer\n<< /Size ${size} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
const asciiName = s => (s || '').replace(/[ğĞ]/g, m => m === 'ğ' ? 'g' : 'G').replace(/[üÜ]/g, m => m === 'ü' ? 'u' : 'U').replace(/[şŞ]/g, m => m === 'ş' ? 's' : 'S').replace(/ı/g, 'i').replace(/İ/g, 'I').replace(/[öÖ]/g, m => m === 'ö' ? 'o' : 'O').replace(/[çÇ]/g, m => m === 'ç' ? 'c' : 'C').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');

const MintoReport=(()=>{
  function fields(s){
    const valid=(cond)=>{if(!cond)throw new Error('Beklenmeyen rapor biçimi. Alan uzunluklarını ve cümle sayısını denetleyin.')};
    const field=(t,n=5000)=>valid(typeof t==='string'&&t.length<=n);
    valid(s&&typeof s==='object'&&!Array.isArray(s));
    const clean=clone(DEF);
    for(const k of Object.keys(DEF))if(typeof DEF[k]==='string'){
      field(s[k],k==='ad'?80:k==='no'?16:numbers.includes(k)?32:5000);clean[k]=s[k];
    }
    const sentences=a=>{
      valid(Array.isArray(a)&&a.length>=1&&a.length<=40);
      return a.map(c=>{field(c.t,2000);valid(['','kanit','varsayim','cikarim'].includes(c.tag));return {t:c.t,tag:c.tag}});
    };
    valid(Array.isArray(s.g)&&s.g.length===3);
    clean.g=s.g.map(g=>{field(g.baslik,500);return {baslik:g.baslik,cumleler:sentences(g.cumleler)}});
    clean.risk=sentences(s.risk);
    if(Number.isInteger(s.gi)&&s.gi>=0&&s.gi<=2)clean.gi=s.gi;
    if(Number.isInteger(s.step)&&s.step>=0&&s.step<=4)clean.step=s.step;
    return clean;
  }
  // Taslağın alan yapısı sınırlıdır. Teslimin toplam boyut sınırı düzenlemeyi engellemez.
  function restore(raw){return fields(JSON.parse(raw))}
  function validate(s){
    const clean=fields(s);
    if(allChars(clean)>15000)throw new Error('Rapor çok uzun. Metni 15.000 karakterin altına indirin.');
    return clean;
  }
  function withState(s,fn){const old=S;try{S=s;return fn()}finally{S=old}}
  function allChars(s){return withState(s,()=>allText().join('').length)}
  function read(body){if(typeof body!=='string'||body.length>50000)throw new Error('Rapor boyutu geçersiz.');return validate(JSON.parse(body))}
  function inspect(s){return withState(s,()=>({count:wcount(),checks:checks(),svg:pyramidSVG(),end:hesap().end,liq:hesap().liq}))}
  async function pdf(s){const pages=withState(s,layoutPages);try{return await buildPdf(pages)}finally{pages.forEach(c=>{c.width=c.height=1})}}
  return {read,inspect,pdf,validate,restore};
})();
