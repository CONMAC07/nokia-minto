/* =========================================================
   J.C. Penney quizi · canlı bağlantı katmanı
   İki arka uç: firebase (gerçek ders) · local (aynı tarayıcıda prova ve sınama)
   Veri yapısı (jcp/<PIN>/…):
     host                    sunucu ekranının kimliği
     state                   herkese açık oyun durumu (açık soru, süre, kapanan sorunun doğrusu)
     priv/<uid>/me           {name, no, at}      yalnızca öğrencinin kendisi ve sunucu okur
     priv/<uid>/ans/<qk>     {a, t}              bir kez yazılır
     priv/<uid>/txt/<qk>     {v, t}              bir kez yazılır
     priv/<uid>/left/<qk>    {s, t}              soru açıkken sayfadan ayrıldı
     priv/<uid>/res          sonuç fişi (sunucu yazar)
     fin                     kesinleşmiş sonuç kaydı (sunucu yazar; değişmez)
     rep                     öğretim elemanı raporu (sunucu yazar; yalnızca yönetici hesabı okur)
     live                    canlı sayılar (sunucu yazar; yönetici okur)
     cmd                     öğretim elemanı telefonundan komut (yönetici yazar; sunucu uygular)
   Yerel arka uç, Firebase kurallarının yapacağı denetimi kendisi uygular:
   yanıt yalnızca soru açıkken, durdurulmamışken, süre dolmadan ve ilk kez kabul edilir.
   ========================================================= */
