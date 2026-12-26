'use strict';
// Massagera: two-person chat. Firebase Realtime Database + anonymous auth.
// No phone numbers or codes live in this file; the rules check them on the server.
var CFG={apiKey:"AIzaSyBM9sk1kr5d7FHX-MfFHhVBJa6YRIf4qIE",authDomain:"massagera-chat.firebaseapp.com",databaseURL:"https://massagera-chat-default-rtdb.europe-west1.firebasedatabase.app",projectId:"massagera-chat",storageBucket:"massagera-chat.firebasestorage.app",messagingSenderId:"910920075462",appId:"1:910920075462:web:fc979f61341f697b172fc7"};
var NAMES={fares:'فارس',saleh:'صالح'},SLOTS=['fares','saleh'];
var EDIT_MS=15*60*1000,DAY=86400000;
var $=function(i){return document.getElementById(i)};
var N=window.Native||null;
firebase.initializeApp(CFG);
var auth=firebase.auth(),db=firebase.database(),SV=firebase.database.ServerValue;
var sentMap={};try{sentMap=JSON.parse(localStorage.mz_sent||'{}')||{}}catch(e){sentMap={}}
function markSent(id){sentMap[id]=1;try{var k=Object.keys(sentMap);if(k.length>400){k.slice(0,k.length-400).forEach(function(x){delete sentMap[x]})}localStorage.mz_sent=JSON.stringify(sentMap)}catch(e){}}
function isMine(m){return !!sentMap[m.id]||m.from===me}
var me=null,other=null,uid=null,offset=0,msgs={},profiles={},streak=null,gstate={},stickers=[],inChat=false,unread=0,lastSeen=+(localStorage.mz_seen||0),tab='home',recorder=null,recStart=0,recTimer=null,audioEl=null,playingId=null;
var EMOJI='😀😁😂🤣😊😍🥰😘😎🤩🥳😏😴🤔😮😢😭😡🥺😅🙃😇🤗🤭🙄😬😉😋🤤🤪😜🫶❤️🧡💛💚💙💜🖤🤍💔🔥✨⭐🌙☀️🌹🌸🎉🎶🎧☕🍕🍫🍉⚽🎮👍👎👏🙏💪👀🫡🤝👋✌️🤞💯✅❌😈👑🦋🌊'.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
var COLORS=['#f7d6a8','#ffd1c4','#cfe8d5','#cfdcf7','#e7d0f2','#f7ecb0'];
var PRESET=[{e:'😂',t:'ضحكت',c:0},{e:'❤️',t:'بحبك',c:1},{e:'😴',t:'تعبان',c:3},{e:'☕',t:'قهوة؟',c:0},{e:'🎮',t:'نلعب؟',c:2},{e:'🔥',t:'جامد',c:1},{e:'🌙',t:'تصبح على خير',c:3},{e:'✅',t:'خلاص',c:2}];
function plural(n,one,two,many,many11){n=Math.abs(+n||0);if(n===1)return one;if(n===2)return two;return ad(n)+' '+((n>=3&&n<=10)?many:(many11||one))}
function ad(s){return String(s).replace(/\d/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d]})}
function now(){return Date.now()+offset}
function dk(t){var d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function tm(t){var d=new Date(t),h=d.getHours(),m=d.getMinutes();return '<bdi dir="ltr" class="tz">'+ad((h%12||12))+'<span class="cl">:</span>'+ad((m<10?'0':'')+m)+'</bdi> '+(h<12?'ص':'م')}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function toast(t){var e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(function(){e.classList.remove('on')},2400)}
var APPVER='2.8.3';
function show(id){['boot','login','main','chat','wait'].forEach(function(s){$(s).classList.toggle('on',s===id)})}
function sysDark(){try{if(N&&N.isDark)return !!N.isDark()}catch(e){}try{return !!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){return false}}
function theme(t,save){if(!t)t=localStorage.mz_theme||(sysDark()?'D':'N');if(save)localStorage.mz_theme=t;$('app').setAttribute('data-theme',t);document.querySelector('meta[name=theme-color]').content={N:'#F3F5F7',D:'#111827',A:'#f1e4cc',B:'#0a0810',C:'#eddec2'}[t]||'#F3F5F7';if(N&&N.setTheme)try{N.setTheme(t)}catch(e){}}
theme();
try{var mqDark=window.matchMedia('(prefers-color-scheme: dark)');var onMq=function(){if(!localStorage.mz_theme)theme(mqDark.matches?'D':'N')};mqDark.addEventListener?mqDark.addEventListener('change',onMq):(mqDark.addListener&&mqDark.addListener(onMq))}catch(e){}
db.ref('.info/serverTimeOffset').on('value',function(s){offset=s.val()||0});

// ---------- login ----------
function normPhone(v){v=String(v).replace(/[^\d]/g,'');if(v.indexOf('0020')===0)v=v.slice(2);if(v.length===11&&v[0]==='0')v='20'+v.slice(1);if(v.length===10&&v[0]==='1')v='20'+v;return v}
function setErr(t){$('err').textContent=t||''}
$('go').onclick=async function(){
  var phone=normPhone($('phone').value),code=$('code').value.trim().toLowerCase();// enrollment secrets are lowercase-only
  if(phone.length<11||!code){setErr('اكتب رقمك والكود');return}
  $('go').disabled=true;setErr('');
  try{
    var u=auth.currentUser;if(!u){u=(await auth.signInAnonymously()).user}
    var slot=null;
    var want=null;try{want=localStorage['mz_slot_'+phone]||null}catch(e){}
    var order=(want&&SLOTS.indexOf(want)>=0)?[want].concat(SLOTS.filter(function(x){return x!==want})):SLOTS.slice();
    for(var i=0;i<order.length&&!slot;i++){
      try{await db.ref('claim/'+order[i]).set({uid:u.uid,code:code,phone:phone});slot=order[i]}catch(e){}
    }
    if(!slot){setErr('الرقم أو الكود غلط');$('go').disabled=false;return}
    localStorage.mz_slot=slot;try{localStorage['mz_slot_'+phone]=slot}catch(e){}
    start(u)
  }catch(e){setErr('مفيش نت أو حصلت مشكلة، جرب تاني');$('go').disabled=false}
};
async function findSlot(u){
  var s=localStorage.mz_slot;if(s&&SLOTS.indexOf(s)>=0)return s;
  for(var i=0;i<SLOTS.length;i++){try{await db.ref('chat/state/'+SLOTS[i]+'/seen').set(now());return SLOTS[i]}catch(e){}}
  return null;
}
var autoTried=false,joinTimer=null,joinDone=false;
function requestLink(u){
  show('wait');
  if(joinTimer)return;
  joinTimer=setInterval(async function(){
    if(!joinDone){
      try{await db.ref('join/'+u.uid).set({ts:SV.TIMESTAMP,v:APPVER,dev:(navigator.userAgent||'').slice(0,80)});joinDone=true;setErr2('')}
      catch(e){setErr2('مفيش نت، بنحاول تاني…')}
    }
    var s;try{s=await findSlot(u)}catch(e){s=null}
    if(s){clearInterval(joinTimer);joinTimer=null;localStorage.mz_slot=s;start(u)}
  },5000);
}
function setErr2(t){var e=$('waiterr');if(e)e.textContent=t||''}
$('havecode').onclick=function(){show('login')};
auth.onAuthStateChanged(async function(u){
  if(!u){
    if(!autoTried){autoTried=true;try{await auth.signInAnonymously();return}catch(e){}}
    show('login');return
  }
  var s;try{s=await findSlot(u)}catch(e){s=null}
  if(!s){requestLink(u);return}
  localStorage.mz_slot=s;start(u);
});
var started=false;
function start(u){
  if(started)return;started=true;uid=u.uid;me=localStorage.mz_slot;other=me==='fares'?'saleh':'fares';
  if(N&&N.setSession)try{N.setSession(CFG.apiKey,CFG.databaseURL,u.refreshToken,me,NAMES[other])}catch(e){}
  show('main');listen();render();setTab('home');
  setInterval(function(){if($('main').classList.contains('on')&&tab==='home')renderHome();updPresence()},30000);
}

// ---------- data ----------
function listen(){
  db.ref('chat/messages').orderByChild('ts').limitToLast(200).on('child_added',function(s){msgs[s.key]=s.val();onMsg(s.key,true)});
  db.ref('chat/messages').on('child_changed',function(s){msgs[s.key]=s.val();if(inChat)drawMsgs()});
  db.ref('chat/messages').on('child_removed',function(s){delete msgs[s.key];if(inChat)drawMsgs();render()});
  db.ref('chat/streak').on('value',function(s){streak=s.val();checkBreak();render();if(inChat)drawCStreak()});
  db.ref('chat/games').on('value',function(s){gstate=s.val()||{};if(tab==='games')renderGames()});
  db.ref('chat/state/'+me+'/stickers').on('value',function(s){stickers=s.val()||[];if(!Array.isArray(stickers))stickers=Object.keys(stickers).map(function(k){return stickers[k]});if($('tray').classList.contains('on'))drawTray()});
  db.ref('chat/state/'+other+'/online').on('value',function(s){otherOnline=s.val()||0;if(inChat)drawHead()});
  db.ref('chat/state/'+other+'/seen').on('value',function(s){otherSeen=s.val()||0;if(inChat)drawMsgs()});
  db.ref('chat/state/'+other+'/typing').on('value',function(s){otherTyping=s.val()||0;if(inChat)drawHead()});
  sweep();
  ['fares','saleh'].forEach(function(sl){
    db.ref('chat/state/'+sl+'/rx').on('value',function(s){rxRaw[sl]=s.val()||{};rebuildRx();if(inChat)drawMsgs()});
    db.ref('chat/state/'+sl+'/pin').on('value',function(s){pinRaw[sl]=s.val()||{};rebuildPins();if(inChat){drawMsgs();drawPin()}});
  });
  db.ref('profiles').on('value',function(s){profiles=s.val()||{};if(inChat)drawHead();if(tab==='home')renderHome();if(tab==='set')renderSet()});
  updPresence();
}
var otherOnline=0,otherSeen=0,rx={},pins={},otherTyping=0,replyTo=null,rrOn=(localStorage.mz_rr!=='0'),lastTyping=0;
function updPresence(){if(!me)return;var ref=db.ref('chat/state/'+me+'/online');if(hideSeen){ref.remove();ref.onDisconnect().remove();return}ref.set(SV.TIMESTAMP);ref.onDisconnect().set(SV.TIMESTAMP)}
document.addEventListener('visibilitychange',function(){if(N&&N.setFg)try{N.setFg(!document.hidden)}catch(e){}if(!document.hidden)updPresence()});
function sorted(){return Object.keys(msgs).map(function(k){var m=msgs[k];m.id=k;return m}).filter(function(m){return !ttlH||(now()-(m.ts||0)<ttlH*3600000)}).sort(function(a,b){return (a.ts||0)-(b.ts||0)})}
function sweep(){if(!ttlH||!me)return;var cut=now()-ttlH*3600000;Object.keys(msgs).forEach(function(k){var m=msgs[k];if(m.from===me&&(m.ts||0)<cut)db.ref('chat/messages/'+k).remove().catch(function(){})})}
function onMsg(id,initial){
  var m=msgs[id];if(!m)return;
  if(m.from!==me&&(m.ts||0)>lastSeen&&!inChat){unread++}
  if(m.type==='fx'&&!playedFx[id]){playedFx[id]=1;playFx(m.fx)}
  if(inChat){drawMsgs();markSeen();sweep()}
  render();
}
function markSeen(){var l=sorted();if(l.length){lastSeen=Math.max(lastSeen,l[l.length-1].ts||0);localStorage.mz_seen=lastSeen;if(N&&N.seen)try{N.seen(lastSeen)}catch(e){}if(rrOn)db.ref('chat/state/'+me+'/seen').set(lastSeen)}unread=0}
function preview(m){if(!m)return 'مفيش رسائل لسه';var t=String(m.text||'').replace(/^[.،,\s]+|[.،,\s]+$/g,'').trim();var p=t||(m.type==='voice'?'رسالة صوتية':m.type==='sticker'?'استيكر':m.type==='photo'?'صورة':m.type==='fx'?'تأثير':'');if(!p)return m.from===me?'أنت: آخر رسالة':'آخر رسالة';return (m.from===me?'أنت: ':'')+p}
function level(c){return Math.floor(c/50)+1}
function sstate(){
  var s=streak||{},c=s.count||0,last=s.last||0;
  if(s.broken||(last&&now()-last>DAY))return {off:true,c:s.broken?(s.brokenCount||0):c,last:last,lost:true};
  return {off:!c,c:c,last:last};
}
function checkBreak(){
  var s=streak;if(!s||s.broken||!s.last)return;
  if(now()-s.last>DAY){db.ref('chat/streak').transaction(function(x){if(x&&!x.broken&&x.last&&Date.now()+offset-x.last>DAY){x.broken=true;x.brokenCount=x.count;x.brokenAt=x.last+DAY;x.count=0}return x})}
}
function bump(){
  var t=now();
  db.ref('chat/streak').transaction(function(x){
    var s=x||{count:0,days:{}};
    var t2=Date.now()+offset;
    if(s.broken||!s.last||t2-s.last>DAY){
      if(s.broken&&s.brokenCount){return s}
      s={count:1,last:t2,days:{}};s.days[dk(t2)]=1;return s;
    }
    if(dk(t2)!==dk(s.last)){s.count=(s.count||0)+1}
    s.last=t2;s.days=s.days||{};s.days[dk(t2)]=1;return s;
  });
}
function restoreStreak(){
  var s=streak;if(!s||!s.broken)return;
  var l=sorted().filter(function(m){return m.from===other&&m.ts>(s.brokenAt||0)});
  if(!l.length){toast('لازم '+NAMES[other]+' يرد الأول');return}
  db.ref('chat/streak').transaction(function(x){if(!x||!x.broken)return x;x.count=x.brokenCount||1;x.broken=false;x.last=Date.now()+offset;x.days=x.days||{};x.days[dk(x.last)]=1;delete x.brokenCount;delete x.brokenAt;return x});
  toast('رجع الاستريك');
}
function sobj(){var s=sstate(),p=s.c?(s.c%50===0?100:(s.c%50)*2):0;return '<div class="sobj'+(s.off?' off':'')+'" style="--p:'+p+'" role="img" aria-label="'+ad(p)+'٪ من هدف '+ad(s.c)+'"><div class="n"><b class="tz">'+ad(p)+'٪</b></div></div>'}
var LVW=['الأول','التاني','التالت','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
function lvTxt(c){var l=level(c);return 'المستوى '+(LVW[l-1]||ad(l))}
function stopDays(){var b=(streak&&streak.brokenAt)||(streak&&streak.last)||now();return Math.max(1,Math.round((now()-b)/DAY))}
function stopDaysTxt(){var d=stopDays();return d===1?'يوم':d===2?'يومين':plural(d,'يوم واحد','يومين','أيام','يوم')}
function stopTxt(){return 'متوقف من '+stopDaysTxt()}
function sinfo(){
  var s=sstate();
  if(s.lost)return {k:'الاستريك وقف',d:stopTxt()}
  if(!s.c)return {k:'ابدأ الاستريك',d:'أول رسالة النهارده بتبدأه.'}
  var left=50-(s.c%50);var rem=Math.max(0,DAY-(now()-s.last)),h=Math.floor(rem/3600000),mi=Math.floor((rem%3600000)/60000);
  var mtxt=mi?' و'+plural(mi,'دقيقة واحدة','دقيقتين','دقائق','دقيقة'):'';
  var left_txt=plural(left,'يوم واحد','يومين','أيام','يوم');
  var rem_txt=h?(plural(h,'ساعة واحدة','ساعتين','ساعات','ساعة')+mtxt):plural(mi,'دقيقة واحدة','دقيقتين','دقائق','دقيقة');
  return {k:'استريك '+lvTxt(s.c),d:'المستوى الجاي بعد '+left_txt+'. عندك '+rem_txt+' تحافظ على الاستريك.'}
}

// ---------- render ----------
function render(){if(!me)return;if(tab==='home')renderHome();else if(tab==='games')renderGames();else renderSet()}
function setTab(t){tab=t;['home','games','set'].forEach(function(k){$('p-'+k).style.display=k===t?'':'none'});document.querySelectorAll('.nav button').forEach(function(b){b.classList.toggle('on',b.dataset.t===t)});render()}
document.querySelectorAll('.nav button').forEach(function(b){b.onclick=function(){setTab(b.dataset.t)}});
setInterval(function(){if(me&&tab==='home'&&!inChat)renderHome()},60000);
var WDAYS=['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
function renderHome(){
  var l=sorted(),last=l[l.length-1],s=sstate(),days=(streak&&streak.days)||{};
  var todayKey=dk(now()),dots='',litn=0;
  for(var d=0;d<7;d++){var t=now()-d*DAY,k=dk(t),lt=(!s.off&&days[k])?1:0;if(lt)litn++;
    dots+='<div'+(d===0?' class="today"':'')+'><i class="'+(lt?'on':'')+'"></i><span>'+WDAYS[new Date(t).getDay()]+'</span></div>'}
  var stxt;
  if(s.off)stxt='الاستريك متوقف من '+stopDaysTxt();
  else if(s.c)stxt='الاستريك '+ad(s.c)+' '+(((s.c>=3)&&(s.c<=10))?'أيام':'يوم');
  else stxt='لسه مفيش استريك';
  var restore=(streak&&streak.broken)?'<button class="mini" id="restore">رجّعه</button>':'';
  var prog=s.off?'':'<span class="sprog">الأسبوع '+ad(Math.min(litn,7))+'/'+ad(7)+'</span>';
  var cta='<div class="cta"><button class="btn" id="ctaGo">كمّل المحادثة</button><div class="ctah">'+(last?('ردّ على '+NAMES[other]+' وخلّي الاستريك ماشي'):'ابدأ أول محادثة')+'</div></div>';
  $('p-home').innerHTML='<div class="hd"><div class="t">محادثاتك</div></div>'+
   '<div class="sline"><div class="srow1"><span class="stxt">'+stxt+'</span>'+prog+restore+'</div><div class="week">'+dots+'</div></div>'+
   '<div class="card hero" id="openChat"><div class="row">'+avHTML(other,'av')+'<div style="flex:1;min-width:0"><div class="nm">'+NAMES[other]+'</div><div class="pv">'+esc(preview(last))+'</div></div><div class="hmeta"><span class="tm">'+(last?tm(last.ts):'')+'</span>'+(unread?'<span class="badge">'+ad(unread)+'</span>':'')+'</div></div></div>'+
   memCard()+cta;
  $('openChat').onclick=openChat;var g=$('ctaGo');if(g)g.onclick=openChat;var r=$('restore');if(r)r.onclick=restoreStreak;
}
function memCard(){
  var l=sorted();if(!l.length)return '';
  var first=l[0],n=l.length,s=streak||{},days=s.days||{},dn=Object.keys(days).length;
  var d=new Date(first.ts),since=Math.max(1,Math.round((now()-first.ts)/DAY)),txt=ad(d.getDate())+' '+MONTHS[d.getMonth()]+' '+ad(d.getFullYear());
  return '<div class="card mem" style="padding:14px 16px;margin-bottom:14px"><div class="k" style="font-size:11px;letter-spacing:.2px;color:var(--acc);font-weight:900">فاكر؟</div>'+
    '<div style="font-size:14px;font-weight:800;margin-top:3px">أول رسالة بينكم كانت '+txt+'</div>'+
    '<div style="font-size:12.5px;color:var(--sub);margin-top:5px">بقالكم '+plural(since,'يوم واحد','يومين','أيام','يوم')+' مع بعض · بعتوا '+plural(n,'رسالة واحدة','رسالتين','رسائل','رسالة')+'</div></div>';
}
function openChat(){inChat=true;show('chat');applyWp();syncSend();if(N&&N.setFg)try{N.setFg(true)}catch(e){}drawHead();drawCStreak();drawPin();drawMsgs(true);markSeen()}
$('back').onclick=function(){inChat=false;closeTray();show('main');render()};
function drawHead(){var img=photoOf(other),cav=$('cav');if(img){cav.className='av img';cav.style.backgroundImage='url('+img+')';cav.textContent=''}else{cav.className='av';cav.style.backgroundImage='';cav.textContent=NAMES[other][0]}cav.onclick=function(){openPhoto(other)};var pinOn=Object.keys(pins).length,sc=sstate();$('cnm').innerHTML=esc(NAMES[other])+(pinOn?'<span class="hchip">'+ad(sc.c)+' يوم</span>':'');var on=otherOnline&&(now()-otherOnline<45000),typ=otherTyping&&(now()-otherTyping<6000);$('cst').innerHTML=typ?'<span style="color:var(--acc);font-weight:800">بيكتب…</span>':(on?'<span class="dot"></span>متصل دلوقتي':(otherOnline?'آخر ظهور '+tm(otherOnline):''))}
function fitClv(){var e=document.querySelector('#cstreak .clv');if(!e)return;e.style.fontSize='';var cs=getComputedStyle(e),s=parseFloat(cs.fontSize)||12.5,min=9.5;while(e.scrollWidth>e.clientWidth+0.5&&s>min){s-=0.25;e.style.fontSize=s+'px'}}
window.addEventListener('resize',function(){fitClv()});
function drawCStreak(){var s=sstate();$('cstreak').innerHTML=sobj()+'<div style="flex:1;min-width:0"><b>'+(s.off?'الاستريك وقف':'المستوى '+ad(level(s.c)))+'</b>'+(s.lost?' · وقف':'')+(s.off?'':'<div class="clv"><bdi class="tz">'+ad(s.c)+'</bdi> من <bdi class="tz">٥٠</bdi> نقطة</div>')+'</div>'+(streak&&streak.broken?'<button class="btn" id="rs2" style="height:34px;font-size:13px;padding:0 14px">رجّعه</button>':'');var r=$('rs2');if(r)r.onclick=restoreStreak;fitClv()}
var rxRaw={fares:{},saleh:{}},pinRaw={fares:{},saleh:{}},hideSeen=(localStorage.mz_ls==='1'),spd=+(localStorage.mz_spd||1),wp=+(localStorage.mz_wp||0),ttlH=+(localStorage.mz_ttl||0);
function rebuildRx(){rx={};['fares','saleh'].forEach(function(sl){var o=rxRaw[sl]||{};Object.keys(o).forEach(function(mid){rx[mid]=rx[mid]||{};rx[mid][sl]=o[mid]})})}
function rebuildPins(){pins={};['fares','saleh'].forEach(function(sl){var p=pinRaw[sl];if(p&&p.id)pins[p.id]=p})}
function drawPin(){
  var el=$('cpin');if(!el)return;var ids=Object.keys(pins).sort(function(x,y){return (pins[y].ts||0)-(pins[x].ts||0)});
  if(!ids.length){el.innerHTML='';el.classList.remove('on');var cs0=$('cstreak');if(cs0)cs0.classList.remove('hide');return}
  var id=ids[0],m=msgs[id],txt=m?((m.text||'').slice(0,80)||(m.type==='voice'?'رسالة صوتية':m.type==='photo'?'صورة':'استيكر')):'رسالة قديمة';
  el.innerHTML='<div style="flex:1;min-width:0"><b>مثبتة</b><span>'+esc(txt)+'</span></div><button class="ic" id="unpin">✕</button>';
  el.classList.add('on');var cs=$('cstreak');if(cs)cs.classList.add('hide');el.onclick=function(e){if(e.target.id==='unpin'){var pm=pinRaw[me]||{};if(pm.id===id)db.ref('chat/state/'+me+'/pin').remove();return}jumpTo(id)};
}
function setReply(id){var m=msgs[id];if(!m)return;replyTo=m;var el=$('rep');
  el.innerHTML='<div style="flex:1;min-width:0"><b>'+(m.from===me?'أنت':NAMES[m.from])+'</b><span>'+esc((m.text||'').slice(0,90)||(m.type==='voice'?'رسالة صوتية':'رسالة'))+'</span></div><button class="ic" id="repX">✕</button>';
  el.classList.add('on');$('repX').onclick=function(){clearReply()};$('txt').focus()}
function clearReply(){replyTo=null;var el=$('rep');el.classList.remove('on');el.innerHTML=''}
function jumpTo(id){var e=document.querySelector('.b[data-id="'+id+'"]');if(!e){toast('الرسالة مش محمّلة');return}e.scrollIntoView({block:'center'});e.classList.add('flash');setTimeout(function(){e.classList.remove('flash')},1200)}
function searchMsgs(q){
  q=(q||'').trim().toLowerCase();if(!q)return [];
  return sorted().filter(function(m){return (m.text||'').toLowerCase().indexOf(q)>=0}).slice(-30).reverse();
}
function openSearch(){
  sheet('<div style="font-weight:900;font-size:17px">بحث في الشات</div><input type="text" id="sq" placeholder="اكتب كلمة…"><div id="sr" style="max-height:300px;overflow:auto"></div>');
  var i=$('sq');i.focus();
  i.oninput=function(){var res=searchMsgs(i.value);$('sr').innerHTML=res.length?res.map(function(m){return '<button class="o" data-j="'+m.id+'" style="text-align:right;font-weight:600;font-size:14px"><b style="color:var(--acc)">'+(m.from===me?'أنت':NAMES[m.from])+'</b> · '+esc((m.text||'').slice(0,70))+'</button>'}).join(''):'<div style="font-size:14px;color:var(--sub);padding:10px">مفيش نتايج</div>';
    document.querySelectorAll('#sr .o').forEach(function(b){b.onclick=function(){sheet();jumpTo(b.dataset.j)}})};
}
var voiceCache={};
function wave(id){var h=0;for(var i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;var o='';for(var k=0;k<22;k++){h=(h*1103515245+12345)>>>0;o+='<i style="height:'+(6+((h>>8)%24))+'px"></i>'}return o}
var playedFx={};
function playFx(kind){
  var o=document.createElement('div');o.className='fxo';var n=kind==='confetti'?26:18,h='';
  for(var i=0;i<n;i++){var left=Math.random()*100,dur=1.6+Math.random()*1.4,delay=Math.random()*0.5,sz=16+Math.random()*22;
    h+='<span style="left:'+left+'%;font-size:'+sz+'px;animation-duration:'+dur+'s;animation-delay:'+delay+'s">'+(kind==='confetti'?['🎉','✨','🎊','💛'][i%4]:['❤️','💛','🧡'][i%3])+'</span>'}
  o.innerHTML=h;document.body.appendChild(o);setTimeout(function(){o.remove()},3600);
}
function applyWp(){var m=$('msgs');if(!m)return;m.className=wp?'wp wp'+wp:''}
var _dayTxt='';
function updateDayChip(){var box=$('msgs'),chip=$('days');if(!box||!chip)return;var els=box.querySelectorAll('.b');if(!els.length){if(_dayTxt){chip.innerHTML='';_dayTxt=''}return}
 var br=box.getBoundingClientRect(),best=null,i,r;
 for(i=0;i<els.length;i++){r=els[i].getBoundingClientRect();if(r.bottom>br.top+2){best=els[i];break}}
 if(!best)best=els[els.length-1];
 var m=msgs[best.dataset.id];if(!m||!m.ts)return;
 var t=dayLabel(m.ts);
 if(t!==_dayTxt){_dayTxt=t;chip.innerHTML='<div class="day">'+t+'</div>'}}
window.addEventListener('resize',function(){updateDayChip()});
function drawMsgs(scroll){
  var box=$('msgs');if(box&&!box._dayBound){box._dayBound=1;box.addEventListener('scroll',updateDayChip,{passive:true})}
  var near=box.scrollHeight-box.scrollTop-box.clientHeight<140||scroll,l=sorted(),h='',lastDay='';
  l.forEach(function(m){
    if(!m.ts)return;
    var mine=isMine(m),cls='b '+(mine?'out':'in'),body='';
    if(m.type==='sticker'&&m.stk){cls+=' stk';body='<div class="stkt" style="background:'+COLORS[m.stk.c||0]+';color:#2c1608"><div class="e">'+esc(m.stk.e)+'</div><div class="t">'+esc(m.stk.t)+'</div></div>'}
    else if(m.type==='voice'){body='<div class="vn" data-v="'+m.id+'"><div class="pl"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div><div class="wv">'+wave(m.id)+'</div><span style="font-size:12px;font-weight:800">'+ad(fmtDur(m.dur||0))+(spd!==1?' · '+ad(spd)+'×':'')+'</span></div>'}
    else if(m.type==='photo'&&m.img){cls+=' ph';var ps=String(m.img||'');if(!/^(data:image\/|https:\/\/|blob:)/i.test(ps))ps='';body='<img class="pimg" src="'+esc(ps)+'" data-p="1">'}
    else if(m.type==='fx'){cls+=' fx';body='<div class="fxb">'+(m.fx==='confetti'?'🎉 كونفيتي':'❤️ قلوب')+'</div>'}
    else body=esc(m.text);
    if(m.type==='text'&&isEmojiOnly(m.text))cls+=' jumbo';
    var meta='<div class="m">'+(m.edited?'<span class="ed">معدّلة</span>':'')+'<span>'+tm(m.ts)+'</span>'+(mine?(function(){var sn=rrOn&&otherSeen>=m.ts;return '<span class="tk'+(sn?' seen':'')+'" role="img" aria-label="'+(sn?'اتقرأت':'اتسلمت')+'">'+(sn?'✓✓':'✓')+'</span>'})():'')+'</div>';
    var q=m.re?'<div class="q"><b>'+(m.re.from===me?'أنت':NAMES[m.re.from]||'')+'</b><span>'+esc((m.re.text||'').slice(0,90))+'</span></div>':'';
    var rr=rx[m.id]||{},rxs=Object.keys(rr).map(function(k){return '<span>'+esc(rr[k])+'</span>'}).join('');
    h+='<div class="'+cls+'" data-id="'+m.id+'">'+q+body+meta+(rxs?'<div class="rxs">'+rxs+'</div>':'')+'</div>';
  });
  box.innerHTML=h;if(near)box.scrollTop=box.scrollHeight;updateDayChip();
  box.querySelectorAll('.b').forEach(function(e){
    var id=e.dataset.id,m=msgs[id];
    var pi=e.querySelector('.pimg');if(pi)pi.onclick=function(ev){ev.stopPropagation();$('photoimg').src=pi.src;$('photo').classList.add('on')};
    var vn=e.querySelector('.vn');if(vn)vn.onclick=function(ev){ev.stopPropagation();playVoice(id)};
    var tmr=null;var st=function(){clearTimeout(tmr);tmr=setTimeout(function(){tmr=null;bubbleMenu(id)},420)};var sp=function(){if(tmr){clearTimeout(tmr);tmr=null}};
    var x0=null;
    e.addEventListener('touchstart',function(ev){x0=ev.touches[0].clientX;st()},{passive:true});
    e.addEventListener('touchmove',function(ev){if(x0!=null&&ev.touches[0].clientX-x0>70){x0=null;if(tmr){clearTimeout(tmr);tmr=null}setReply(id)}},{passive:true});e.addEventListener('touchend',sp);e.addEventListener('touchmove',sp);
    e.addEventListener('mousedown',st);e.addEventListener('mouseup',sp);e.addEventListener('mouseleave',sp);
    e.oncontextmenu=function(ev){ev.preventDefault();bubbleMenu(id)};
  });
}
var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function dayLabel(ts){var d=dk(ts);if(d===dk(now()))return 'النهارده';if(d===dk(now()-DAY))return 'أمس';var dt=new Date(ts);return ad(dt.getDate())+' '+MONTHS[dt.getMonth()]}
function isEmojiOnly(t){t=(t||'').trim();if(!t||t.length>12)return false;try{return /^[\p{Extended_Pictographic}\p{Emoji_Component}\s\u200d\ufe0f]+$/u.test(t)&&/\p{Extended_Pictographic}/u.test(t)}catch(e){return false}}
function fmtDur(s){s=Math.round(s);return Math.floor(s/60)+':'+(s%60<10?'0':'')+(s%60)}
function bubbleMenu(id){
  var m=msgs[id];if(!m)return;var mine=m.from===me,can=mine&&(now()-m.ts<EDIT_MS),left=Math.max(0,Math.ceil((EDIT_MS-(now()-m.ts))/60000)),h='';
  h+='<div class="rxrow">'+['❤️','😂','😮','😢','👍','🔥'].map(function(e){return '<button data-e="'+e+'" class="'+(rx[id]&&rx[id][me]===e?'on':'')+'">'+e+'</button>'}).join('')+'</div>';
  if(m.type==='voice')h+='<button class="o" id="mSpd">سرعة التشغيل: '+ad(spd)+'×</button>';
  h+='<button class="o" id="mReply">رد</button>';
  h+='<button class="o" id="mPin">'+(pins[id]?'إلغاء التثبيت':'تثبيت')+'</button>';
  if(m.type==='text'){h+='<button class="o" id="mCopy">نسخ</button>'}
  if(mine&&m.type==='text'){h+=can?'<button class="o" id="mEdit">تعديل (فاضل '+ad(left)+' دقيقة)</button>':'<button class="o" disabled style="opacity:.5">التعديل خلص (١٥ دقيقة)</button>'}
  if(mine&&can)h+='<button class="o d" id="mDel">مسح</button>';
  if(!h)return;sheet(h);
  document.querySelectorAll('.rxrow button').forEach(function(b){b.onclick=function(){var e=b.dataset.e;var cur=rx[id]&&rx[id][me];if(cur===e)db.ref('chat/state/'+me+'/rx/'+id).remove();else db.ref('chat/state/'+me+'/rx/'+id).set(e);sheet()}});
  var sp=$('mSpd');if(sp)sp.onclick=function(){var q=[1,1.5,2,0.5];spd=q[(q.indexOf(spd)+1)%q.length];localStorage.mz_spd=String(spd);if(audioEl)try{audioEl.playbackRate=spd}catch(e){};sheet();toast('السرعة '+ad(spd)+'×');if(inChat)drawMsgs()};
  var rp=$('mReply');if(rp)rp.onclick=function(){sheet();setReply(id)};
  var pn=$('mPin');if(pn)pn.onclick=function(){sheet();var mine=pinRaw[me]||{};if(mine.id===id)db.ref('chat/state/'+me+'/pin').remove();else db.ref('chat/state/'+me+'/pin').set({id:id,by:me,ts:SV.TIMESTAMP})};
  var c=$('mCopy');if(c)c.onclick=function(){try{navigator.clipboard.writeText(m.text);toast('اتنسخت')}catch(e){}sheet()};
  var e=$('mEdit');if(e)e.onclick=function(){editMsg(id)};
  var d=$('mDel');if(d)d.onclick=function(){sheet();db.ref('chat/messages/'+id).remove().catch(function(){toast('مش ممكن تمسحها')})};
}
function editMsg(id){
  var m=msgs[id];sheet('<textarea id="eTxt" rows="3">'+esc(m.text)+'</textarea><button class="btn" id="eOk">حفظ</button>');
  var t=$('eTxt');t.focus();
  $('eOk').onclick=function(){var v=t.value.trim();if(!v||v===m.text){sheet();return}
    if(now()-m.ts>=EDIT_MS){sheet();toast('عدّى ١٥ دقيقة');return}
    db.ref('chat/messages/'+id).update({text:v,edited:true,editedAt:SV.TIMESTAMP}).then(function(){sheet()}).catch(function(){sheet();toast('مش ممكن تعدّل دلوقتي')})};
}
function sheet(h){var s=$('sheet');if(!h){s.classList.remove('on');return}$('sheetc').innerHTML=h;s.classList.add('on')}
$('sheet').onclick=function(e){if(e.target===$('sheet'))sheet()};

// ---------- send ----------
function sendMsg(o){
  if(replyTo&&o.type!=='fx')o.re={id:replyTo.id,from:replyTo.from,text:String(replyTo.text||(replyTo.type==='sticker'?'استيكر':replyTo.type==='photo'?'صورة':replyTo.type==='voice'?'رسالة صوتية':'')).slice(0,90)};
  var r=db.ref('chat/messages').push();var m={from:me,ts:SV.TIMESTAMP,type:o.type||'text'};for(var k in o)m[k]=o[k];
  var p=r.set(m);markSent(r.key);bump();if(o.re)clearReply();p.catch(function(){toast('الرسالة ماتبعتتش')});return r.key;
}
var txt=$('txt');
function sendIcon(){return '<svg viewBox="0 0 24 24"><path d="M3 20l18-8L3 4v6l12 2-12 2z" style="transform:scaleX(-1);transform-origin:center"/></svg>'}
function micIcon(){return '<svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 003-3V6a3 3 0 10-6 0v5a3 3 0 003 3zM17 11a5 5 0 01-10 0H5a7 7 0 006 6.9V21h2v-3.1A7 7 0 0019 11z"/></svg>'}
function syncSend(){$('bSend').innerHTML=recorder?sendIcon():(txt.value.trim()?sendIcon():micIcon());txt.style.height='auto';txt.style.height=Math.min(110,txt.scrollHeight||40)+'px'}
txt.oninput=syncSend;syncSend();
txt.addEventListener('input',function(){var t=Date.now();if(t-lastTyping>2500){lastTyping=t;db.ref('chat/state/'+me+'/typing').set(SV.TIMESTAMP)}});
$('bSend').onclick=function(){
  if(recorder){stopRec(true);return}
  var v=txt.value.trim();
  if(v){sendMsg({type:'text',text:v.slice(0,2000)});txt.value='';syncSend();return}
  startRec();
};
txt.addEventListener('focus',closeTray);
// ---------- voice ----------
async function startRec(){
  try{
    var st=await navigator.mediaDevices.getUserMedia({audio:true});
    var mt=['audio/webm;codecs=opus','audio/webm','audio/mp4'].filter(function(t){return window.MediaRecorder&&MediaRecorder.isTypeSupported(t)})[0]||'';
    var chunks=[];var r=new MediaRecorder(st,mt?{mimeType:mt,audioBitsPerSecond:24000}:{audioBitsPerSecond:24000});
    r.ondataavailable=function(e){if(e.data.size)chunks.push(e.data)};
    r._st=st;r._chunks=chunks;r._mt=r.mimeType||mt||'audio/webm';
    r.start();recorder=r;recStart=Date.now();$('comp').classList.add('recing');$('bCancel').style.display='';syncSend();
    recTimer=setInterval(function(){var s=(Date.now()-recStart)/1000;$('rt').textContent=ad(fmtDur(s));if(s>=120)stopRec(true)},250);
  }catch(e){toast('اسمح للمايك الأول')}
}
$('bCancel').onclick=function(){stopRec(false)};
function stopRec(send){
  var r=recorder;if(!r)return;recorder=null;clearInterval(recTimer);$('comp').classList.remove('recing');$('bCancel').style.display='none';syncSend();
  var dur=(Date.now()-recStart)/1000;
  r.onstop=function(){r._st.getTracks().forEach(function(t){t.stop()});
    if(!send||dur<0.7)return;
    var b=new Blob(r._chunks,{type:r._mt});var fr=new FileReader();
    fr.onload=function(){var id=db.ref('chat/voice').push().key;
      db.ref('chat/voice/'+id).set({d:fr.result,t:r._mt}).then(function(){
        var m=db.ref('chat/messages/'+id);m.set({from:me,ts:SV.TIMESTAMP,type:'voice',dur:Math.round(dur)});bump();
      }).catch(function(){toast('الفويس ماتبعتش')})};
    fr.readAsDataURL(b)};
  try{r.stop()}catch(e){}
}
async function playVoice(id){
  try{
    if(audioEl&&playingId===id){audioEl.pause();audioEl=null;playingId=null;return}
    if(audioEl){audioEl.pause()}
    var v=voiceCache[id];if(!v){var s=await db.ref('chat/voice/'+id).once('value');v=s.val();if(!v){toast('الفويس مش موجود');return}voiceCache[id]=v}
    audioEl=new Audio(v.d);playingId=id;audioEl.onended=function(){playingId=null;audioEl=null};try{audioEl.playbackRate=spd}catch(e){};await audioEl.play();
  }catch(e){toast('مش قادر أشغّل الفويس')}
}
// ---------- tray ----------
var trayK='stk';
$('bAtt').onclick=function(){sheet('<button class="o" id="aImg">صورة من الجهاز</button><button class="o" id="aStk">استيكر وإيموجي</button><button class="o" id="aFx">تأثير (قلوب / كونفيتي)</button>');var f=$('aFx');if(f)f.onclick=function(){sheet('<button class="o" id="fxH">❤️ قلوب</button><button class="o" id="fxC">🎉 كونفيتي</button>');$('fxH').onclick=function(){sheet();sendMsg({type:'fx',fx:'hearts'})};$('fxC').onclick=function(){sheet();sendMsg({type:'fx',fx:'confetti'})}};var i=$('aImg');if(i)i.onclick=function(){sheet();$('chatPhoto').click()};var s2=$('aStk');if(s2)s2.onclick=function(){sheet();$('bTray').onclick()}};
$('bSearch').onclick=openSearch;
$('bTray').onclick=function(){var t=$('tray');if(t.classList.contains('on'))closeTray();else{t.classList.add('on');drawTray()}};
function closeTray(){$('tray').classList.remove('on')}
document.querySelectorAll('#tray .tabs button').forEach(function(b){b.onclick=function(){trayK=b.dataset.k;document.querySelectorAll('#tray .tabs button').forEach(function(x){x.classList.toggle('on',x===b)});drawTray()}});
function stkTile(s,i){return '<button data-i="'+i+'" style="background:'+COLORS[s.c||0]+';color:#2c1608;flex-direction:column;gap:0"><span style="font-size:26px;line-height:1.1">'+esc(s.e)+'</span><span style="font-family:Aref;font-size:13px;line-height:1.1">'+esc(s.t)+'</span></button>'}
function drawTray(){
  var c=$('trayc');
  if(trayK==='emo'){c.innerHTML='<div class="emo">'+EMOJI.map(function(e){return '<button>'+e+'</button>'}).join('')+'</div>';c.querySelectorAll('button').forEach(function(b){b.onclick=function(){txt.value+=b.textContent;syncSend();txt.focus()}});return}
  var all=PRESET.concat(stickers);
  c.innerHTML='<div class="grid">'+all.map(stkTile).join('')+'<button id="newStk" style="font-size:34px;color:var(--sub)">＋</button></div><div style="font-size:11px;color:var(--sub);margin-top:6px;text-align:center">اضغط للإرسال · اضغط مطوّلاً على استيكرك لتعديله</div>';
  c.querySelectorAll('.grid button[data-i]').forEach(function(b){var i=+b.dataset.i,s=all[i],custom=i>=PRESET.length,ht;
    b.onclick=function(){if(b._lp){b._lp=false;return}sendMsg({type:'sticker',stk:{e:s.e,t:s.t,c:s.c||0}});closeTray()};
    if(custom){b.addEventListener('touchstart',function(){ht=setTimeout(function(){b._lp=true;stkEditor(i-PRESET.length)},550)},{passive:true});b.addEventListener('touchend',function(){clearTimeout(ht)});b.addEventListener('touchmove',function(){clearTimeout(ht)});b.oncontextmenu=function(e){e.preventDefault();stkEditor(i-PRESET.length)}}
  });
  $('newStk').onclick=function(){stkEditor(-1)};
}
function stkEditor(idx){
  var s=idx>=0?stickers[idx]:{e:'😊',t:'',c:0},col=s.c||0;
  sheet('<div style="font-weight:900;font-size:18px">'+(idx>=0?'تعديل الاستيكر':'استيكر جديد')+'</div><input type="text" id="sE" maxlength="4" value="'+esc(s.e)+'" placeholder="إيموجي"><input type="text" id="sT" maxlength="22" value="'+esc(s.t)+'" placeholder="الكلمة"><div class="swatches">'+COLORS.map(function(c,i){return '<button data-c="'+i+'" style="background:'+c+'" class="'+(i===col?'on':'')+'"></button>'}).join('')+'</div><button class="btn" id="sOk">حفظ</button>'+(idx>=0?'<button class="o d" id="sDel">مسح الاستيكر</button>':''));
  document.querySelectorAll('.swatches button').forEach(function(b){b.onclick=function(){col=+b.dataset.c;document.querySelectorAll('.swatches button').forEach(function(x){x.classList.toggle('on',x===b)})}});
  $('sOk').onclick=function(){var n={e:$('sE').value.trim()||'😊',t:$('sT').value.trim(),c:col};if(!n.t){toast('اكتب كلمة');return}var a=stickers.slice();if(idx>=0)a[idx]=n;else a.push(n);db.ref('chat/state/'+me+'/stickers').set(a);sheet()};
  var d=$('sDel');if(d)d.onclick=function(){var a=stickers.slice();a.splice(idx,1);db.ref('chat/state/'+me+'/stickers').set(a.length?a:null);sheet()};
}

// ---------- games ----------
function gScore(w,g){db.ref('chat/games/score').transaction(function(s){s=s||{fares:0,saleh:0,draw:0};s[w]=(s[w]||0)+1;return s});db.ref('chat/games/history').push({w:w,g:g||'xo',ts:SV.TIMESTAMP}).catch(function(){})}
var gshowAll=false;
function renderGames(){
  var sc=gstate.score||{fares:0,saleh:0,draw:0};
  var h='<div class="hd"><div class="t">الألعاب</div></div><div class="card score"><div><b>'+ad(sc[me]||0)+'</b><span>أنت</span></div><div><b style="color:var(--acc)">'+ad(sc.draw||0)+'</b><span>تعادل</span></div><div><b>'+ad(sc[other]||0)+'</b><span>'+NAMES[other]+'</span></div></div>';
  var hist=gstate.history||{},hkAll=Object.keys(hist).sort(function(x,y){return (hist[y].ts||0)-(hist[x].ts||0)}),hk=gshowAll?hkAll:hkAll.slice(0,5);
  var hres='';
  if(hk.length){hres+='<div class="sec">آخر النتايج</div><div class="card" style="padding:6px 18px">'+hk.map(function(k){var e=hist[k],who=e.w==='draw'?'تعادل':(e.w===me?'إنت كسبت':NAMES[e.w]+' كسب'),gname={xo:'إكس أو',rps:'حجر ورقة مقص',snl:'السلم والتعبان'}[e.g]||'لعبة';return '<div class="srow"><div style="flex:1"><b>'+gname+'</b><span>'+tm(e.ts)+'</span></div><b style="color:'+(e.w===me?'var(--acc)':'var(--sub)')+'">'+who+'</b></div>'}).join('')+'</div>'}
  h+=xoHtml()+rpsHtml()+snlHtml();
  if(hkAll.length>5)hres+='<button class="btn soft" id="gAll" style="width:100%;height:44px;font-size:14px;margin-top:10px">'+(gshowAll?'أقل':'عرض الكل ('+ad(hkAll.length)+')')+'</button>';
  h+=hres;
  var y=$('p-games').scrollTop;$('p-games').innerHTML=h;$('p-games').scrollTop=y;bindGames();
}
// XO
var LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function xoWin(b){for(var i=0;i<8;i++){var l=LINES[i];if(b[l[0]]!=='-'&&b[l[0]]===b[l[1]]&&b[l[1]]===b[l[2]])return l}return null}
function xoHtml(){
  var g=gstate.xo||{b:'---------',turn:'fares',w:''},b=g.b,wl=xoWin(b),cells='';
  for(var i=0;i<9;i++){var c=b[i];cells+='<button data-i="'+i+'" class="'+(c==='O'?'o':c==='X'?'x':c==='-'?' empty':'')+(wl&&wl.indexOf(i)>=0?' w':'')+'">'+(c==='-'?'':xoMark(c))+'</button>'}
  var done=!!(g.w||b.indexOf('-')<0);
  var st=g.w?(g.w==='draw'?'تعادل':(g.w===me?'إنت كسبت 🎉':NAMES[g.w]+' كسب')):'';
  var turn=g.w?'الجولة خلصت':(g.turn===me?'دورك — اضغط أي مربع':'دور '+NAMES[other]+' — استنى');
  var myMark=(me==='fares'?'إكس':'أو'),othMark=(other==='fares'?'إكس':'أو');
  return '<div class="card g"><div class="row"><b>إكس أو</b><span style="margin-inline-start:auto">أنت '+myMark+' · '+NAMES[other]+' '+othMark+'</span></div>'+
   '<div class="turnbar"><i style="opacity:'+(g.w?'.3':'1')+'"></i>'+turn+'</div>'+
   '<div class="xo" id="xo">'+cells+'</div>'+
   (st?'<div class="res">'+st+'</div>':'')+
   (done?'<button class="btn" id="xoNew" style="height:42px;font-size:15px;margin:0 auto">جولة جديدة</button>':'')+'</div>';
}
function xoMark(c){if(c==='X')return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round"><path d="M6.6 6.6 17.4 17.4M17.4 6.6 6.6 17.4"/></svg>';if(c==='O')return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7"><circle cx="12" cy="12" r="6.2"/></svg>';return ''}
function xoPlay(i){
  db.ref('chat/games/xo').transaction(function(g){
    g=g||{b:'---------',turn:'fares',w:''};if(g.w||g.turn!==me||g.b[i]!=='-')return;
    var ch=me==='fares'?'X':'O';g.b=g.b.slice(0,i)+ch+g.b.slice(i+1);
    var wl=xoWin(g.b);if(wl){g.w=me}else if(g.b.indexOf('-')<0){g.w='draw'}else g.turn=other;return g;
  },function(e,ok,s){if(ok&&s.val()&&s.val().w&&!s.val()._c){var w=s.val().w;db.ref('chat/games/xo/_c').set(true);gScore(w,'xo')}});
}
// RPS
var RPSE={r:'✊',p:'✋',s:'✌️'};
function rpsRes(a,b){if(a===b)return 'draw';return ({rs:1,sp:1,pr:1}[a+b])?'a':'b'}
function rpsHtml(){
  var g=gstate.rps||{},p=g.p||{},mine=p[me],th=p[other],both=mine&&th,btns='';
  ['r','p','s'].forEach(function(k){btns+='<button data-k="'+k+'" class="'+(mine===k?'on':'')+'">'+RPSE[k]+'</button>'});
  var st='اختار حركتك';if(both){var r=rpsRes(p.fares,p.saleh);var w=r==='draw'?'draw':(r==='a'?'fares':'saleh');st=RPSE[mine]+' ضد '+RPSE[th]+' · '+(w==='draw'?'تعادل':(w===me?'إنت كسبت 🎉':NAMES[w]+' كسب'))}else if(mine)st='مستني '+NAMES[other]+'…';else if(th)st=NAMES[other]+' اختار، دورك';
  return '<div class="card g"><div class="row"><b>حجر ورقة مقص</b></div><div class="rps" id="rps">'+(both?'<div style="font-size:54px">'+RPSE[p.fares]+' ⚔ '+RPSE[p.saleh]+'</div>':btns)+'</div><div class="res">'+st+'</div>'+(both?'<button class="btn" id="rpsNew" style="height:42px;font-size:15px;margin:0 auto">جولة جديدة</button>':'')+'</div>';
}
function rpsPick(k){
  db.ref('chat/games/rps').transaction(function(g){g=g||{p:{}};g.p=g.p||{};if(g.p[me])return;g.p[me]=k;return g},function(e,ok,s){var g=s.val();if(ok&&g&&g.p&&g.p.fares&&g.p.saleh&&!g.c){var r=rpsRes(g.p.fares,g.p.saleh);db.ref('chat/games/rps/c').set(true);gScore(r==='draw'?'draw':(r==='a'?'fares':'saleh'),'rps')}});
}
// Snakes and ladders
var LAD={4:25,13:46,27:48,33:49,42:63,50:69,62:81,74:92},SNK={99:41,89:53,76:58,66:45,54:31,43:18,40:3,27:5};
delete SNK[27];
function cellNum(r,c){var row=9-r;return row*10+((row%2===0)?c+1:10-c)}// .snl is direction:rtl: c=0 is the rightmost cell, so row 1 runs right-to-left and each row flips
function snlHtml(){
  var g=gstate.snl||{pos:{fares:1,saleh:1},turn:'fares',w:''},pos=g.pos||{fares:1,saleh:1},cells='';
  for(var r=0;r<10;r++)for(var c=0;c<10;c++){var n=cellNum(r,c),tk='';
    if(pos.fares===n)tk+='<i style="background:#c4552d">ف</i>';if(pos.saleh===n)tk+='<i style="background:#2c6bd6">ص</i>';
    var cur=(!g.w&&pos[me]===n);
    cells+='<div class="'+(LAD[n]?'lad':SNK[n]?'snk':'')+(cur?' cur':'')+(tk?' mk':'')+'"><span class="num">'+ad(n)+'</span>'+(LAD[n]?'<span class="to">↑'+ad(LAD[n])+'</span>':SNK[n]?'<span class="to">↓'+ad(SNK[n])+'</span>':'')+(tk?'<span class="tk">'+tk+'</span>':'')+'</div>'}
  var st=g.w?(g.w===me?'إنت كسبت 🎉':NAMES[g.w]+' كسب'):(g.turn===me?'دورك — ارمي النرد':'دور '+NAMES[other]+' — استنى');
  var last=g.last?(NAMES[g.last.who]+' رمى '+ad(g.last.roll)+(g.last.note?' · '+g.last.note:'')):'لسه محدش رمى';
  return '<div class="card g snlcard"><div class="row"><b>السلم والتعبان</b><span style="margin-inline-start:auto"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#c4552d"></i> فارس · <i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#2c6bd6"></i> صالح</span></div><div class="snl">'+cells+'</div><div class="legend">أخضر ↑ سلم · أحمر ↓ تعبان</div><div class="res">'+st+'</div><div class="legend">'+last+'</div><div style="display:flex;gap:10px;justify-content:center;margin-top:8px">'+(g.w?'<button class="btn" id="snlNew" style="height:42px;font-size:15px">لعبة جديدة</button>':'<button class="btn" id="snlRoll" style="height:46px;font-size:16px" '+(g.turn===me?'':'disabled')+'>🎲 ارمي النرد</button>')+'</div></div>';
}
function snlRoll(){
  var roll=1+Math.floor(Math.random()*6);
  db.ref('chat/games/snl').transaction(function(g){
    g=g||{pos:{fares:1,saleh:1},turn:'fares',w:''};if(g.w||g.turn!==me)return;
    var p=(g.pos&&g.pos[me])||1,n=p+roll,note='';if(n>100)n=p;
    if(LAD[n]){note='سلم ↑ '+ad(LAD[n]);n=LAD[n]}else if(SNK[n]){note='تعبان ↓ '+ad(SNK[n]);n=SNK[n]}
    g.pos=g.pos||{fares:1,saleh:1};g.pos[me]=n;g.last={who:me,roll:roll,note:note};
    if(n===100)g.w=me;else g.turn=other;return g;
  },function(e,ok,s){var g=s.val();if(ok&&g&&g.w&&!g.c){db.ref('chat/games/snl/c').set(true);gScore(g.w,'snl')}});
}
function bindGames(){
  var xo=$('xo');if(xo)xo.querySelectorAll('button').forEach(function(b){b.onclick=function(){xoPlay(+b.dataset.i)}});
  var a=$('xoNew');if(a)a.onclick=function(){var first=(gstate.xo&&gstate.xo.turn==='fares')?'saleh':'fares';db.ref('chat/games/xo').set({b:'---------',turn:first,w:''})};
  var r=$('rps');if(r)r.querySelectorAll('button').forEach(function(b){b.onclick=function(){rpsPick(b.dataset.k)}});
  var rn=$('rpsNew');if(rn)rn.onclick=function(){db.ref('chat/games/rps').set({p:{}})};
  var sr=$('snlRoll');if(sr)sr.onclick=snlRoll;
  var sn=$('snlNew');if(sn)sn.onclick=function(){db.ref('chat/games/snl').set({pos:{fares:1,saleh:1},turn:'fares',w:''})};
  var ga=$('gAll');if(ga)ga.onclick=function(){gshowAll=!gshowAll;renderGames()};
}
// ---------- settings ----------
function renderSet(){
  var t=$('app').getAttribute('data-theme'),notif=localStorage.mz_notif!=='0',lockOn=false;try{lockOn=N&&N.getLock?!!N.getLock():false}catch(e){}
  var pv={N:{bg:'#F3F5F7',card:'#FFFFFF',acc:'#2F5D7C'},D:{bg:'#111827',card:'#1B2430',acc:'#4E90B8'},A:{bg:'#f1e4cc',card:'#fbf2e0',acc:'#b5623f'},B:{bg:'#0a0810',card:'#191322',acc:'#c9ab72'},C:{bg:'#eddec2',card:'#f9edd6',acc:'#8f3320'}},tn={N:'فاتح بارد',D:'داكن أزرق',A:'كريمي دافي',B:'أسود وذهبي',C:'طيني دافي'};
  var th=['N','D','A','B','C'].map(function(k){var p=pv[k];return '<div class="trow'+(k===t?' sel':'')+'" data-k="'+k+'"><div class="pvw" style="background:'+p.bg+'"><i style="background:'+p.card+'"></i><div class="pt"><s style="background:'+p.acc+'"></s><i style="background:'+p.card+';height:7px;flex:1"></i></div></div><b>'+tn[k]+'</b><div class="ck">✓</div></div>'}).join('');
  $('p-set').innerHTML='<div class="hd"><div class="t">الإعدادات</div></div><div class="card" style="padding:16px 18px"><div class="row">'+avHTML(me,'av')+'<div style="flex:1;min-width:0"><div class="nm">'+NAMES[me]+'</div><div class="pv">متصل مع '+NAMES[other]+'</div></div><button class="btn soft" id="pickPhoto" style="height:40px;font-size:14px;padding:0 16px">صورتك</button></div></div><div class="sec">الثيم</div><div class="card themes" id="themes">'+th+'</div><div class="sec">الشات</div><div class="card" style="padding:4px 18px"><div class="srow"><div style="flex:1"><b>تعديل الرسالة</b><span>بتقدر تعدّل رسالتك خلال ١٥ دقيقة من إرسالها، وبتظهر عليها كلمة «معدّلة».</span></div></div><div class="srow" id="tgN"><div style="flex:1"><b>الإشعارات</b><span>تنبيه لما '+NAMES[other]+' يبعتلك رسالة والتطبيق مقفول.</span></div><div class="tg'+(notif?'':' off')+'"></div></div><div class="srow" id="tgW"><div style="flex:1"><b>خلفية الشات</b><span>الشكل اللي ورا الرسايل.</span></div><div style="display:flex;gap:8px;direction:rtl">'+['بدون','نقاط','خطوط','نقاط كبيرة'].map(function(nm,i){return '<div class="wpickwrap"><button class="wpick'+(wp===i?' on':'')+'" data-w="'+i+'"></button><span>'+nm+'</span></div>'}).join('')+'</div></div><div class="srow" id="tgK"><div style="flex:1"><b>قفل التطبيق</b><span>'+(lockOn?'بيفتح ببصمة أو PIN الجهاز.':'مش محتاج قفل، التطبيق بيفتح على طول.')+'</span></div><div class="tg'+(lockOn?'':' off')+'"></div></div><div class="srow" id="tgT"><div style="flex:1"><b>الرسائل المؤقتة</b><span>لما تشغّلها، رسايلك بتتمسح لوحدها بعد ٢٤ ساعة من إرسالها.</span></div><div class="tg'+(ttlH?'':' off')+'"></div></div><div class="srow" id="tgL"><div style="flex:1"><b>آخر ظهور</b><span>لما تقفلها، '+NAMES[other]+' مش هيشوف آخر ظهور ليك.</span></div><div class="tg'+(hideSeen?'':' off')+'"></div></div><div class="srow" id="tgR"><div style="flex:1"><b>علامات القراءة</b><span>لما تقفلها، '+NAMES[other]+' مش هيشوف إنك قريت رسالته.</span></div><div class="tg'+(rrOn?'':' off')+'"></div></div></div><div class="sec">الحساب</div><button class="btn outline" id="logout" style="width:100%;height:48px">تسجيل الخروج</button><div class="legend" style="margin-top:16px">Messagera · '+(N&&N.version?N.version():'web')+'</div>';
  document.querySelectorAll('#themes .trow').forEach(function(e){e.onclick=function(){theme(e.dataset.k,1);renderSet()}});
  $('pickPhoto').onclick=pickPhoto;
  document.querySelectorAll('.wpick').forEach(function(b){b.onclick=function(){wp=+b.dataset.w;localStorage.mz_wp=String(wp);applyWp();renderSet()}});
  $('tgK').onclick=function(){if(!N||!N.setLock){toast('القفل في تطبيق الموبايل بس');return}var can=true;try{can=!N.hasLockScreen||N.hasLockScreen()}catch(e){}if(!can){toast('حط قفل شاشة على الموبايل الأول');return}var on=!lockOn;try{N.setLock(on)}catch(e){}renderSet()};
  $('tgT').onclick=function(){ttlH=ttlH?0:24;localStorage.mz_ttl=ttlH?String(ttlH):'0';sweep();renderSet();if(inChat)drawMsgs()};
  $('tgL').onclick=function(){hideSeen=!hideSeen;localStorage.mz_ls=hideSeen?'1':'0';updPresence();renderSet()};
  $('tgR').onclick=function(){rrOn=!rrOn;localStorage.mz_rr=rrOn?'1':'0';if(!rrOn)db.ref('chat/state/'+me+'/seen').remove();renderSet();if(inChat)drawMsgs()};
  $('tgN').onclick=function(){var on=localStorage.mz_notif==='0';localStorage.mz_notif=on?'1':'0';if(N&&N.setNotify)try{N.setNotify(on)}catch(e){}renderSet()};
  $('logout').onclick=function(){sheet('<div style="font-weight:900;font-size:17px">تسجيل الخروج؟</div><div style="font-size:14px;color:var(--sub)">هتحتاج الرقم والكود تاني عشان ترجع.</div><button class="o d" id="lo">اخرج</button>');$('lo').onclick=function(){if(N&&N.clear)try{N.clear()}catch(e){}localStorage.removeItem('mz_slot');auth.signOut().then(function(){location.reload()})}};
}
// ---------- photo ----------
function photoOf(s){var p=profiles[s];return p&&p.img?p.img:''}
function avHTML(s,cls){var i=photoOf(s);return '<div class="'+cls+(i?' img':'')+'"'+(i?' style="background-image:url(&quot;'+esc(i)+'&quot;)"':'')+'>'+(i?'':esc(NAMES[s][0]))+'</div>'}
function openPhoto(s){var i=photoOf(s);if(!i){toast('مفيش صورة لسه');return}$('photoimg').src=i;$('photo').classList.add('on')}
function pickPhoto(){$('photoFile').click()}
$('photo').onclick=function(){$('photo').classList.remove('on')};
var dImg=null,dCv=$('dcv'),dCtx=null,dColor='#ffffff',dOn=false;
$('chatPhoto').onchange=function(){var f=this.files&&this.files[0];if(!f)return;this.value='';var rd=new FileReader();
  rd.onload=function(){var im=new Image();im.onload=function(){var W=Math.min(1080,im.width),H=Math.round(im.height*(W/im.width));
    dCv.width=W;dCv.height=H;dCtx=dCv.getContext('2d');dCtx.drawImage(im,0,0,W,H);dImg=im;$('draw').classList.add('on');dOn=true};
    im.src=rd.result};rd.readAsDataURL(f)};
function dPos(ev){var r=dCv.getBoundingClientRect(),p=ev.touches?ev.touches[0]:ev;return {x:(p.clientX-r.left)*(dCv.width/r.width),y:(p.clientY-r.top)*(dCv.height/r.height)}}
var dPrev=null;
function dStart(ev){if(!dOn)return;dPrev=dPos(ev)}
function dMove(ev){if(!dPrev||!dOn)return;ev.preventDefault();var p=dPos(ev);dCtx.strokeStyle=dColor;dCtx.lineWidth=Math.max(4,dCv.width/90);dCtx.lineCap='round';dCtx.beginPath();dCtx.moveTo(dPrev.x,dPrev.y);dCtx.lineTo(p.x,p.y);dCtx.stroke();dPrev=p}
function dEnd(){dPrev=null}
dCv.addEventListener('mousedown',dStart);dCv.addEventListener('mousemove',dMove);window.addEventListener('mouseup',dEnd);
dCv.addEventListener('touchstart',dStart,{passive:true});dCv.addEventListener('touchmove',dMove,{passive:false});dCv.addEventListener('touchend',dEnd);
document.querySelectorAll('.dcol button').forEach(function(b){b.onclick=function(){dColor=b.dataset.c;document.querySelectorAll('.dcol button').forEach(function(x){x.classList.remove('on')});b.classList.add('on')}});
$('dUndo').onclick=function(){if(dImg&&dCtx){dCtx.clearRect(0,0,dCv.width,dCv.height);dCtx.drawImage(dImg,0,0,dCv.width,dCv.height)}};
$('dClose').onclick=function(){dOn=false;$('draw').classList.remove('on')};
$('dSend').onclick=function(){try{sendMsg({type:'photo',img:dCv.toDataURL('image/jpeg',.72)});toast('اتبعتت')}catch(e){toast('مش قادر أبعت الصورة')}dOn=false;$('draw').classList.remove('on')};
$('photoFile').onchange=function(){var f=this.files&&this.files[0];if(!f)return;this.value='';var rd=new FileReader();
 rd.onload=function(){var im=new Image();im.onload=function(){try{
   var S=320,cv=document.createElement('canvas');cv.width=S;cv.height=S;var g=cv.getContext('2d');
   var m=Math.min(im.width,im.height),sx=(im.width-m)/2,sy=(im.height-m)/2;
   g.drawImage(im,sx,sy,m,m,0,0,S,S);
   var d=cv.toDataURL('image/jpeg',.72);
   db.ref('profiles/'+me).set({img:d,ts:SV.TIMESTAMP}).then(function(){toast('اتحفظت')}).catch(function(){toast('الصورة ماتحفظتش')});
 }catch(e){toast('مش قادر أقرا الصورة')}};im.src=rd.result};rd.readAsDataURL(f)};
window.onSys=function(){};
window.__mz={setTab:setTab,openChat:openChat,theme:theme};
if(N&&N.setNotify)try{N.setNotify(localStorage.mz_notif!=='0')}catch(e){}
