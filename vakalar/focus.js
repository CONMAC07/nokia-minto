'use strict';
// JCPenney 17 Aralık • puansız uzun raporda süre cezası uygulanmaz.
const MintoFocus=(()=>{
 let blurred=false,blocked=false,wasEditing=false,knownHeight=0,knownWidth=0,previous='';
 const cover=document.querySelector('#cover'),work=document.querySelector('#work');
 const mobile=/Android/i.test(navigator.userAgent);
 function small(){
   if(!mobile||screen.height<=0||screen.width<=0)return false;
   const e=document.documentElement,w=e.clientWidth,h=e.clientHeight;
   if(w/screen.width<0.7)return true;
   const typing=document.activeElement?.matches('textarea,input[type="text"],input:not([type])');
   const keyboard=typing&&knownHeight>0&&Math.abs(w-knownWidth)<8&&knownHeight>h&&window.outerHeight>=0.65*screen.height;
   if(h/screen.height<0.6&&!keyboard)return true;
   if(!typing&&h/screen.height>=.6){knownWidth=w;knownHeight=h}
   return false;
 }
 function reason(){
   if(work.hidden||frozen||!KEY)return '';
   if(document.hidden||blurred||!document.hasFocus())return 'Başka bir pencere etkin';
   if(small())return 'Pencere çok küçük';
   return '';
 }
 function sync(){
   const why=reason(),next=!!why;
   if(next&&!blocked){
      persist();
      wasEditing=!!document.activeElement?.matches('textarea,input');
      previous=document.activeElement?.id||'';
   }
   blocked=next;
   cover.hidden=!next;
   if(next)document.querySelector('#why').textContent=why;
   for(const el of [work,document.querySelector('nav'),document.querySelector('#steps')])el.inert=blocked||pending;
   if(!next&&wasEditing&&!pending){wasEditing=false;if(previous)document.getElementById(previous)?.scrollIntoView({block:'center',behavior:'instant'})}
   return !next;
 }
 function capture(e){
   if(!work.hidden&&!frozen&&!pending&&(!sync()||cover.contains(e.target))){
      if(e.type==='pointerdown'&&document.hasFocus()&&!document.hidden){blurred=false;sync()}
      e.preventDefault();e.stopImmediatePropagation();
   }
 }
 addEventListener('blur',()=>{blurred=true;sync()});
 addEventListener('focus',()=>{blurred=false;sync()});
 addEventListener('resize',sync);
 addEventListener('pageshow',()=>{blurred=!document.hasFocus();sync()});
 document.addEventListener('visibilitychange',()=>{blurred=document.hidden||!document.hasFocus();sync()});
 window.visualViewport?.addEventListener('resize',sync);
 for(const evt of ['click','pointerdown','beforeinput','keydown','paste','drop','submit'])document.addEventListener(evt,capture,true);
 new MutationObserver(sync).observe(work,{attributes:true,attributeFilter:['hidden']});
 sync();
 return {sync};
})();