'use strict';
const NET = (() => {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let mode = 'local', uid = null, offset = 0, fb = null, db = null, off = false, waiters = [];
  const LS = 'jq:';
  const chan = ('BroadcastChannel' in window) ? new BroadcastChannel('jcp-quiz') : null;
  const subs = new Set();
  function lget(path) {
    const pre = LS + path, out = {}; let leaf;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k === pre) leaf = JSON.parse(localStorage.getItem(k));
      else if (k.startsWith(pre + '/')) {
        const parts = k.slice(pre.length + 1).split('/'); let o = out;
        parts.slice(0, -1).forEach(p => { o = o[p] = o[p] || {}; });
        o[parts[parts.length - 1]] = JSON.parse(localStorage.getItem(k));
      }
    }
    return leaf !== undefined ? leaf : (Object.keys(out).length ? out : null);
  }
  function lset(path, val) {
    const pre = LS + path;
    Object.keys(localStorage).filter(k => k === pre || k.startsWith(pre + '/')).forEach(k => localStorage.removeItem(k));
    if (val !== null && val !== undefined) {
      const walk = (p, v) => {
        if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(p + '/' + k, x));
        else if (v !== null && v !== undefined) localStorage.setItem(LS + p, JSON.stringify(v));
      };
      walk(path, val);
    }
    fire(path); if (chan) chan.postMessage(path);
  }
  function fire(path) { if (off) return; subs.forEach(s => { if (path.startsWith(s.path) || s.path.startsWith(path)) s.cb(lget(s.path)); }); }
  if (chan) chan.onmessage = e => fire(e.data);
  function lwatch(path, cb) { const s = { path, cb }; subs.add(s); if (!off) cb(lget(path)); return () => subs.delete(s); }
  /* yerel modda bağlantı kopması benzetimi (yalnızca sınama için; gerçek modda etkisizdir) */
  function testOffline(b) {
    if (mode !== 'local') return;
    off = !!b;
    if (!off) { waiters.splice(0).forEach(f => f()); subs.forEach(s => s.cb(lget(s.path))); }
  }
  const online = () => off ? new Promise(r => waiters.push(r)) : Promise.resolve();

  /* cred verilirse (öğretim elemanı girişi) e-posta ve parolayla, verilmezse adsız oturumla bağlanır */
  async function init(cred) {
    const cfg = window.QUIZ_FIREBASE;
    if (cfg && cfg.apiKey) {
      const [app, auth, rtdb] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
      /* öğretim elemanı girişi ayrı bir uygulama adıyla açılır: aynı tarayıcıdaki öğrenci sekmesinin
         adsız oturumu ile birbirinin yerine geçmez (Firebase oturumu uygulama adına göre saklar) */
      const a = cred ? app.initializeApp(cfg, 'ogretim') : app.initializeApp(cfg);
      const au = auth.getAuth(a);
      const u = cred ? await auth.signInWithEmailAndPassword(au, cred.email, cred.pass) : await auth.signInAnonymously(au);
      uid = u.user.uid; db = rtdb.getDatabase(a); fb = rtdb;
      fb.onValue(fb.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
      mode = 'firebase';
    } else {
      /* her pencere ya da çerçeve ayrı bir katılımcı; yenilemede aynı kimlik korunur */
      const m = /^jq-uid:(\w+)$/.exec(window.name || '');
      uid = m ? m[1] : 'u' + Math.random().toString(36).slice(2, 10);
      window.name = 'jq-uid:' + uid; mode = 'local';
    }
    return { mode, uid };
  }
  const now = () => Date.now() + offset;
  const g = (pin, p = '') => 'jcp/' + pin + (p ? '/' + p : '');
  const stamp = () => mode === 'firebase' ? fb.serverTimestamp() : now();
  function get(path) { return mode === 'firebase' ? fb.get(fb.ref(db, path)).then(s => s.val()) : Promise.resolve(lget(path)); }
  function set(path, v) { return mode === 'firebase' ? fb.set(fb.ref(db, path), v) : Promise.resolve(lset(path, v)); }
  function watch(path, cb) { return mode === 'firebase' ? fb.onValue(fb.ref(db, path), s => cb(s.val())) : lwatch(path, cb); }

  /* ---------- sunucu ekranı ---------- */
  async function hostCreate() {
    for (let k = 0; k < 12; k++) {
      const pin = String(1000 + Math.floor(Math.random() * 9000));
      if (await get(g(pin, 'host'))) continue;
      try { await set(g(pin, 'host'), uid); return pin; } catch (e) { /* başkasına ait */ }
    }
    throw new Error('Boş PIN bulunamadı');
  }
  const hostOf = pin => get(g(pin, 'host'));
  const setState = (pin, st) => set(g(pin, 'state'), st);
  const getState = pin => get(g(pin, 'state'));
  const onPriv = (pin, cb) => watch(g(pin, 'priv'), v => cb(v || {}));
  const getPriv = pin => get(g(pin, 'priv')).then(v => v || {});
  const setRep = (pin, rep) => set(g(pin, 'rep'), rep);
  /* birden çok yolu tek işlemde yazar (Firebase'de ya hepsi yazılır ya hiçbiri) */
  function multi(pin, obj) {
    const clean = JSON.parse(JSON.stringify(obj));
    if (mode === 'firebase') return fb.update(fb.ref(db, g(pin)), clean);
    Object.entries(clean).forEach(([k, v]) => lset(g(pin, k), v)); return Promise.resolve();
  }
  /* reddedilen kaydın tamamı silinir: kimlik, yanıtlar, ayrılma kayıtları ve fiş. Yeniden katılım boş bir kayıtla başlar. */
  const dropMe = (pin, id) => set(g(pin, 'priv/' + id), null);
  const setFin = (pin, v) => set(g(pin, 'fin'), v);
  const getFin = pin => get(g(pin, 'fin'));
  const setLive = (pin, v) => set(g(pin, 'live'), v);
  const onLive = (pin, cb) => watch(g(pin, 'live'), cb);
  const onCmd = (pin, cb) => watch(g(pin, 'cmd'), cb);
  const sendCmd = (pin, c) => set(g(pin, 'cmd'), { ...c, id: now() + '-' + Math.random().toString(36).slice(2, 7) });
  const onRep = (pin, cb) => watch(g(pin, 'rep'), cb);
  const setRes = (pin, id, res) => set(g(pin, 'priv/' + id + '/res'), res);

  /* ---------- telefon ---------- */
  const mine = (pin, p = '') => g(pin, 'priv/' + uid + (p ? '/' + p : ''));
  const gameExists = async pin => !!(await get(g(pin, 'host')));
  async function join(pin, name, no) {
    if (mode !== 'firebase' && (lget(g(pin, 'state')) || {}).lock) throw new Error('lock');   /* kesinleşmiş oturuma katılım kapalıdır */
    return set(mine(pin, 'me'), { name, no, at: stamp() });
  }
  const onState = (pin, cb) => watch(g(pin, 'state'), cb);
  const onMine = (pin, cb) => watch(mine(pin), v => cb(v || {}));
  /* Yanıt gönderimi. Bir kez yazılır; yinelenen gönderim ikinci kayıt oluşturmaz.
     Her durumda sunucuda kayıtlı olan yanıtı (yoksa null) döndürür. */
  async function submit(pin, kind, qk, val) {
    await online();
    const path = mine(pin, kind + '/' + qk);
    if (mode === 'firebase') { try { await fb.set(fb.ref(db, path), { ...val, t: stamp() }); } catch (e) { /* kural reddetti */ } }
    else {
      const st = lget(g(pin, 'state'));
      const open = st && st.phase === 'question' && st.qk === qk && !st.paused && now() <= st.end;
      const okVal = kind === 'txt' ? (typeof val.v === 'string' && val.v.length >= 1 && val.v.length <= 280)
        : (Number.isInteger(val.a) && val.a >= 0 && val.a < st.k);
      if (open && okVal && !lget(path) && !lget(mine(pin, 'left/' + qk)) && lget(mine(pin, 'me'))) lset(path, { ...val, t: now() });
    }
    return get(path);
  }
  async function markLeft(pin, qk, s) {
    await online();
    const path = mine(pin, 'left/' + qk);
    if (mode === 'firebase') { try { await fb.set(fb.ref(db, path), { s, t: stamp() }); } catch (e) { /* zaten kayıtlı */ } return; }
    const st = lget(g(pin, 'state'));
    /* ayrılma, başladığı soruya yazılır (o soru kapanmış olsa da); kesinleşmiş oturuma yazılmaz */
    if (st && !st.lock && !lget(path) && !lget(mine(pin, 'ans/' + qk))) lset(path, { s, t: now() });
  }
  return { init, now, get mode() { return mode; }, get uid() { return uid; }, testOffline,
    hostCreate, hostOf, setState, getState, onPriv, getPriv, setRes, setRep, onRep, multi, dropMe, setFin, getFin, setLive, onLive, onCmd, sendCmd,
    gameExists, join, onState, onMine, submit, markLeft };
})();
