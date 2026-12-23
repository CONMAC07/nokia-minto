'use strict';
const LOCAL=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const DEMO=LOCAL&&new URLSearchParams(location.search).get('demo')==='1';
const MintoNet=(()=>{
 const roomPattern=/^[A-Za-z0-9_-]{20}$/;
 const valid=id=>{if(!roomPattern.test(id))throw Error('Geçersiz oturum kodu.')};
 const root='minto/'+VAKA.id;
 function url(id){
   valid(id);const u=new URL(DEMO?'./':MINTO_SITE,location.href);
   u.searchParams.set('v',VAKA.id);u.searchParams.set('s',id);if(DEMO)u.searchParams.set('demo','1');return u.href;
 }
 let libraries, loginAttempt=0;
 function sdk(){
   return libraries??=Promise.all([
     import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
     import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
     import('https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js')
   ]).catch(error=>{libraries=null;throw error});
 }
 async function connect(teacher){
   const [A,F,D]=await sdk();
   const name=teacher?'MintoPanel-'+(++loginAttempt):'MintoOgrenci';
   const app=A.getApps().find(x=>x.name===name)||A.initializeApp(window.MINTODB,name);
   const auth=F.getAuth(app);
   await F.setPersistence(auth,teacher?F.inMemoryPersistence:F.browserLocalPersistence);
   await auth.authStateReady();
   const db=D.getDatabase(app);
   const ref=k=>D.ref(db,root+(k?'/'+k:''));
   const connected=fn=>D.onValue(D.ref(db,'.info/connected'),s=>fn(s.val()===true));
   const logout=async()=>{await F.signOut(auth);await A.deleteApp(app)};
   return {F,D,ref,auth,connected,logout};
 }
 async function teacher(email,password){
   if(!LOCAL||caseMissing)throw Error('Yönetim panelini Mac üzerinden başlatın.');
   if(DEMO)return demoPanel();
   const {F,D,auth,connected,logout,ref}=await connect(true);
   try{await F.signInWithEmailAndPassword(auth,email.trim(),password)}
   catch(error){await logout().catch(()=>{});throw error}
   return {connected,logout,url,
     watch:(ok,fail)=>D.onValue(ref(),s=>ok(s.val()||{}),fail),
     async create(title){
       const id=D.push(ref()).key;valid(id);
       await D.set(ref(id+'/meta'),{title:title.trim(),created:D.serverTimestamp(),open:true});return id;
     },
     async setOpen(id,open){valid(id);await D.set(ref(id+'/meta/open'),open)}
   };
 }
 async function student(id){
   valid(id);
   if(caseMissing)throw Error('Vaka bulunamadı.');
   if(DEMO)return demoStudent(id);
   const {F,D,auth,connected,logout,ref}=await connect(false);
   const user=auth.currentUser?.isAnonymous?auth.currentUser:(await F.signInAnonymously(auth)).user;
   const uid=user.uid,report=ref(id+'/reports/'+uid);
   const previous=async()=> (await D.get(report)).val();
   return {uid,connected,logout,previous,
     meta:(ok,fail)=>D.onValue(ref(id+'/meta'),s=>ok(s.val()),fail),
     async send(body){
       if(auth.currentUser?.uid!==uid)throw Error('Oturum değişti.');
       await D.set(report,{body,submitted:D.serverTimestamp()});
       return await previous();
     }
   };
 }
 // Sadece aynı bilgisayardaki prova sekmeleri, Firebase bağlantısı kurulmaz.
 const demoKey='prova/v1/'+VAKA.id, demoGet=()=>JSON.parse(localStorage.getItem(demoKey)||'{}');
 const demoWrite=state=>{localStorage.setItem(demoKey,JSON.stringify(state));dispatchEvent(new Event('minto-demo'))};
 const demoWatch=fn=>{const run=e=>{if(!e?.key||e.key===demoKey)fn(demoGet())};run();addEventListener('storage',run);addEventListener('minto-demo',run);
  return ()=>{removeEventListener('storage',run);removeEventListener('minto-demo',run)}};
 const demoConnect=fn=>{fn(true);return ()=>{}};
 const newId=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
 function demoPanel(){
   return {url,watch:demoWatch,connected:demoConnect,logout:async()=>{},
     async create(title){const state=demoGet(),id=newId();state[id]={meta:{title,created:Date.now(),open:true},reports:{}};demoWrite(state);return id},
     async setOpen(id,open){valid(id);const state=demoGet();state[id].meta.open=open;demoWrite(state)}
   };
 }
 function demoStudent(id){
   const key=demoKey+'/'+id+'/user',uid=sessionStorage.getItem(key)||newId();sessionStorage.setItem(key,uid);
   const previous=async()=>demoGet()[id]?.reports?.[uid]||null;
   return {uid,previous,connected:demoConnect,logout:async()=>sessionStorage.removeItem(key),
     meta:fn=>demoWatch(state=>fn(state[id]?.meta)),
     async send(body){const state=demoGet(),room=state[id];
       if(!room?.meta.open||room.reports[uid])throw Error('Kapalı oturum veya tamamlanmış teslim.');
       room.reports[uid]={body,submitted:Date.now()};demoWrite(state);return previous()}
   };
 }
 return {teacher,student,url};
})();
