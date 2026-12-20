(function(root) {
  'use strict';
  // v69 confirmed table + 14 user-approved classifications (2026-12-20).
  const KINDS=Object.freeze({"R001":"人物","R002":"法令","R003":"制度・役職","R004":"事件・出来事","R005":"文化・建築","R006":"文化・建築","R007":"事件・出来事","R008":"制度・役職","R009":"事件・出来事","R010":"事件・出来事","R011":"法令","R012":"制度・役職","R013":"制度・役職","R014":"法令","R015":"都・場所","R016":"法令","R017":"制度・役職","R018":"文化・建築","R019":"文化・建築","R020":"文化・建築","R021":"文化・建築","R022":"文化・建築","R023":"文化・建築","R024":"人物","R025":"都・場所","R026":"制度・役職","R027":"人物","R028":"人物","R040":"人物","R041":"制度・役職","R042":"文化・建築","R043":"文化・建築","R044":"人物","R045":"人物","R046":"人物","R047":"文化・建築","R048":"文化・建築","R049":"事件・出来事","R050":"文化・建築","R051":"文化・建築","R052":"文化・建築","R053":"人物","R054":"文化・建築","R055":"人物","R056":"文化・建築","R057":"人物","R058":"制度・役職","R059":"人物","R060":"人物","R061":"文化・建築","R062":"人物","R063":"事件・出来事","R064":"制度・役職","R065":"人物","R066":"文化・建築","R067":"事件・出来事","R068":"事件・出来事","R069":"人物","R070":"制度・役職","R071":"事件・出来事","R072":"人物","R073":"人物","R074":"制度・役職","R075":"制度・役職","R076":"制度・役職","R077":"制度・役職","R078":"人物","R079":"事件・出来事","R080":"制度・役職","R081":"人物","R082":"法令","R083":"人物","R084":"人物","R085":"事件・出来事","R086":"法令","R088":"人物","R089":"人物","R090":"人物","R091":"人物","R092":"人物","R093":"人物","R095":"文化・建築","R097":"文化・建築","R098":"人物","R099":"文化・建築","R100":"文化・建築","R101":"文化・建築","R102":"人物","R103":"事件・出来事","R104":"人物","R105":"事件・出来事","R106":"人物","R107":"制度・役職","R108":"制度・役職","R109":"人物","R110":"事件・出来事","R111":"事件・出来事","R112":"事件・出来事","R113":"都・場所","R114":"制度・役職","R115":"制度・役職","R116":"制度・役職","R117":"事件・出来事","R118":"事件・出来事","R119":"事件・出来事","R120":"事件・出来事","R121":"制度・役職","R122":"法令","R123":"文化・建築","R124":"文化・建築","R125":"文化・建築","R126":"人物","R127":"文化・建築","R128":"人物","R129":"事件・出来事","R130":"人物","R131":"人物","R132":"事件・出来事","R133":"事件・出来事","R134":"制度・役職","R135":"事件・出来事","R136":"人物","R137":"都・場所","R138":"制度・役職","R139":"制度・役職","R140":"法令","R141":"事件・出来事","R142":"事件・出来事","R143":"事件・出来事","R144":"事件・出来事","R145":"文化・建築","R146":"文化・建築","R147":"人物","R148":"文化・建築","R149":"人物","R150":"人物","R151":"文化・建築","R152":"人物","R153":"制度・役職","R154":"事件・出来事","R155":"制度・役職","R156":"制度・役職","R157":"制度・役職","R158":"制度・役職","R159":"法令","R160":"法令","R161":"人物","R162":"制度・役職","R163":"制度・役職","R164":"制度・役職","R165":"制度・役職","R166":"制度・役職","R167":"制度・役職","R168":"都・場所","R169":"法令","R170":"制度・役職","R171":"制度・役職","R172":"事件・出来事","R173":"人物","R174":"制度・役職","R175":"都・場所","R176":"制度・役職","R177":"都・場所","R178":"都・場所","R179":"都・場所","R180":"人物","R181":"制度・役職","R182":"文化・建築","R183":"都・場所","R184":"都・場所","R185":"都・場所","R186":"都・場所","R187":"都・場所","R188":"制度・役職","R189":"制度・役職","R190":"制度・役職","R191":"人物","R192":"法令","R193":"文化・建築","R194":"文化・建築","R195":"文化・建築","R196":"文化・建築","R197":"人物","R198":"人物","R199":"文化・建築","R200":"人物","R201":"人物","R202":"人物","R203":"事件・出来事","R204":"制度・役職","R205":"法令","R206":"人物","R207":"事件・出来事","R208":"人物","R209":"事件・出来事","R210":"文化・建築","R211":"事件・出来事","R212":"事件・出来事","R213":"文化・建築","R214":"文化・建築","R215":"人物","R216":"文化・建築","R217":"人物","R218":"文化・建築","R219":"人物","R220":"文化・建築","R221":"人物","R222":"人物","R223":"人物","R224":"人物","R225":"法令","R226":"事件・出来事","R227":"人物","R228":"事件・出来事","R229":"事件・出来事","R230":"人物","R231":"事件・出来事"});
  const SETS_KEY = 'karuta.sets.v1';
  function imagePath(value) {
    const s = String(value || '').replace(/\\/g, '/');
    return /^(?:\.\.\/|\.\/|\/)?images\/[A-Za-z0-9_.\/-]+$/.test(s) && !s.replace(/^\.\.\//, '').includes('..') ? s.replace(/^(?:\.\.\/|\.\/|\/)/, '') : '';
  }
  function enrich(items, map) {
    return items.filter(c => c.type === 'HISTORY').map(c => ({...c, ...(Object.hasOwn(map,c.id) ? {edition:'standard',gameCategory:typeof map[c.id]==='string'?map[c.id]:map[c.id].gameCategory,cardNo:Object.keys(map).indexOf(c.id)+1} : {edition:'advanced',gameCategory:null,cardNo:null}), img:imagePath(c.img)}));
  }
  function select(cards, filter = {}) {
    return cards.filter(c => c.edition === 'standard' && (!filter.categories?.length || filter.categories.includes(c.gameCategory)) && (!filter.eras?.length || filter.eras.includes(c.era)) && (!filter.ids || filter.ids.includes(c.id)) && !filter.excluded?.includes(c.id));
  }
  function shuffle(items, random = Math.random) {
    const a = [...items]; for(let i=a.length-1;i>0;i--) { const j=Math.floor(random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a;
  }
  function questions(cards, count) { const a=shuffle(select(cards)); return a.slice(0, count === 'all' ? a.length : Number(count)); }
  function choices(answer, cards, random) {
    const pool = [...new Map(select(cards).map(c=>[c.id,c])).values()];
    if(pool.length < 4 || !pool.some(c=>c.id===answer.id)) throw Error('画面の4択には4枚以上必要です');
    const others=pool.filter(c=>c.id!==answer.id), kind=KINDS[answer.id];
    const same=shuffle(others.filter(c=>kind && KINDS[c.id]===kind),random).slice(0,3);
    const extra=shuffle(others.filter(c=>!kind || KINDS[c.id]!==kind),random).slice(0,3-same.length);
    return shuffle([answer,...same,...extra],random);
  }
  function qrId(raw) { const s=String(raw||'').trim(); return /^kg:R\d{3}$/.test(s) ? s.slice(3) : null; }
  class Judge {
    constructor(ids) { this.ids=new Set(ids); this.seen=new Map(); this.awarded=new Set(); }
    scan(raw, answerId, now=Date.now()) {
      const key=String(raw).trim(); const last=this.seen.get(key);
      if(last !== undefined && now-last<3000) return 'ignored';
      this.seen.set(key,now);
      const id=qrId(key);
      if(!id || !this.ids.has(id)) return 'outside';
      return this.answer(id,answerId);
    }
    answer(id,answerId) {
      if(!this.ids.has(id)) return 'outside';
      if(this.awarded.has(answerId)) return 'ignored';
      if(id!==answerId) return 'wrong';
      this.awarded.add(id); return 'correct';
    }
  }
  // Only the new named-set key is writable. Invalid originals remain untouched.
  function storage(store) {
    function readSets() {
      const raw=store.getItem(SETS_KEY);
      if(raw===null)return [];
      let value;try{value=JSON.parse(raw);}catch{throw Error("保存内容が壊れています。原本を保護するため保存を止めました。");}
      if(!Array.isArray(value)||value.some(s=>!s||typeof s.name!=='string'||!s.name.trim()||!Array.isArray(s.ids)||s.ids.some(id=>typeof id!=='string'))||new Set(value.map(s=>s.name)).size!==value.length)throw Error("保存形式を確認できません。原本を保護しています。");
      return value;
    }
    return {
      read(name,fallback){if(name!=='sets')throw Error("保存先が違います");return readSets();},
      write(name,value){if(name!=='sets')throw Error("保存先が違います");readSets();store.setItem(SETS_KEY,JSON.stringify(value));},
      quick(){const raw=store.getItem('karuta.quick');if(raw===null)return [];const ids=JSON.parse(raw);if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'))throw Error("いまのセットを読み込めません");return ids;},
      save(name,ids,editing=null){
        name=String(name||'').trim();if(!name)throw Error("セット名を入れてください。");
        const rows=readSets();const target=rows.findIndex(s=>s.name===editing);
        if(editing!==null&&target<0)throw Error("編集元が見つかりません。読み込み直してください。");
        if(rows.some((s,i)=>s.name===name&&i!==target))throw Error("同じ名前があります。別名にするか、読み込んで編集してください。");
        const entry={name,ids:[...new Set(ids)]};
        if(target<0)rows.push(entry);else rows[target]=entry;
        store.setItem(SETS_KEY,JSON.stringify(rows));return rows;
      }
    };
  }
  // A round owns its queue and outcomes in memory only. Correct cards never return.
  class Round {
    constructor(cards, count, method='review') {
      this.initial=questions(cards,count);this.queue=this.initial.slice();this.method=method;
      this.correct=new Set();this.missed=new Set();this.asked=0;this.current=null;
    }
    next(){this.current=this.queue.shift()||null;if(this.current)this.asked++;return this.current;}
    answer(good){
      if(!this.current)return;
      const card=this.current;this.current=null;
      if(good)this.correct.add(card.id);
      else {this.missed.add(card.id);if(this.method==='review')this.queue.push(card);}
    }
  }
  const camera={
    single:false,
    facing(){if(this.memory)return this.memory;try{return root.localStorage.getItem('karuta.camera.facing')==='user'?'user':'environment';}catch{return 'environment';}},
    toggle(){const value=this.facing()==='user'?'environment':'user';this.memory=value;try{root.localStorage.setItem('karuta.camera.facing',value);}catch{}return value;},
    savedDevice(){try{return root.localStorage.getItem('karuta.camera.device')||'';}catch{return this.device||'';}},
    forgetDevice(){this.device='';try{root.localStorage.removeItem('karuta.camera.device');}catch{}},
    remember(settings){
      this.device=settings.deviceId||'';
      try{if(this.device)root.localStorage.setItem('karuta.camera.device',this.device);}catch{}
      if(settings.facingMode==='user'||settings.facingMode==='environment'){
        this.memory=settings.facingMode;try{root.localStorage.setItem('karuta.camera.facing',this.memory);}catch{}
      }
    },
    async refresh(){
      try{this.devices=(await root.navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');this.single=this.devices.length===1;}catch{}
      this.buttons?.forEach(b=>{b.setAttribute('aria-disabled',String(this.single));b.classList.toggle('camera-single',this.single);});
      return this.devices||[];
    },
    async acquire(request,valid,button){
      const previous=request?.previous||{}, devices=this.devices||[];
      const next=list=>{const usable=list.filter(d=>d.deviceId),i=usable.findIndex(d=>d.deviceId===previous.deviceId);return i>=0&&usable.length>1?usable[(i+1)%usable.length].deviceId:null;};
      const target=request&&!previous.facingMode?next(devices):null;
      const saved=request?'':this.savedDevice();
      // Permission may hide device IDs. Probe first, then decide from actual settings
      // and the post-permission enumeration, never from labels or user-agent strings.
      let stream=await root.navigator.mediaDevices.getUserMedia({audio:false,video:target?{deviceId:{exact:target}}:{facingMode:saved?'environment':this.facing()}});
      const stop=()=>stream.getTracks().forEach(t=>t.stop());
      if(!valid()){stop();return null;}
      try{
        const available=await this.refresh();
        if(!valid()){stop();return null;}
        let settings=stream.getVideoTracks()[0]?.getSettings()||{};
        const knownFacing=settings.facingMode==='user'||settings.facingMode==='environment';
        const savedAvailable=saved&&available.some(d=>d.deviceId===saved);
        if(saved&&!savedAvailable){this.forgetDevice();this.memory='environment';try{root.localStorage.setItem('karuta.camera.facing','environment');}catch{}}
        const defaultDevice=!knownFacing&&available.length>1?available[0].deviceId:null;
        const preferred=!request?(savedAvailable?saved:defaultDevice):null;
        const fallback=request&&previous.deviceId&&settings.deviceId===previous.deviceId?next(available):(preferred&&preferred!==settings.deviceId?preferred:null);
        if(fallback){
          stop();
          stream=await root.navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:fallback}}});
          if(!valid()){stop();return null;}
          await this.refresh();
          if(!valid()){stop();return null;}
          settings=stream.getVideoTracks()[0]?.getSettings()||{};
        }
        const index=(this.devices||[]).findIndex(d=>d.deviceId&&d.deviceId===settings.deviceId);
        const label=button?.querySelector('.camera-number');
        if(label)label.textContent=index>=0?'カメラ '+(index+1)+'/'+this.devices.length:'';
        if(request||savedAvailable)this.remember(settings);
        return stream;
      }catch(error){stop();throw error;}
    },
    bind(button,restart,getStream){
      (this.buttons||(this.buttons=[])).push(button);
      const label=root.document.createElement('small');label.className='camera-number';label.setAttribute('aria-live','polite');button.append(label);
      button.onclick=()=>{if(this.single)return;const previous=getStream()?.getVideoTracks()[0]?.getSettings()||{};this.toggle();restart({previous});};this.refresh();
    }
  };
  const api={KINDS,SETS_KEY,imagePath,enrich,select,shuffle,questions,choices,qrId,Judge,Round,storage,hintRows:select,camera};
  if(typeof module==='object') module.exports=api; else root.KarutaCore=api;
})(typeof window==='object'?window:globalThis);
