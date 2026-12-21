// v76: separate team match entry; existing same-table game remains unchanged.
(function(){'use strict';
window.KarutaTeamMenu=function(){let dialog=document.getElementById('team-menu');if(!dialog){dialog=document.createElement('dialog');dialog.id='team-menu';dialog.style.cssText='border:2px solid #bfd0bb;border-radius:20px;background:#fffdf5;color:#34433c;padding:28px;max-width:90vw';dialog.innerHTML='<h2>みんなで遊ぶ</h2><div style="display:flex;gap:18px;flex-wrap:wrap"><button class="btn" id="team-same" style="min-width:180px;min-height:72px">班内対戦<br>（同じ机）</button><button class="btn" id="team-other" style="min-width:180px;min-height:72px">班対抗戦<br>（班どうし）</button></div><p id="team-connect-note"></p><button class="btn" id="team-menu-close">戻る</button>';document.body.append(dialog);document.getElementById('team-same').onclick=()=>{dialog.close();KarutaGame.open('group');};document.getElementById('team-menu-close').onclick=()=>dialog.close();document.getElementById('team-other').onclick=async()=>{const note=document.getElementById('team-connect-note');try{const response=await fetch('/api/info',{cache:'no-store',signal:AbortSignal.timeout(2500)});const result=await response.json();if(result.version!==76)throw Error();location.href='/team/';}catch{note.textContent='班対抗戦には先生PCのサーバーが必要です。先生は作業フォルダの start.bat を開き、班は先生画面の参加用アドレスで接続してください。公開サイトだけでは班対抗戦は始められません。';}};}dialog.showModal();};
})();

