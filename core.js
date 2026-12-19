(function(root) {
  'use strict';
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
    return shuffle([answer,...shuffle(pool.filter(c=>c.id!==answer.id),random).slice(0,3)],random);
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
  const api={SETS_KEY,imagePath,enrich,select,shuffle,questions,choices,qrId,Judge,Round,storage,hintRows:select};
  if(typeof module==='object') module.exports=api; else root.KarutaCore=api;
})(typeof window==='object'?window:globalThis);