window.KarutaSpeech=(text,rate)=>speak(text,'ja-JP',rate);
window.KarutaStopSpeech=()=>stopSpeak();
(function(){
'use strict';
const C=window.KarutaCore, $=id=>document.getElementById('v59-'+id);
// 教科ごとのデータ・使用ゲーム・並び基準・読み上げ言語をここで差し替える。
const SUBJECTS={history:{label:'歴史',cards:C.enrich(window.KARUTA_DATA.items,CLEANUP_BASIC),games:['karuta','sort','match','matchEra'],sortKey:c=>Number(c.sortKey),language:'ja-JP'}};
const subject=SUBJECTS.history, standard=C.select(subject.cards);
let layout62=null;
// Local presentation is opt-in for this tab; ordinary pages never request guest assets.
let presentationReady=Promise.resolve();
if(document.createTreeWalker){
 const params=new URLSearchParams(window.location.search);
 let enabled=params.get('presen')==='1';
 try{sessionStorage.setItem('manabato.presentation',enabled?'1':'0');}catch{}
 if(enabled){presentationReady=new Promise(resolve=>{const script=document.createElement('script');script.src='presentation-local.js';script.onload=()=>Promise.resolve(window.ManabatoPresentation?.ready).then(resolve);script.onerror=resolve;document.head.append(script);});}
 document.documentElement.dataset.edition=enabled?'presentation':'normal';
}

let store; try { store=C.storage(window.localStorage); } catch { store=C.storage({getItem:()=>null,setItem:()=>{throw Error('保存が許可されていません');}}); }
let tilesReady=false;let saved=[],editing=null;try{saved=store.read('sets',[]);}catch(e){$('saveStatus').textContent=e.message;}
saved=saved.filter(s=>s&&typeof s.name==='string'&&Array.isArray(s.ids));
let filter={categories:[],eras:[],excluded:[]}, mode='solo', screen='home', hintBack='setup', session=null, reader=null, cameraEpoch=0, audioContext=null, lastResult=null;
// Source selection is memory-only. Never write a selected source back to Quick.
let registeredIds=[],sourceKey='all',sourceWarning='';
let registrationReturn=false;
function changeRegistration(){
 registrationReturn=true;
 $('root').hidden=true;document.documentElement.classList.remove('v59-active','v59-hints');
 document.getElementById('app').style.display='';journeyCollect();
}
function returnFromRegistration(){
 registrationReturn=false;journeyStop();journey.step='home';
 document.getElementById('app').style.display='none';$('root').hidden=false;
 document.documentElement.classList.add('v59-active');readRegistered();
 if(sourceKey==='quick')chooseSource(registeredIds.length?'quick':'all',registeredIds.length?registeredIds:undefined);else renderSelection();
 showSetup();document.getElementById('v69-register').focus();
}
function sourceName(){return sourceKey==='quick'?'登録したカード':sourceKey==='all'?'すべてのカード':sourceKey.startsWith('saved:')?sourceKey.slice(6):'選んだカード';}
function chooseSource(key,ids,name=''){
 sourceKey=key;filter={categories:[],eras:[],excluded:[],...(ids?{ids:ids.slice()}:{})};
 editing=name||null;$('setName').value=name;$('savedSets').value=name?String(saved.findIndex(s=>s.name===name)):'';
 if(tilesReady)syncTiles();renderFilters();
}
function readRegistered(){try{registeredIds=store.quick();sourceWarning='';}catch{registeredIds=[];sourceWarning='登録したカードを読み込めません。すべてのカードを選べます。';}}
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Shared, monochrome line icons. The viewBox and stroke are identical in every tile.
function icon63(kind){
 const paths={book:'<path d="M12 5C8 2 4 2 2 3v17c4-1 7-1 10 1 3-2 6-2 10-1V3c-4-1-7-1-10 2Zm0 0v16"/>',idea:'<path d="M8 17c0-4-4-4-4-9a8 8 0 0 1 16 0c0 5-4 5-4 9ZM8 20h8M10 23h4"/>',sound:'<path d="m11 4-5 5H2v6h4l5 5ZM16 8a6 6 0 0 1 0 8M19 4a11 11 0 0 1 0 16"/>',home:'<path d="m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10"/>',cards:'<rect x="7" y="4" width="13" height="17" rx="2"/><path d="M4 17V3h12M10 9h7M10 13h7M10 17h4"/>',screen:'<rect x="2" y="3" width="20" height="16" rx="2"/><path d="M12 19v3M8 22h8M6 7h4v3H6zM14 7h4v3h-4zM6 13h4v3H6zM14 13h4v3h-4z"/>',qr:'<path d="M3 15V3h12v5M6 6h5M6 9h3"/><rect x="8" y="11" width="14" height="10" rx="2"/><circle cx="15" cy="16" r="3"/><path d="m12 11 1-3h4l1 3"/>',self:'<path d="M7 13V6a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v9c0 5-3 7-7 7-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-2l2 2Z"/>',practice:'<path d="M12 20V9M12 14C4 14 3 9 3 5c6 0 9 3 9 9ZM12 10c0-5 3-7 9-7 0 5-3 8-9 8M7 21h10"/>',group:'<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 4 5v3"/>',person:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',check:'<path d="m5 12 4 4L19 6"/>',correct:'<circle cx="12" cy="12" r="9"/>',next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',back:'<path d="M20 12H4m7-7-7 7 7 7"/>',repeat:'<path d="M20 9a8 8 0 1 0 0 7M20 3v6h-6"/>',pause:'<path d="M8 4v16M16 4v16"/>',stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3v3M13 18h.01"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',box:'<path d="M3 8h18v13H3zM2 3h20v5H2zM9 12h6"/>',play:'<path d="m8 3 13 9-13 9Z"/>'};
 const aliases={'⌂':'home','▤':'cards','▣':'cards','🃏':'cards','📱':'screen','📷':'qr','✋':'self','🌱':'practice','📣':'group','👥':'group','👤':'person','📦':'box','⚙':'settings','🧩':'cards','⌛':'clock','◷':'clock','♪':'play','▷':'play','▶':'play','◀':'back','↩':'back','↻':'repeat','↺':'repeat','➜':'next','⇥':'next','Ⅱ':'pause','■':'stop','□':'stop','○':'correct','◉':'correct','×':'close','✕':'close','✓':'check','？':'help','🔎':'help'};
 return '<svg class="v63-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(paths[aliases[kind]||kind]||paths.cards)+'</svg>';
}
function character63(file,place){return `<img class="v63-character" data-place="${place}" src="images/chars/${file}.webp" alt="がみせんせい" aria-hidden="true" hidden onload="this.hidden=false" onerror="this.hidden=true">`;}
function correctMark66(){return '<span class="v66-correctMark"><svg viewBox="0 0 320 190" aria-hidden="true" focusable="false"><path pathLength="1" d="M283 55C259 13 185 8 126 17C62 25 25 52 21 94C16 142 73 175 150 174C230 173 291 146 298 102C305 64 275 29 227 21"/><path class="v66-brush" d="M276 43C238 6 140 10 77 36M40 137C89 184 225 184 279 137"/></svg><strong>'+ruby('正解！')+'</strong></span>';}
function feedbackArt66(good){const art=window.ManabatoPresentation?.feedback(good)||'';$('game').classList.toggle('v66-duoFeedback',!!art);return art;}
function settled63(){if(!document.createTreeWalker)return;$('game').classList.add('v63-settled');$('paperControls').hidden=true;['repeat','pass','pause'].forEach(id=>$(id).hidden=true);}
function celebrate63(){
 if(!document.createTreeWalker||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const burst=document.createElement('div');burst.className='v63-confetti';burst.setAttribute('aria-hidden','true');
 burst.innerHTML=Array.from({length:18},(_,i)=>`<i style="--x:${(i*37)%100}%;--d:${i%4*45}ms;--r:${i*43}deg;--c:${['#b87d4c','#8dbfc9','#e4c460','#8aaf99'][i%4]}"></i>`).join('');$('game').append(burst);setTimeout(()=>burst.remove(),1200);
}
const uiReadings={'外':'はず','集':'あつ','閉':'と','印刷':'いんさつ','停止':'ていし','写真':'しゃしん','開始':'かいし','絞':'しぼ','変':'か','必要':'ひつよう','択':'たく','足':'た','使':'つか','込':'こ','一人':'ひとり','編':'へん','今回':'こんかい','歴史':'れきし','自己':'じこ','戻':'もど','見':'み','惜':'お','遊':'あそ','選':'えら','覚':'おぼ','片':'かた','答':'こた','確':'たし','次':'つぎ','紙':'かみ','画面':'がめん','採点':'さいてん','練習':'れんしゅう','点数':'てんすう','時代':'じだい','経過':'けいか','出題':'しゅつだい','表示':'ひょうじ','復習':'ふくしゅう','取り切り':'とりきり','一時停止':'いちじていし','再開':'さいかい','終了':'しゅうりょう','問題':'もんだい','正解':'せいかい','手動':'しゅどう','自動':'じどう','無制限':'むせいげん','制限':'せいげん','時間':'じかん','設定':'せってい','選択':'せんたく','登録':'とうろく','確認':'かくにん','全問':'ぜんもん','音声':'おんせい','文字':'もじ','速度':'そくど','保存':'ほぞん','編集':'へんしゅう','複製':'ふくせい','仲間':'なかま','再挑戦':'さいちょうせん','間違':'まちが','詳細':'しょうさい','効果音':'こうかおん','読み上げ':'よみあげ','結果':'けっか'};
const uiPattern=new RegExp('('+Object.keys(uiReadings).sort((a,b)=>b.length-a.length).join('|')+')','g');
function uiRuby(s){return String(s).split(uiPattern).map(w=>uiReadings[w]?'<ruby>'+escapeHTML(w)+'<rt>'+uiReadings[w]+'</rt></ruby>':escapeHTML(w)).join('');}
function ruby(s){ if(['今回の結果','歴史カルタ','自己採点','一人で遊ぶ','一人で覚える'].includes(String(s)))return uiRuby(s);return window.KARUTA_RUBY.split(String(s??'')).map(([word,reading])=>reading?`<ruby>${escapeHTML(word)}<rt>${escapeHTML(reading)}</rt></ruby>`:uiRuby(word)).join(''); }
function imageCredit(c){return `<p class="image-credit"><small>${escapeHTML(c.credit?.text || (c.img===`images/${c.id}.jpg`?'自作の図（利用者作成）':''))}${c.credit?.url?' ／ '+escapeHTML(c.credit.url):''}</small></p>`;}
function view(name){ ['setup','game','result','hints'].forEach(id=>$(id).hidden=id!==name); screen=name; document.documentElement.classList.toggle('v59-hints',name==='hints'); $('root').scrollTop=0; window.scrollTo(0,0); layout62?.view(name); }
function selected(){return C.select(subject.cards,filter);}
function stopSpeech(){window.KarutaStopSpeech();}
function stopCamera(){cameraEpoch++;if(reader){reader.reset();reader=null;} const video=$('video');if(video.srcObject) video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;}
function leave(){stopCamera();stopSpeech();session=null;closeCameraGate();}
function modeValue(){return mode==='group'?$('groupMode').value:$('playMode').value;}
function rules(){const kind=$('gameKind').value;const count=selected().length;$('soloOptions').hidden=mode==='group'||kind!=='karuta';$('groupOptions').hidden=mode!=='group'||kind!=='karuta';$('presentation').disabled=kind!=='karuta';$('advanced').hidden=kind!=='karuta';$('rules').textContent=mode==='group'?`選んだ${count}枚を机に広げ、みんなで1台を囲みます。手札は配りません。読まれたカードを取り、取った枚数で子どもたちが勝敗を確かめます。端末は個人の点数・順位を付けません。` : modeValue()==='screen'?`手札は使いません。選んだ${count}枚から出題し、画面の4択で答えます。ひとりで正解を確かめる遊びです。`:`選んだ${count}枚を机に広げます。ひとりで読まれたカードを探し、答えを確かめます。相手との勝敗はありません。`;
 if(kind!=='karuta')$('rules').textContent=(mode==='group'?'みんなで1台を囲みます。名前・個人得点は使いません。':'ひとりで答えを確かめます。')+(kind==='sort'?'カードなし：画面のカードを順番にタップします。やり直しもできます。':'カードを机に広げ、お題に合う仲間を集めます。QRまたは画面選択で確認します。')+' 選んだ'+count+'枚を使います。';
 const n=kind==='karuta'?Number($('questionCount').value):kind==='sort'?3:2;$('startNotice').textContent=count===0?'カードが0枚です。選び直してください。':kind==='karuta'&&modeValue()==='screen'&&count<4?'画面の4択には4枚以上必要です。カードありに変えるか、カードを戻してください。':kind!=='karuta'&&count<n?'カードが足りません。範囲を広げてください。':n>count?`選んだ${count}枚（${count}問）で遊びます。`:'';
 if(count===0)$('startNotice').textContent='使えるカードが0枚です。すべてのカードを選べます。';
 else if(kind==='karuta'&&modeValue()==='screen'&&count<4)$('startNotice').textContent='4択には4枚必要です。すべてのカードか、カードありを選べます。';
 else if(kind!=='karuta'&&count<n)$('startNotice').textContent='カードが足りません。すべてのカードを選べます。';
 if(sourceWarning)$('startNotice').textContent=sourceWarning;
 $('startNotice').innerHTML=ruby($('startNotice').textContent);
 $('start').innerHTML=tileContent('▶','スタート');
 $('start').disabled=count===0||(kind!=='karuta'&&count<n)||(kind==='karuta'&&modeValue()==='screen'&&count<4);
 layout62?.refreshSources();
}
function checks(id,values,key){$(id).replaceChildren();values.forEach(value=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=filter[key].includes(value);input.onchange=()=>{filter[key]=[...$(id).querySelectorAll('input:checked')].map(x=>x.value);renderSelection();};input.value=value;label.append(input);const span=document.createElement('span');span.innerHTML=ruby(value);label.append(span);$(id).append(label);});}
function renderSelection(){const list=C.select(subject.cards,{categories:filter.categories,eras:filter.eras});const ids=new Set(selected().map(c=>c.id));$('count').textContent=`${ids.size}枚`;$('cardList').replaceChildren();list.forEach(c=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=ids.has(c.id);input.onchange=()=>{if(filter.ids){filter.ids=input.checked?[...filter.ids,c.id]:filter.ids.filter(id=>id!==c.id);}else{filter.excluded=input.checked?filter.excluded.filter(id=>id!==c.id):[...filter.excluded,c.id];}renderSelection();};label.append(input);const span=document.createElement('span');span.innerHTML=`${ruby(c.title)}`;label.append(span);$('cardList').append(label);});rules();}
function renderFilters(){checks('categories',[...new Set(standard.map(c=>c.gameCategory))],'categories');checks('eras',[...new Set(standard.map(c=>c.era))],'eras');renderSelection();}
function showSetup(){$('modeLabel').innerHTML=ruby(mode==='group'?'みんなで遊ぶ':'一人で遊ぶ');renderSelection();view('setup');}
function savedOptions(){ $('savedSets').innerHTML='<option value="">新しいセット</option>'+saved.map((s,i)=>`<option value="${i}">${escapeHTML(s.name)}</option>`).join('');if(tilesReady){tileSelect('savedSets');syncTiles();} }
$('allCards').onclick=()=>chooseSource('all');
$('loadSet').onclick=()=>{const value=$('savedSets').value;if(value==='')return;const s=saved[Number(value)];chooseSource('saved:'+s.name,s.ids,s.name);};
function saveSet(copy){try{saved=store.save($('setName').value,selected().map(c=>c.id),copy?null:editing);editing=$('setName').value.trim();savedOptions();$('savedSets').value=String(saved.findIndex(s=>s.name===editing));syncTiles();$('saveStatus').textContent="保存しました。いまのセットは変更していません。";}catch(e){$('saveStatus').textContent="保存できませんでした："+e.message;}}
$('saveSet').onclick=()=>saveSet(false);
$('duplicateSet').onclick=()=>saveSet(true);
$('savedSets').onchange=()=>{if($('savedSets').value===''){editing=null;$('setName').value='';}};
$('quickSet').onclick=()=>{readRegistered();if(sourceWarning){rules();return;}chooseSource('quick',registeredIds);$('saveStatus').textContent="登録したカードを読みました。";};
['gameKind','groupMode','playMode','questionCount','timing','timeLimit','method','totalLimit','advance','presentation','rate'].forEach(id=>$(id).onchange=rules);
function beep(ok){if(!$('gameSound').checked||SOUND_OFF)return;try{
 audioContext ||= new (window.AudioContext||window.webkitAudioContext)();audioContext.resume();
 // Correct: bright high/low chime twice. Wrong: two low pulses, second longer.
 const notes=ok?[[1047,0,.16],[784,.18,.24],[1047,.48,.16],[784,.66,.24]]:[[165,0,.14],[165,.22,.26]];
 const now=audioContext.currentTime;
 for(const [hz,offset,duration] of notes){const osc=audioContext.createOscillator(),gain=audioContext.createGain();
  osc.type=ok?'sine':'square';osc.frequency.value=hz;osc.connect(gain);gain.connect(audioContext.destination);
  const at=now+offset;gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(ok?.16:.075,at+.012);gain.gain.exponentialRampToValueAtTime(.001,at+duration);
  osc.start(at);osc.stop(at+duration);
 }
}catch{}}
function speak(){stopSpeech();if(!active()||session.presentation==='text')return;if(SOUND_OFF){$('question').innerHTML=ruby(current().question);return;}const id=current().id;
 if(!window.speechSynthesis){$('speechStatus').textContent="音声が使えないため文字で出題します。";$('question').innerHTML=ruby(current().question);return;}
 window.KarutaSpeech(current().question,session.rate);
 if(!window.speechSynthesis.getVoices().some(v=>v.lang.toLowerCase().startsWith('ja'))){$('speechStatus').textContent="日本語音声が使えないときは文字で確認してください。";$('question').innerHTML=ruby(current().question);}
}
function current(){return session.questions[session.index];}
function active(){return session&&!session.paused&&!session.cameraWaiting;}
function showAnswer(reason){if(!session)return;if(mode==='group'&&!['correct','explicit','timeout'].includes(reason))return;const c=current();$('answer').innerHTML=`<div><h2>${ruby(c.title)}</h2><p>${ruby(c.year)} ／ ${ruby(c.era)}</p><p class="v65-explanation">${ruby(c.question)}</p></div><figure class="v63-answerImage"><img src="${escapeHTML(c.img)}" alt="${escapeHTML(c.title)}の説明画像">${imageCredit(c)}</figure>${document.createTreeWalker&&$('game').classList.contains('v66-duoFeedback')?'':character63($('feedback').className==='correct'?'03-correct':$('feedback').className==='wrong'?'04-cheer':'02-teach','answer')}`;if(layout62){const b=document.createElement('button');b.id='v62-answerDetail';b.innerHTML=tileContent('🔎','詳細');b.onclick=()=>layout62.detail(c);$('answer').append(b);}$('answer').hidden=false;}
function finishQuestion(good=false){session.round.answer(good);session.done=true;settled63();session.autoAt=Date.now()+2000;stopSpeech();$('choices').querySelectorAll('button').forEach(b=>b.disabled=true);}
function feedback(result){tick(false);if(!active()||session.done||result==='ignored')return;if(mode==='group'&&result!=='correct'){groupQRFeedback(result);return;}const good=result==='correct';$('feedback').className=good?'correct':'wrong';$('feedback').textContent=good?'正解！':result==='outside'?'このセットのカードQRではありません。':'答えを確認しよう';if(document.createTreeWalker)$('feedback').innerHTML=feedbackArt66(good)+(good?correctMark66():'<span>'+icon63('book')+ruby($('feedback').textContent)+'</span>');if(good)celebrate63();beep(good);if(good){if(mode==='solo'&&session.playMode!=='practice')session.correct++;finishQuestion(true);showAnswer('correct');updateScore();}else if(result==='wrong'){finishQuestion(false);showAnswer();}}
// Group QR feedback is non-blocking; scoring remains in Judge / Round.
const GROUP_QR_FEEDBACK_MS=900, GROUP_QR_RELEASE_MS=1200;
const GROUP_QR_OUTSIDE_FEEDBACK=true; // Unrecognized QR payloads: feedback only, never a miss.
function groupQRFeedback(result){
 if(result==='ignored')return;
 if(result==='correct'){feedback(result);return;}
 if(result==='outside'&&!GROUP_QR_OUTSIDE_FEEDBACK)return;
 // Preserve the existing first wrong-answer record (including review queue behavior).
 // Round.answer is idempotent for the current question; no player penalties are added.
 if(result==='wrong')session.round.answer(false);
 const box=$('feedback');box.className='wrong v78-qrWrong';
 box.innerHTML='<span class="v78-wrongMark" role="status" aria-label="ちがうよ">'+icon63('close')+'<span>ちがうよ</span><small><ruby>次<rt>つぎ</rt></ruby>のカードをどうぞ</small></span>';
 const mark=box.firstElementChild;beep(false);
 setTimeout(()=>{if(box.firstElementChild===mark){box.textContent='';box.className='';}},GROUP_QR_FEEDBACK_MS);
}
function groupQRScan(raw){
 tick(false);if(!active()||session.done)return;
 const key=String(raw).trim(),now=Date.now();
 session.qrLastSeen ||= new Map();const last=session.qrLastSeen.get(key);
 session.qrLastSeen.set(key,now);
 if(last!==undefined&&now-last<GROUP_QR_RELEASE_MS)return;
 answerId(key,true);
}
function answerId(id,qr=false){tick(false);if(!active()||session.done)return;const result=qr?session.judge.scan(id,current().id):session.judge.answer(id,current().id);if(qr&&mode==='group'&&session.playMode==='qr')groupQRFeedback(result);else feedback(result);}
function updateScore(){$('verified').hidden=mode!=='group';$('verified').textContent=mode==='group'?'QR確認済み '+session.judge.awarded.size+'枚':'';$('score').textContent=mode==='solo'&&session.playMode!=='practice'?`正解 ${session.correct}枚`:'';}
function tick(auto=true){
 if(!session||session.paused||session.cameraWaiting)return;
 const now=Date.now(),elapsed=Math.floor((now-session.started)/1000);let text='経過 '+elapsed+'秒';
 if(session.totalLimit){const left=Math.max(0,session.totalLimit-elapsed);text+=' ／ 全体あと'+left+'秒';if(!left){finishGame('時間になりました。');return;}}
 if(session.limit){const left=Math.max(0,session.limit-Math.floor((now-session.questionStarted)/1000));text+=' ／ この問題あと'+left+'秒';if(!left&&!session.done){finishQuestion();$('feedback').className='wrong';$('feedback').textContent='時間です。答えを確認できます。';showAnswer('timeout');}}
 $('clock').textContent=text;$('hintClock').textContent=text;
 if(auto&&session.done&&session.advance==='auto'&&now>=session.autoAt&&screen==='game'&&!layout62?.modalOpen())nextQuestion();
}
function nextQuestion(){tick(false);if(!active())return;if(!session.done)finishQuestion();stopSpeech();const next=session.round.next();if(!next){finishGame();return;}session.questions.push(next);session.index++;showQuestion();}
function finishGame(reason=''){
 if(!session)return;
 const completed=!reason&&session.round.queue.length===0&&session.done;
 const seen=new Set(session.questions.map(c=>c.id));
 const elapsed=Math.floor(((session.paused?session.pausedAt:Date.now())-session.started)/1000);
 lastResult={cards:session.cards.slice(),setName:session.setName,missed:session.cards.filter(c=>session.round.missed.has(c.id)),config:session.config,correct:session.correct,verified:session.judge.awarded.size,asked:session.round.asked,uniqueAsked:seen.size,elapsed,completed,rare:false};
 if(window.ManabatoPresentation)lastResult.rare=window.ManabatoPresentation.draw(completed);

 $('resultText').textContent=reason+(mode==='group'?'QR確認済み '+session.judge.awarded.size+'枚。出題 '+session.round.asked+'問。取ったカードを数えて、みんなで勝敗を確かめましょう。':session.playMode==='practice'?'練習が終了しました。出題 '+session.round.asked+'問。':'正解 '+session.correct+'枚 ／ '+session.round.initial.length+'枚。出題 '+session.round.asked+'問。')+'経過 '+elapsed+'秒。';
 if(document.createTreeWalker){
 const scored=mode==='solo'&&session.playMode!=='practice';
 $('result').querySelector('.celebration').innerHTML=completed&&window.ManabatoPresentation?window.ManabatoPresentation.result(lastResult.rare,character63('08-trophy','result')):character63('08-trophy','result');
 $('resultHome').innerHTML=($('result').querySelector('.v66-resultArt')?icon63('home'):character63('10-bow','goodbye'))+'<span>'+ruby('ホームに戻る')+'</span>';
 $('resultText').innerHTML=`<span class="v63-resultLabel">${ruby(reason||'よくがんばりました！')}</span><strong class="v63-resultNumber">${scored?'<span>'+seen.size+'問中</span> <span><em>'+session.correct+'</em>問正解！</span>':seen.size+'問に挑戦！'}</strong><span class="v65-time">${icon63('clock')} ${ruby('経過時間')} ${Math.floor(elapsed/60)}分${elapsed%60}秒</span>${mode==='group'?'<span>取ったカードを数えて、勝敗を確認してください。</span>':''}`;
 } $('retryMissed').hidden=mode==='group'||!lastResult.missed.length;$('retryMissed').disabled=!lastResult.missed.length;$('usedSet').textContent=lastResult.setName+'：'+lastResult.cards.length+'枚';leave();view('result');
}
function pause(){
 if(!session||session.cameraWaiting)return;const now=Date.now();session.paused=!session.paused;
 if(session.paused){session.pausedAt=now;stopSpeech();if(mode!=='group'||session.playMode!=='qr')stopCamera();}
 else{const delta=now-session.pausedAt;session.started+=delta;session.questionStarted+=delta;session.autoAt+=delta;}
 $('pause').innerHTML=tileContent(session.paused?'▶':'Ⅱ',session.paused?'再開':'一時停止');$('pausedNotice').hidden=!session.paused;
 ['next','pass','repeat','reveal','cameraStart','cameraStop','selfCorrect','selfWrong'].forEach(id=>$(id).disabled=session.paused);
 if(document.createTreeWalker)$('cameraSwitch').disabled=session.paused;
 $('choices').querySelectorAll('button').forEach(b=>b.disabled=session.paused||session.done);
 if(!session.paused)tick();
}
$('pause').onclick=pause;$('pass').onclick=nextQuestion;$('finish').onclick=()=>finishGame('ここまでの結果です。');
function showQuestion(){if(document.createTreeWalker){$('game').classList.remove('v63-settled','v66-duoFeedback');$('game').querySelectorAll('.v63-confetti').forEach(e=>e.remove());}['pass','pause'].forEach(id=>$(id).hidden=false);session.done=false;session.questionStarted=Date.now();session.paused=false;$('pausedNotice').hidden=true;$('pause').innerHTML=tileContent('Ⅱ','一時停止');['next','pass','repeat','reveal','cameraStart','cameraStop','selfCorrect','selfWrong'].forEach(id=>$(id).disabled=false);$('progress').textContent=`${session.round.asked} / ${session.round.initial.length}問`;$('question').innerHTML=session.presentation==='audio'?'音声を聞いて、カードを選んでください。':ruby(current().question);$('speechStatus').textContent='';$('feedback').textContent='';$('feedback').className='';$('answer').hidden=true;$('selfGrade').hidden=true;$('choices').replaceChildren();$('paperControls').hidden=session.playMode==='screen';$('cameraStart').hidden=session.playMode!=='qr';$('cameraStop').hidden=session.playMode!=='qr';if(document.createTreeWalker&&$('cameraSwitch')){$('cameraSwitch').hidden=session.playMode!=='qr';$('cameraSwitch').disabled=false;}$('repeat').hidden=session.presentation==='text';if(session.playMode==='screen')(session.retry&&session.cards.length<4?C.shuffle(session.cards):C.choices(current(),session.cards)).forEach(c=>{const b=document.createElement('button');b.innerHTML=ruby(c.title);b.onclick=()=>answerId(c.id);$('choices').append(b);});if(mode!=='group'||session.playMode!=='qr')$('cameraStatus').textContent='カードを探してください。「答えを見る」で答え合わせもできます。';updateScore();tick();speak();}
function start(cards=selected(),config=null){
 rules();if(!config&&$('start').disabled)return;
 if($('gameKind').value!=='karuta'){launchLegacy($('gameKind').value,cards.map(c=>c.id));return;}
 config=config||{count:$('questionCount').value,method:$('method').value,playMode:modeValue(),presentation:$('presentation').value,rate:Number($('rate').value),limit:Number($('timeLimit').value),totalLimit:Number($('totalLimit').value),advance:$('advance').value};
 const round=new C.Round(cards,config.count,config.method),first=round.next();if(!first)return;
 session={...config,config:{...config},setName:$('setName').value.trim()||sourceName(),round,cards,questions:[first],index:0,correct:0,done:false,paused:false,judge:new C.Judge(cards.map(c=>c.id)),started:Date.now()};
 $('gameSound').checked=$('sound').checked;
 session.cameraWaiting=mode==='group'&&session.playMode==='qr';
 view('game');
 if(session.cameraWaiting){stopSpeech();cameraGate();startGroupCamera();}else showQuestion();
}
$('start').onclick=()=>start();$('next').onclick=nextQuestion;
$('reveal').onclick=()=>{if(!active())return;showAnswer('explicit');if(session.playMode==='self'&&!session.done){$('selfGrade').hidden=false;}else finishQuestion(session.playMode==='practice'||session.playMode==='progress');};
$('selfCorrect').onclick=()=>{if(!active())return;answerId(current().id);$('selfGrade').hidden=true;};
$('selfWrong').onclick=()=>{if(!active()||session.done)return;if(mode==='group'){groupQRFeedback('wrong');$('selfGrade').hidden=true;return;}finishQuestion();$('feedback').className='wrong';$('feedback').textContent='答えを確認しよう';if(document.createTreeWalker)$('feedback').innerHTML=feedbackArt66(false)+'<span>'+icon63('book')+ruby($('feedback').textContent)+'</span>';showAnswer();beep(false);$('selfGrade').hidden=true;};
$('repeat').onclick=speak;
function loadQR(){return window.ZXing?Promise.resolve():Promise.reject(Error('QR部品を利用できません'));}
function closeCameraGate(){if(document.createTreeWalker){$('cameraGate')?.remove();$('game').classList.remove('v77-cameraWaiting');}}
function beginCameraQuestion(){
 if(!session?.cameraWaiting)return;
 session.cameraWaiting=false;session.started=Date.now();closeCameraGate();showQuestion();
}
function cameraGate(reason=''){
 if(!document.createTreeWalker)return;
 closeCameraGate();$('game').classList.add('v77-cameraWaiting');
 const panel=document.createElement('section');panel.id='v59-cameraGate';panel.setAttribute('aria-label','カメラの準備');
 panel.innerHTML='<h2 role="status">'+(reason||'カメラの<ruby>許可<rt>きょか</rt></ruby>を<ruby>待<rt>ま</rt></ruby>っています')+'</h2><p><ruby>問題<rt>もんだい</rt></ruby>・<ruby>音声<rt>おんせい</rt></ruby>・<ruby>時計<rt>とけい</rt></ruby>は、まだ<ruby>始<rt>はじ</rt></ruby>まりません。</p><div><button id="v59-cameraRetry"'+(reason?'':' hidden')+'>もう<ruby>一度<rt>いちど</rt></ruby></button><button id="v59-cameraContinue">カメラなしで<ruby>続<rt>つづ</rt></ruby>ける</button><button id="v59-cameraBack"><ruby>戻<rt>もど</rt></ruby>る</button></div>';
 $('game').append(panel);
 $('cameraRetry').onclick=()=>startGroupCamera();
 $('cameraContinue').onclick=()=>{stopCamera();session.playMode='progress';session.config.playMode='progress';beginCameraQuestion();};
 $('cameraBack').onclick=close;
 $('cameraContinue').focus();
}
// Request permission in the start-button click, before any asynchronous QR setup.
async function startGroupCamera(request=null){
 if(!session||session.paused||session.playMode!=='qr')return;
 stopCamera();const epoch=cameraEpoch;let acquired=null;
 if(session.cameraWaiting)cameraGate();
 $('cameraStatus').innerHTML=ruby('カメラを準備しています…');
 try{
  const pending=C.camera.acquire(request,()=>epoch===cameraEpoch&&!!session,$('cameraSwitch'));
  acquired=await pending;if(!acquired)return;
  if(epoch!==cameraEpoch||!session){acquired.getTracks().forEach(t=>t.stop());return;}
  $('video').srcObject=acquired;
  await loadQR();
  if(epoch!==cameraEpoch||!session)return;
  const r=new window.ZXing.BrowserQRCodeReader();reader=r;$('video').hidden=false;
  await r.decodeFromStream(acquired,$('video'),result=>{
   if(result&&epoch===cameraEpoch&&active()&&!session.done&&screen==='game')groupQRScan(result.getText());
  });
  if(epoch!==cameraEpoch){acquired.getTracks().forEach(t=>t.stop());return;}
  $('cameraStatus').innerHTML=ruby('カードのQRをカメラに向けてください。');
   beginCameraQuestion();
 }catch(error){
  if(acquired)acquired.getTracks().forEach(t=>t.stop());
  if(epoch!==cameraEpoch)return;
  stopCamera();
  $('cameraStatus').innerHTML='カメラを<ruby>使<rt>つか</rt></ruby>えません。<ruby>許可<rt>きょか</rt></ruby>や<ruby>接続<rt>せつぞく</rt></ruby>を<ruby>確認<rt>かくにん</rt></ruby>してください。「<ruby>答<rt>こた</rt></ruby>えを<ruby>見<rt>み</rt></ruby>る」で<ruby>手動<rt>しゅどう</rt></ruby>の<ruby>答<rt>こた</rt></ruby>え<ruby>合<rt>あ</rt></ruby>わせをして、「<ruby>次<rt>つぎ</rt></ruby>へ」で<ruby>続<rt>つづ</rt></ruby>けられます。';
   if(session?.cameraWaiting)cameraGate(error?.name==='NotAllowedError'?'カメラの<ruby>許可<rt>きょか</rt></ruby>がありません。':error?.name==='NotFoundError'||!navigator.mediaDevices?.getUserMedia?'カメラが<ruby>見<rt>み</rt></ruby>つかりません。':acquired?'<ruby>読取部品<rt>よみとりぶひん</rt></ruby>を<ruby>準備<rt>じゅんび</rt></ruby>できません。':'カメラを<ruby>使<rt>つか</rt></ruby>えません。<ruby>接続<rt>せつぞく</rt></ruby>を<ruby>確認<rt>かくにん</rt></ruby>してください。');
 }
}
async function startCamera(request=null){if(!active())return;if(mode==='group')return startGroupCamera(request);stopCamera();const epoch=cameraEpoch;$('cameraStatus').textContent='カメラを準備しています…';try{await loadQR();if(epoch!==cameraEpoch||!session)return;const r=new window.ZXing.BrowserQRCodeReader();reader=r;$('video').hidden=false;const acquired=await C.camera.acquire(request,()=>epoch===cameraEpoch&&!!session,$('cameraSwitch'));if(!acquired)return;$('video').srcObject=acquired;await r.decodeFromStream(acquired,$('video'),(result)=>{if(result&&active()&&!session.done&&screen==='game'&&epoch===cameraEpoch)answerId(result.getText(),true);});if(epoch!==cameraEpoch){r.reset();return;}$('cameraStatus').textContent='カードのQRをカメラに向けてください。';}catch{if(epoch!==cameraEpoch)return;stopCamera();$('cameraStatus').textContent='カメラを使えません。「次へ」で進め、カードの裏面で答え合わせしてください。「答えを見る」も使えます。';}};
$('cameraStart').onclick=()=>startCamera();
$('cameraStop').onclick=()=>{if(!active())return;stopCamera();session.playMode=mode==='solo'?'self':'progress';session.config.playMode=session.playMode;$('cameraStart').hidden=true;$('cameraStop').hidden=true;if(document.createTreeWalker&&$('cameraSwitch'))$('cameraSwitch').hidden=true;$('cameraStatus').textContent=mode==='solo'?'自分で答え合わせに切り替えました。「答えを見る」で確認できます。':'カメラなしで進めます。カードの裏面や「答えを見る」で確認できます。';if(mode==='solo'&&!session.done&&!$('answer').hidden)$('selfGrade').hidden=false;};
function openHints(){hintBack=screen;const cards=C.hintRows(session?session.cards:selected());$('hintCount').textContent=`選んだセット ${cards.length}枚`;$('hintRows').innerHTML=cards.map((c,i)=>`<article class="hintRow" data-print-page="${Math.floor(i/21)}"><div><img loading="lazy" src="${escapeHTML(c.img)}" alt="${escapeHTML(c.title)}の説明画像">${imageCredit(c)}</div><div><h2>${ruby(c.title)}</h2><p>${ruby(c.year)} ／ ${ruby(c.era)}<br>${ruby(c.gameCategory)}</p><p>${ruby(c.question)}</p></div></article>`).join('');view('hints');tick();}
$('setupHint').onclick=openHints;$('gameHint').onclick=openHints;$('closeHint').onclick=()=>view(hintBack);
$('printHint').onclick=async()=>{const imgs=[...$('hintRows').querySelectorAll('img')];imgs.forEach(img=>img.loading='eager');await Promise.all(imgs.map(img=>img.decode().catch(()=>{})));tick();window.print();};
$('homeButton').onclick=close;$('exit').onclick=close;$('again').onclick=()=>{if(lastResult)start(lastResult.cards,{...lastResult.config});};$('retryMissed').onclick=()=>{if(lastResult?.missed.length)start(lastResult.missed,{...lastResult.config,count:'all',method:'review',retry:true});};$('resultHome').onclick=close;
window.addEventListener('pagehide',leave);document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();stopSpeech();}else tick();});
window.speechSynthesis?.getVoices();
setInterval(tick,200);renderFilters();savedOptions();
function tileContent(icon,label){const text=ruby(label);return '<span class="tileIcon" aria-hidden="true">'+icon63(icon)+'</span><span>'+text+'</span>';}
const buttonIcons={exit:'⌂',homeButton:'⌂',setupHint:'▤',gameHint:'▤',closeHint:'↩',printHint:'▤',allCards:'↺',loadSet:'▤',saveSet:'▣',duplicateSet:'▣',quickSet:'▤',repeat:'↻',pause:'Ⅱ',pass:'⇥',next:'➜',finish:'■',again:'↻',retryMissed:'↺',cleanup:'▣',resultHome:'⌂',cameraStart:'▣',cameraStop:'□',reveal:'◉',selfCorrect:'○',selfWrong:'×'};
Object.entries(buttonIcons).forEach(([id,icon])=>$(id).innerHTML=tileContent(icon,$(id).textContent));
// Keep native values for existing integrations, with accessible tile buttons for children.
const tileGroups=[];
function syncTiles(){tileGroups.forEach(({select,buttons})=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===select.value))));}
function tileSelect(id){const select=$(id);if(!select.options)return;const old=tileGroups.find(g=>g.select===select);if(old){old.box.remove();tileGroups.splice(tileGroups.indexOf(old),1);}const box=document.createElement('div');box.className='optionTiles';box.setAttribute('role','group');box.setAttribute('aria-label',select.parentElement.firstChild.textContent.trim());const buttons=[...select.options].map(option=>{const b=document.createElement('button');b.type='button';b.dataset.value=option.value;b.innerHTML=tileContent(({playMode:'▣',groupMode:'▣',method:'↻',questionCount:'＃',timeLimit:'◷',totalLimit:'◷',presentation:'♪',rate:'▷',advance:'➜',savedSets:'▤'})[id],option.textContent);b.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change'));syncTiles();};box.append(b);return b;});select.hidden=true;select.after(box);tileGroups.push({select,buttons,box});}
if($('presentationWrap').append){$('advanced').append($('presentationWrap'));}
['playMode','groupMode','method','questionCount','timeLimit','totalLimit','presentation','rate','advance','savedSets'].forEach(tileSelect);tilesReady=true;syncTiles();
if(document.createTreeWalker){const walker=document.createTreeWalker($('root'),NodeFilter.SHOW_TEXT),nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);nodes.forEach(n=>{if(n.parentElement.closest('ruby,option,script,style'))return;const html=ruby(n.textContent);if(html.includes('<ruby>')){const span=document.createElement('span');span.innerHTML=html;n.replaceWith(span);}});}
// v62: each selection is a separate, paged screen. Original controls/IDs keep their handlers.
if(document.createTreeWalker){
 const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
 const button=(id,icon,label,fn)=>{const b=make('button');b.id=id;b.type='button';b.innerHTML=tileContent(icon,label);b.onclick=fn;return b;};
 const page=make('section','v62-page');page.id='v62-selection';page.hidden=true;
 const head=make('div','v62-pageHead'),title=make('h1'),body=make('div','v62-pageBody'),nav=make('div','v62-pageNav');
 let pageOrigin;
 const back=button('v62-back','↩','戻る',()=>{view('setup');(pageOrigin?.getClientRects().length?pageOrigin:document.getElementById('v68-cards'))?.focus();});head.append(back,title);page.append(head,body,nav);$('root').append(page);
 let panels=[],panelIndex=0,itemsPage=0,activePanel=null;
 const prev=button('v62-prev','◀','前のページ',()=>turn(-1)),counter=make('span'),next=button('v62-next','▶','次のページ',()=>turn(1));nav.append(prev,counter,next);
 const content=$('setupContent'),cardDetails=$('cardList').parentElement.parentElement,setDetails=$('savedSets').closest('details');
 const staging=make('div');staging.hidden=true;staging.id='v62-staging';$('root').append(staging);
 const cardParts=[$('categories').parentElement,$('eras').parentElement,$('cardList').parentElement];
 cardParts[2].open=true;
 const cardTabs=make('div','v62-tabs');cardTabs.id='v62-cardTabs';
 ['仲間','時代','カード'].forEach((label,i)=>cardTabs.append(button('v62-cardTab'+i,['🧩','⌛','🃏'][i],label,()=>{panelIndex=i;itemsPage=0;renderPage();})));
 const cardsTop=make('div','v62-cardTop');cardsTop.append(cardTabs,$('allCards'));staging.append(cardsTop,...cardParts);
 const count=$('count');count.hidden=true;staging.append(count);cardDetails.remove();
 const setsParts=[make('div','v62-setPanel'),make('div','v62-setPanel')];
 setsParts[0].append($('savedSets').parentElement,$('loadSet'),$('quickSet'));
 setsParts[1].append($('setName').parentElement,$('saveSet'),$('duplicateSet'),$('saveStatus'));staging.append(...setsParts);setDetails.remove();
 const advanced=$('advanced');advanced.open=false;advanced.querySelector('summary').hidden=true;const advancedParts=[...advanced.children].filter(e=>e.tagName!=='SUMMARY'&&!e.hidden);staging.append(...advancedParts,advanced);
 const rule=$('rules').parentElement;staging.append(rule);
 content.querySelector('h1').hidden=true;$('modeLabel').hidden=false;content.prepend($('modeLabel'));
 const dashboard=make('div','v62-dashboard');
 const sources=make('div','v67-sources');sources.setAttribute('role','group');sources.setAttribute('aria-label','出題するカード');
 const quickSource=button('v67-quick','🃏','登録したカード',()=>chooseSource('quick',registeredIds));
 const allSource=button('v67-all','🃏','すべてのカード',()=>chooseSource('all'));
 const savedSource=make('div','v67-savedSource');let savedPage=0;
 const savedPrev=button('v67-savedPrev','◀','',()=>{savedPage--;refreshSources();});savedPrev.setAttribute('aria-label','前の保存セット');
 const savedNext=button('v67-savedNext','➜','',()=>{savedPage++;refreshSources();});savedNext.setAttribute('aria-label','次の保存セット');
 const savedButton=button('v67-saved','▤','',()=>{const s=saved[savedPage];chooseSource('saved:'+s.name,s.ids,s.name);});
 savedSource.append(savedPrev,savedButton,savedNext);sources.append(quickSource,allSource,savedSource);staging.append(sources);
 function refreshSources(){
  const ids=selected().map(c=>c.id),expected=sourceKey==='quick'?registeredIds:sourceKey==='all'?standard.map(c=>c.id):saved.find(s=>'saved:'+s.name===sourceKey)?.ids;
  if(expected){const valid=C.select(subject.cards,{ids:expected}).map(c=>c.id);if(ids.length!==valid.length||ids.some(id=>!valid.includes(id)))sourceKey='custom';}
  const paint=(b,key,label)=>{b.innerHTML=tileContent(sourceKey===key?'✓':'🃏',label);b.setAttribute('aria-pressed',String(sourceKey===key));};
  paint(quickSource,'quick',`登録したカード（${C.select(subject.cards,{ids:registeredIds}).length}枚）`);quickSource.disabled=!registeredIds.length;
  paint(allSource,'all',`すべてのカード（${standard.length}枚）`);
  savedSource.hidden=!saved.length;savedPage=Math.max(0,Math.min(savedPage,saved.length-1));
  if(saved.length){const s=saved[savedPage],short=window.matchMedia('(max-height:500px)').matches&&s.name.length>16?s.name.slice(0,15)+'…':s.name;paint(savedButton,'saved:'+s.name,short+'（'+C.select(subject.cards,{ids:s.ids}).length+'枚）');savedButton.title=s.name;savedButton.setAttribute('aria-label',s.name+'を選ぶ');savedButton.dataset.long=String(s.name.length>20);}
  savedPrev.hidden=savedNext.hidden=saved.length<2;savedPrev.disabled=savedPage===0;savedNext.disabled=savedPage===saved.length-1;
  cardsButton.innerHTML=tileContent('🃏',`絞り込み（${ids.length}枚）`);
  cardsButton.setAttribute('aria-label',sourceName()+` ${ids.length}枚・カードの絞り込み`);
  summary.innerHTML=ruby(sourceName()+`（${ids.length}枚）`);
  summary.title=sourceName();
 }
 const cardsButton=button('v62-cards','🃏','カード（126枚）',()=>selectPage('カードを選ぶ',cardParts,true));
 // v68: optional choices live behind three compact, reachable entry points.
 dashboard.append(cardsButton,button('v62-sets','▣','セットを保存・使う',()=>selectPage('セット',setsParts)));
 const cardHub=make('div','v68-cardHub');cardHub.append(sources,dashboard);staging.append(cardHub);
 const summary=make('p','v68-cardSummary');summary.id='v68-cardSummary';summary.setAttribute('aria-live','polite');
 document.getElementById('homeBtn').addEventListener('click',()=>{registrationReturn=false;});
 const registrationRow=make('div','v69-registrationRow');registrationRow.append(summary,button('v69-register','cards','登録を変える',changeRegistration));registrationRow.append(button('v70-manage','cards','登録を見る・外す',()=>window.KarutaQuick.open()));content.append(registrationRow);
 const secondary=make('div','v68-secondary');
 secondary.append(button('v68-cards','🃏','カードを変える',()=>selectPage('カードを変える',[cardHub])),button('v62-advanced','⚙','くわしい設定',()=>selectPage('くわしい設定',advancedParts)));
 const setupHintButton=$('setupHint');staging.append(setupHintButton);
 const help=button('v62-help','？','遊び方',()=>modal('遊び方',()=>{const box=make('div'),p=make('p');p.innerHTML=ruby($('rules').textContent+' ヒントは何度でも確認できます。確認中も時間は進みます。');box.append(p,$('setupHint'));return box;}));
 secondary.append(help);$('setupActions').append(secondary);
 const modeNames={screen:['📱','カードなし4択'],qr:['📷','カードあり QR自動採点'],self:['✋','自己採点'],practice:['🌱','点数なしの練習'],progress:['📣','カメラなし']};
 for(const id of ['playMode','groupMode'])tileGroups.find(g=>g.select===$(id)).buttons.forEach(b=>b.innerHTML=tileContent(...modeNames[b.dataset.value]));
 tileGroups.find(g=>g.select===$('groupMode')).buttons.find(b=>b.dataset.value==='qr').innerHTML=tileContent('qr','カードとカメラ');
 function stash(){if(activePanel){staging.append(activePanel);activePanel=null;}staging.append(cardsTop);}
 function selectPage(label,parts,cards=false){pageOrigin=document.activeElement;stash();panels=parts;panelIndex=0;itemsPage=0;page.dataset.cards=String(cards);title.textContent=label;view('selection');renderPage();back.focus();}
 function itemList(){return activePanel?.querySelector('.checks,.optionTiles');}
 function renderPage(){stash();body.replaceChildren();activePanel=panels[panelIndex];if(page.dataset.cards==='true')body.append(cardsTop);body.append(activePanel);activePanel.hidden=false;
  if(activePanel.tagName==='DETAILS')activePanel.open=true;
  const list=itemList(),size=4,items=list?[...list.children]:[],pages=Math.max(1,Math.ceil(items.length/size));itemsPage=Math.min(itemsPage,pages-1);
  items.forEach((e,i)=>e.hidden=i<itemsPage*size||i>=(itemsPage+1)*size);
  counter.textContent=`${panelIndex+1} / ${panels.length} ・ ${itemsPage+1} / ${pages}`;prev.disabled=panelIndex===0&&itemsPage===0;next.disabled=panelIndex===panels.length-1&&itemsPage===pages-1;
  [...cardTabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===panelIndex)));
 }
 function turn(delta){const list=itemList(),pages=Math.max(1,Math.ceil((list?.children.length||0)/4));itemsPage+=delta;if(itemsPage>=pages){panelIndex++;itemsPage=0;}else if(itemsPage<0){panelIndex--;const list=panels[panelIndex].querySelector('.checks,.optionTiles');itemsPage=Math.max(0,Math.ceil((list?.children.length||0)/4)-1);}renderPage();}
 const dialog=make('dialog','v62-dialog');dialog.id='v62-dialog';const dialogHead=make('div','v62-pageHead'),dialogTitle=make('h2'),dialogBody=make('div','v62-dialogBody');let returnFocus;
 const closeDialog=button('v62-closeDialog','✕','閉じる',()=>dialog.close());dialogHead.append(dialogTitle,closeDialog);dialog.append(dialogHead,dialogBody);$('root').append(dialog);
 dialog.addEventListener('close',()=>returnFocus?.focus());
 function modal(label,build){returnFocus=document.activeElement;staging.append(setupHintButton);dialogTitle.textContent=label;dialogBody.replaceChildren(build());dialog.showModal();closeDialog.focus();}
 const hintNav=make('div','v62-pageNav noPrint'),hintCounter=make('span');let hintPage=0;
 const hintPrev=button('v62-hintPrev','◀','前のページ',()=>{hintPage--;renderHints();}),hintNext=button('v62-hintNext','▶','次のページ',()=>{hintPage++;renderHints();});hintNav.append(hintPrev,hintCounter,hintNext);$('hints').append(hintNav);
 function renderHints(){const rows=[...$('hintRows').children];hintPage=Math.max(0,Math.min(hintPage,rows.length-1));rows.forEach((e,i)=>e.hidden=i!==hintPage);hintCounter.textContent=rows.length?`${hintPage+1} / ${rows.length}`:'0 / 0';hintPrev.disabled=hintPage===0;hintNext.disabled=hintPage>=rows.length-1;}
 // Keep all rows in the DOM for printing; screen pagination does not change the selected set.
 // Separate print pages keep screen pagination intact and avoid grid fragmentation.
 function prepareHintPrint(){
  document.getElementById('v71-printPages')?.remove();
  if(screen!=='hints')return;
  const pages=document.createElement('div');pages.id='v71-printPages';
  const rows=[...$('hintRows').children];
  for(let i=0;i<rows.length;i+=21){
   const page=document.createElement('section');page.className='hintPrintPage';
   const heading=document.createElement('div');heading.className='hintPrintHeading';
   heading.textContent=`ヒントシート　${rows.length}枚　${i/21+1} / ${Math.ceil(rows.length/21)}`;
   const grid=document.createElement('div');grid.className='hintPrintGrid';
   for(const row of rows.slice(i,i+21)){const copy=row.cloneNode(true);copy.hidden=false;copy.querySelector('img').loading='eager';grid.append(copy);}
   page.append(heading,grid);pages.append(page);
  }
  $('hints').append(pages);
 }
 window.addEventListener('beforeprint',prepareHintPrint);
 window.addEventListener('afterprint',()=>{document.getElementById('v71-printPages')?.remove();renderHints();});
 $('gameContent').append($('choices'),$('answer'));
 layout62={refreshSources,modalOpen:()=>dialog.open,view(name){page.hidden=name!=='selection';if(name!=='selection')stash();if(dialog.open)dialog.close();if(name==='hints'){hintPage=0;renderHints();}},detail(c){modal('答えを詳細',()=>{const box=make('div','v62-detail');box.innerHTML=`<div><h2>${ruby(c.title)}</h2><p>${ruby(c.year)} ／ ${ruby(c.era)}</p><p>${ruby(c.question)}</p></div><figure><img src="${escapeHTML(c.img)}" alt="${escapeHTML(c.title)}の説明画像">${imageCredit(c)}</figure>`;return box;});}};
 const refresh=()=>{refreshSources();if(screen==='selection')renderPage();};
 new MutationObserver(refresh).observe($('cardList'),{childList:true});
 new MutationObserver(()=>{refreshSources();if(screen==='selection')renderPage();}).observe($('savedSets'),{childList:true});
 // The cleanup screen uses the same bounded-page approach, preserving the original handlers.
 const old=id=>document.getElementById(id),cleanup=old('tab-cleanup'),cleanupTabs=make('div','v62-cleanupTabs'),cleanupBody=make('div','v62-cleanupBody');
 const manual=old('cleanupManual'),photos=old('cleanupPhotos'),camera=make('div','v62-cleanupCamera'),result=old('cleanupResult');
 camera.append(old('cleanupStart').parentElement,old('cleanupVideo'),old('cleanupCamStatus'));
 const footer=old('cleanupFinish').parentElement;footer.classList.add('v62-cleanupFooter');
 cleanupBody.append(manual,camera,photos,result);cleanup.append(cleanupTabs,cleanupBody,footer);
 const cleanPanels=[manual,camera,photos,result];let cleanPanel=0,cleanPage=0;
 const cleanNav=make('div','v62-pageNav'),cleanCounter=make('span');
 const cleanPrev=button('v62-cleanPrev','◀','前のページ',()=>{cleanPage--;renderClean();}),cleanNext=button('v62-cleanNext','▶','次のページ',()=>{cleanPage++;renderClean();});cleanNav.append(cleanPrev,cleanCounter,cleanNext);cleanup.append(cleanNav);
 ['手でチェック','カメラ','写真','結果'].forEach((label,i)=>cleanupTabs.append(button('v62-cleanTab'+i,['✋','📷','🖼','✓'][i],label,()=>{cleanPanel=i;cleanPage=0;renderClean();})));
 function renderClean(){const child=!old('app').classList.contains('teacher-room');if(!child){cleanPanels.forEach(e=>e.hidden=false);cleanup.querySelectorAll('.cleanup-card').forEach(e=>e.hidden=false);cleanNav.hidden=true;return;}
  cleanPanels.forEach((e,i)=>e.hidden=i!==cleanPanel);manual.open=true;photos.open=true;
  const rows=[...(cleanPanel===3?result:old('cleanupList')).querySelectorAll('.cleanup-card')],pages=Math.max(1,Math.ceil(rows.length/2));cleanPage=Math.max(0,Math.min(cleanPage,pages-1));rows.forEach((e,i)=>e.hidden=i<cleanPage*2||i>=cleanPage*2+2);
  cleanNav.hidden=cleanPanel===1||cleanPanel===2;cleanCounter.textContent=`${cleanPage+1} / ${pages}`;cleanPrev.disabled=cleanPage===0;cleanNext.disabled=cleanPage===pages-1;
  [...cleanupTabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===cleanPanel)));
 }
 function cleanVisibility(){const app=old('app'),active=cleanup.style.display!=='none'&&!app.classList.contains('teacher-room')&&$('root').hidden;
  if(app.classList.contains('v62-cleanup')!==active)app.classList.toggle('v62-cleanup',active);
 }
 const resetCleanPage=()=>{cleanPanel=({camera:1,photo:2})[journey.kind]||0;cleanPage=0;};
 new MutationObserver(()=>{if(cleanup.style.display!=='none')resetCleanPage();cleanVisibility();renderClean();}).observe(cleanup,{attributes:true,attributeFilter:['style']});
 new MutationObserver(()=>{cleanVisibility();renderClean();}).observe(old('app'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{renderClean();}).observe(old('cleanupList'),{childList:true});
 new MutationObserver(()=>{if(result.children.length){cleanPanel=3;cleanPage=0;}else resetCleanPage();renderClean();}).observe(result,{childList:true});
}
if(document.createTreeWalker){
 window.KarutaIcon63=icon63;window.KarutaRuby63=ruby;
 const brand=document.createElement('div');brand.className='v65-brand';brand.innerHTML='まなバト '+ruby('歴史編');$('root').prepend(brand);
 for(const id of ['sound','gameSound'])$(id).parentElement.insertAdjacentHTML('beforeend','<span class="v63-soundIcon" aria-hidden="true">'+icon63('sound')+'</span>');
 const toggle=document.createElement('button');toggle.id='v63-yomi';toggle.type='button';toggle.onclick=()=>{if(YOMI_MODE!=='kanji')YOMI_MODE='kana';document.querySelector('.yomi-btn').click();};$('root').prepend(toggle);
 const sync=()=>{document.documentElement.classList.toggle('v63-noRuby',YOMI_MODE==='kanji');toggle.textContent=YOMI_MODE==='kanji'?'ふりがな：オフ':'ふりがな：オン';};
 const oldYomi=renderYomiBtns;renderYomiBtns=function(){oldYomi();sync();};sync();
 $('result').querySelector('.celebration').innerHTML=character63('08-trophy','result');
 $('resultHome').innerHTML=character63('10-bow','goodbye')+'<span>'+ruby('ホームに戻る')+'</span>';
 const prompt=document.createElement('div');prompt.className='v65-prompt';$('question').before(prompt);prompt.innerHTML=character63('05-think','question');prompt.append($('question'));
 $('setup').insertAdjacentHTML('beforeend',character63('02-teach','solo')+character63('02-teach','group'));
 document.getElementById('tab-study').insertAdjacentHTML('beforeend',character63('07-read','study'));
 for(const [id,symbol,label] of [['studyAgain','sound','もう一度読む'],['studyShow','cards','答えを見る'],['studyNg','repeat','まだ'],['studyOk','check','覚えた']])document.getElementById(id).innerHTML=icon63(symbol)+' '+ruby(label);
 $('hints').querySelector('h1').insertAdjacentHTML('beforeend',character63('09-idea','hint'));  
 document.getElementById('journey').insertAdjacentHTML('beforeend',character63('01-wave','home'));
}
function open(players){
 registrationReturn=false;
 if(document.createTreeWalker){const image=document.querySelector('[data-place=home]');if(image&&!image.classList.contains('v66-paired'))image.src='images/chars/01-wave.webp';}
 $('developmentKind').hidden=true;$('gameKind').value='karuta';
 journeyStop();mode=players==='group'?'group':'solo';if(document.createTreeWalker)$('setup').dataset.players=mode;
 document.getElementById('app').style.display='none';$('root').hidden=false;
 document.documentElement.classList.add('v59-active');
 $('sound').checked=!SOUND_OFF;$('gameSound').checked=!SOUND_OFF;$('rate').value='0.9';
 $('method').value=mode==='group'?'once':'review';$('questionCount').value=mode==='group'?'all':'10';
 $('timeLimit').value='0';$('totalLimit').value='0';$('timing').value='normal';$('advance').value='auto';$('presentation').value='both';
 $('playMode').value='screen';$('groupMode').value='qr';$('advanced').open=false;syncTiles();
 readRegistered();try{saved=store.read('sets',[]);savedOptions();}catch{ /* Keep the invalid original untouched. */ }
 chooseSource(registeredIds.length?'quick':'all',registeredIds.length?registeredIds:undefined);
 showSetup();
}
function close(){registrationReturn=false;if(session&&!window.confirm('ゲームを終了してホームへ戻りますか？'))return;legacyActive=false;document.documentElement.classList.remove('v59-group');leave();$('root').hidden=true;document.documentElement.classList.remove('v59-active','v59-hints');document.getElementById('app').style.display='';journeyHome();}
function launchLegacy(kind,ids){
 leave();$('root').hidden=true;document.documentElement.classList.remove('v59-active','v59-hints');
 document.getElementById('app').style.display='';
 journey.activity='game';journey.kind=kind;journey.step='running';sessionIds=ids.slice();
 document.getElementById('journey').hidden=true;document.getElementById('journeyBar').hidden=false;
 document.querySelector('.tab[data-tab="game"]').click();
 document.querySelector('input[name="gameKind"][value="'+(kind==='matchEra'?'match':kind)+'"]').checked=true;
 if(kind==='sort')document.getElementById('sortN').value='3';
 if(kind==='match'||kind==='matchEra')document.getElementById('matchKey').value=kind==='matchEra'?'era':'group';
 document.documentElement.classList.toggle('v59-group',mode==='group');
 document.querySelectorAll('input[name=levels]').forEach(input=>input.checked=true);
 legacyActive=true;try{updateGameKindUI();startGame(false);}catch(e){legacyActive=false;document.documentElement.classList.remove('v59-group');journeyStop();open(mode);$('startNotice').textContent='開始できませんでした：'+e.message;}
}
let legacyActive=false;
const previousPoint=addCommonPoint;
addCommonPoint=function(n){if(!legacyActive||mode!=='group')previousPoint(n);};
const previousBack=backToMenu;
backToMenu=function(){if(!legacyActive)return previousBack();legacyActive=false;document.documentElement.classList.remove('v59-group');journeyStop();open(mode);};
const previousJourneyBack=document.getElementById('journeyBack').onclick;
document.getElementById('journeyBack').onclick=function(){if(registrationReturn&&journey.step==='collect')return returnFromRegistration();if(legacyActive)return backToMenu();return previousJourneyBack();};
function soundChange(input){SOUND_OFF=!input.checked;$('sound').checked=!SOUND_OFF;$('gameSound').checked=!SOUND_OFF;if(typeof renderSoundBtn==='function')renderSoundBtn();if(SOUND_OFF){stopSpeech();if(session&&session.presentation==='audio')$('question').innerHTML=ruby(current().question);}}
$('sound').onchange=()=>soundChange($('sound'));$('gameSound').onchange=()=>soundChange($('gameSound'));
$('cleanup').onclick=()=>{if(!lastResult)return;const used={name:lastResult.setName,ids:lastResult.cards.map(c=>c.id)};close();window.KarutaCleanup(used);};
$('homeHint').onclick=()=>{open('solo');openHints();};
// Quick management is deliberately local: only karuta.quick can be written here.
function initQuick70(){
 const old=id=>document.getElementById(id), make=(tag,id)=>{const e=document.createElement(tag);if(id)e.id=id;return e;};
 const button=(id,label,fn)=>{const e=make('button',id);e.type='button';e.innerHTML=ruby(label);e.onclick=fn;return e;};
 const list=make('dialog','v70-quickDialog'),head=make('header'),title=make('h2','v70-quickTitle'),grid=make('div','v70-quickGrid'),nav=make('footer'),counter=make('span');
 list.setAttribute('aria-labelledby',title.id);let page=0,origin;
 const close=button('v70-quickClose','閉じる',()=>list.close()),prev=button('v70-quickPrev','前へ',()=>{page--;render();}),next=button('v70-quickNext','次へ',()=>{page++;render();}),all=button('v70-quickAll','すべて外す',()=>confirmRemove());
 head.append(title,close);nav.append(prev,counter,next,all);list.append(head,grid,nav);document.body.append(list);
 list.addEventListener('close',()=>origin?.focus());
 function ids(){return C.storage(localStorage).quick();}
 function render(){
  const registered=ids();page=Math.max(0,Math.min(page,Math.ceil(registered.length/4)-1));title.innerHTML=ruby(`登録したカード（${registered.length}枚）`);grid.replaceChildren();
  registered.slice(page*4,page*4+4).forEach(id=>{const c=ITEMS.find(c=>c.id===id),card=make('article');card.className='v70-card';const img=make('img'),name=make('h3');img.src=C.imagePath(c?.img);img.alt=c?.title||id;name.innerHTML=ruby(c?.title||id);card.append(img,name,button('', '外す',()=>confirmRemove(id)));grid.append(card);});
  if(!registered.length){const p=make('p');p.textContent='登録したカードはありません。';grid.append(p);}
  counter.textContent=`${page+1} / ${Math.max(1,Math.ceil(registered.length/4))}`;prev.disabled=page===0;next.disabled=(page+1)*4>=registered.length;all.disabled=!registered.length;
 }
 const confirm=make('dialog','v70-confirm'),message=make('p','v70-confirmMessage'),error=make('p','v70-quickError'),actions=make('footer');let pending=[],returnFocus;
 confirm.setAttribute('aria-labelledby',message.id);error.setAttribute('role','alert');
 const cancel=button('v70-cancel','戻る',()=>confirm.close()),remove=button('v70-remove','登録を消す',()=>{
  try{
   const remaining=ids().filter(id=>!pending.includes(id));localStorage.setItem('karuta.quick',JSON.stringify(remaining));
   QUICK_SET=new Set(remaining);REG.added=0;updateQuickCount();window.KarutaGame.refreshQuick();
   old('kioskStatus').textContent='登録を外しました。';confirm.close();if(list.open){render();close.focus();}
  }catch(e){error.textContent='登録を変更できませんでした。保存の設定を確認してください。';}
 });actions.append(cancel,remove);confirm.append(message,error,actions);document.body.append(confirm);confirm.addEventListener('close',()=>returnFocus?.isConnected&&returnFocus.focus());
 function confirmRemove(id){
  stopCam();
  try{pending=ids().filter(x=>id===undefined||x===id);}catch{old('kioskStatus').textContent='登録を読み込めませんでした。';return;}
  if(!pending.length)return;returnFocus=document.activeElement;message.innerHTML=ruby(`${pending.length}枚の登録を消します。消した登録は`)+ '<ruby>元<rt>もと</rt></ruby>'+ruby('に戻せません。');error.textContent='';confirm.showModal();cancel.focus();
 }
 window.KarutaQuick={open(){stopCam();origin=document.activeElement;page=0;try{render();list.showModal();close.focus();}catch{old('kioskStatus').textContent='登録を読み込めませんでした。';}},confirm:confirmRemove};
 // Move existing nodes so all camera, QR, manual and photo handlers survive.
 const kiosk=old('tab-kiosk'),camera=make('section','v70-camera'),side=make('section','v70-registerTools'),bar=make('div','v70-cameraActions'),photos=make('div','v70-photos'),manual=make('div','v70-manual'),stash=make('div');stash.hidden=true;
 const labels={camStart:'カメラで読む',camStop:'停止',manualBtn:'登録',showQuick:'集めたカードを見る',clearQuick:'すべて外す',bulkBtn:'写真で登録',bulkPick:'アルバムから選ぶ'};
 Object.entries(labels).forEach(([id,label])=>{old(id).innerHTML=ruby(label);old(id).className='btn';});
 const done=button('v81-registerDone','完了',()=>{stopCam();old('journeyBack').click();});
 done.innerHTML='<ruby>完了<rt>かんりょう</rt></ruby>';
 old('journeyBar').append(done);
 bar.append(old('camStart'),old('camStop'));camera.append(bar,old('video'),old('camStatus'));
 const label=make('label');label.htmlFor='manual';label.innerHTML='<ruby>番号<rt>ばんごう</rt></ruby>・コード';old('manual').placeholder='例：5、発1、kg:R006';manual.append(label,old('manual'),old('manualBtn'));
 photos.append(old('bulkBtn'),old('bulkPick'),old('bulkFileCam'),old('bulkFileAlbum'));
 const heading=make('h2');heading.innerHTML=ruby('カード登録');const note=make('p');note.innerHTML=ruby('カードのQRをカメラに映してください。');
 side.append(heading,note,old('regBanner'),old('showQuick'),photos,manual,old('kioskStatus'));
 const teacherTools=make('div','v70-playerTools');teacherTools.append(old('currentPlayer').parentElement,old('showHand'),old('clearQuick'));side.append(teacherTools);
 // Photo feedback can be long; keep it in a dedicated dialog.
 const photoDialog=make('dialog','v70-photoDialog'),photoClose=button('v70-photoClose','閉じる',()=>photoDialog.close());photoDialog.append(photoClose,old('bulkPanel'));document.body.append(photoDialog);
 ['bulkFileCam','bulkFileAlbum'].forEach(id=>{const input=photos.querySelector('#'+id),handler=input.onchange;input.onchange=function(event){if(this.files?.length&&!photoDialog.open)photoDialog.showModal();return handler.call(this,event);};});
 while(kiosk.firstChild)stash.append(kiosk.firstChild);kiosk.append(camera,side,stash);
}
if(document.createTreeWalker){initQuick70();$('printHint').innerHTML=tileContent('cards','印刷する');}
presentationReady.then(()=>window.ManabatoPresentation?.mount());
window.KarutaGame={open,close,refreshQuick(){readRegistered();if(sourceKey==='quick')chooseSource(registeredIds.length?'quick':'all',registeredIds.length?registeredIds:undefined);else renderSelection();},openHints(){open('solo');openHints();},getResult(){return lastResult?{correct:lastResult.correct,asked:lastResult.uniqueAsked,completed:lastResult.completed,rare:lastResult.rare}:null;},openDevelopment(){open('solo');$('developmentKind').hidden=false;}};if(document.createTreeWalker){journeyRender();const readyHome=()=>{if(!loaded)return;startup.disconnect();if(!currentSubject)enterSubject('history');};const startup=new MutationObserver(readyHome);startup.observe(document.getElementById('goHistory'),{attributes:true,attributeFilter:['disabled']});readyHome();}
// v73: retain the existing stop/reacquire and QR recognition paths.
if(document.createTreeWalker){
 const icon='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 5l2-2h4l2 2h4v15H4V5z"/><path d="M8 11a4 4 0 0 1 7-2l2 2m0-4v4h-4M16 15a4 4 0 0 1-7 2l-2-2m0 4v-4h4"/></svg>';
 const add=(id,after,restart,getStream)=>{const b=document.createElement('button');b.id=id;b.className='v73-cameraSwitch';b.innerHTML=icon+'<span>カメラ<ruby>切替<rt>きりかえ</rt></ruby></span>';document.getElementById(after).after(b);KarutaCore.camera.bind(b,restart,getStream);};
 add('v59-cameraSwitch','v59-cameraStart',request=>startCamera(request),()=>$('video').srcObject);
 add('camSwitch','camStart',request=>startCam(false,request),()=>document.getElementById('video').srcObject);
}

})();

