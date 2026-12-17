'use strict';
// node test/test.js  アプリ版の「端末の中の保存」と教材データの確認
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createBackend } = require(path.join(__dirname, '..', 'backend.js'));
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8'), ctx);
const DATA = JSON.parse(JSON.stringify(ctx.window.KARUTA_DATA));
const APPROX_YEARS = {
  "R097": "1240年ごろ",
  "R098": "1240年ごろ",
  "R102": "1333年ごろ",
  "R104": "1338年ごろ",
  "R105": "1336〜1392年",
  "R106": "1392年ごろ",
  "R107": "1362年ごろ",
  "R108": "1400年ごろ",
  "R109": "1467年ごろ",
  "R112": "1350年ごろ",
  "R114": "1400年ごろ",
  "R115": "1400年ごろ",
  "R116": "1428年ごろ",
  "R120": "1467年ごろ",
  "R121": "1500年ごろ",
  "R122": "1500年ごろ",
  "R125": "1486年ごろ",
  "R126": "1400年ごろ",
  "R127": "1400年ごろ",
  "R128": "1468年ごろ",
  "R131": "1560年ごろ",
  "R134": "1577年ごろ",
  "R138": "1582年ごろ",
  "R142": "1543年ごろ",
  "R144": "1592年ごろ",
  "R145": "1590年ごろ",
  "R147": "1590年ごろ",
  "R148": "1590年ごろ",
  "R149": "1580年ごろ",
  "R151": "1549年ごろ"
};
// v45で追加した年とsortKeyだけを戻し、従来のデータ不変チェックを維持する。
const beforeApproxYear = i => Object.hasOwn(APPROX_YEARS,i.id) ? {...i,year:"",sortKey:""} : i;
const ART_IMAGE_IDS = ["R002","R003","R007","R008","R009","R010","R011","R012","R013","R014","R015","R016","R017","R020","R021","R022","R025","R026","R041","R042","R049","R050","R052","R054","R056","R058","R063","R064","R067","R068","R070","R074","R075","R076","R077","R079","R080","R082","R086","R090","R097","R099","R100","R101","R103","R105","R107","R108","R110","R112","R113","R114","R115","R116","R117","R118","R119","R120","R121","R122","R125","R126","R127","R134","R138","R139","R140","R144","R145","R146","R147","R151"];
const NEW_IMAGE_IDS = ["R102","R104","R106","R109","R111","R123","R124","R128","R129","R130","R131","R132","R133","R135","R136","R137","R141","R142","R143","R148","R149","R150"];

function mem(){ const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; }
let n = 0;
function test(name, fn){ try { fn(); n++; console.log('  ok  ' + name); } catch(e){ process.exitCode = 1; console.log('  NG  ' + name + '\n      ' + e.message); } }
console.log('\n学習カルタ アプリ版 テスト');

test('教材: 英語10枚・歴史137枚。歴史は読み札つき', () => {
  assert.strictEqual(DATA.items.filter(i => /^W/.test(i.id)).length, 10);
  const h = DATA.items.filter(i => /^R/.test(i.id));
  assert.strictEqual(h.length, 137);
  assert.ok(h.every(i => i.question && i.question.length > 5), '読み札が空の歴史カードがある');
  assert.strictEqual(new Set(DATA.items.map(i => i.id)).size, DATA.items.length, 'IDの重複');
});
test('メニュー: 中のカードIDがすべて教材にある', () => {
  const ids = new Set(DATA.items.map(i => i.id));
  DATA.menus.forEach(m => m.cardIds.forEach(id => assert.ok(ids.has(id), m.menuId + ' に不明な ' + id)));
});
test('Quick: 追加・重複なし・クリア・再起動後も残る', () => {
  const st = mem(); let b = createBackend(st, DATA);
  assert.deepStrictEqual(b.call('getQuick', []), []);
  b.call('addQuick', ['R007']); b.call('addQuick', ['R007']); b.call('addQuick', ['R002']);
  assert.deepStrictEqual(b.call('getQuick', []), ['R007', 'R002']);
  b = createBackend(st, DATA);                       // 開き直し
  assert.deepStrictEqual(b.call('getQuick', []), ['R007', 'R002']);
  assert.strictEqual(b.call('clearQuick', []), true);
  assert.deepStrictEqual(b.call('getQuick', []), []);
  assert.deepStrictEqual(b.call('addQuick', ['  ']), []);
});
test('メニュー適用: Quick が上書きされ、結果を返す。無いメニューは失敗', () => {
  const b = createBackend(mem(), DATA); const m = DATA.menus[0];
  b.call('addQuick', ['W999']);
  const r = b.call('applyMenuToQuick', [m.menuId]);
  assert.strictEqual(r.count, m.cardIds.length);
  assert.deepStrictEqual(b.call('getQuick', []), m.cardIds);
  assert.throws(() => b.call('applyMenuToQuick', ['NOPE']), /メニューが見つかりません/);
});
test('手札: プレイヤーごとに保存。重複なし。空の入力は false', () => {
  const st = mem(); let b = createBackend(st, DATA);
  assert.strictEqual(b.call('addHand', ['SID001', 'W001']), true);
  b.call('addHand', ['SID001', 'W001']); b.call('addHand', ['SID001', 'W002']); b.call('addHand', ['SID002', 'R001']);
  assert.strictEqual(b.call('addHand', ['', 'W001']), false);
  b = createBackend(st, DATA);
  assert.deepStrictEqual(b.call('getHandsAll', []), { SID001: ['W001', 'W002'], SID002: ['R001'] });
});
test('呼び出しの結果は写し（中身を書き換えても保存や教材に影響しない）', () => {
  const b = createBackend(mem(), DATA);
  b.call('fetchItems', [])[0].title = '書き換え';
  assert.notStrictEqual(b.call('fetchItems', [])[0].title, '書き換え');
});
test('ログ: 操作が残る。未対応の関数名は失敗', () => {
  const st = mem(); const b = createBackend(st, DATA, () => 'T');
  b.call('addQuick', ['W001']); b.call('addHand', ['S1', 'W001']);
  const logs = JSON.parse(st._m['karuta.logs']);
  assert.deepStrictEqual(logs.map(l => l[1]), ['quick_set', 'hand_add']);
  assert.throws(() => b.call('dropEverything', []), /未対応/);
});
test('画面が呼ぶサーバー関数が、すべて用意されている（Code.gs の公開関数と照合）', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const gs = fs.readFileSync('C:/Users/thepo/学習支援アプリ/StudyKaruta-dev/Code.gs', 'utf8');
  const pub = [...gs.matchAll(/^function ([a-zA-Z]\w*)\(/gm)].map(m => m[1]).filter(n => !/_$/.test(n) && !['doGet', 'setup', 'formatYearForCard'].includes(n));
  const used = pub.filter(n => new RegExp("(?:\\.|gs\\(\\s*')" + n + "\\b").test(html));
  const names = new Set(createBackend(mem(), DATA).names);
  assert.ok(used.length >= 9, '拾えた関数が少ない: ' + used);
  used.forEach(c => assert.ok(names.has(c), '未実装: ' + c));
});
test('保存できないとき: 読めない・書けない は失敗として返す（空データ扱いにしない）', () => {
  const bad = { getItem(){ throw new Error('denied'); }, setItem(){ throw new Error('quota'); } };
  const b = createBackend(bad, DATA);
  assert.throws(() => b.call('getQuick', []), /保存領域を読めません/);
  assert.throws(() => b.call('getHandsAll', []), /保存領域を読めません/);
  const w = mem(); const orig = w.setItem; w.setItem = () => { throw new Error('quota'); };
  assert.throws(() => createBackend(w, DATA).call('setQuick', [['W001']]), /保存できませんでした/);
});
test('ログだけ書けなくても、本体の保存は成功する', () => {
  const st = mem(); const si = st.setItem; st.setItem = (k, v) => { if (k === 'karuta.logs') throw new Error('quota'); si(k, v); };
  const b = createBackend(st, DATA);
  assert.deepStrictEqual(b.call('addQuick', ['W001']), ['W001']);
  assert.deepStrictEqual(b.call('getQuick', []), ['W001']);
});
test('手札: constructor や __proto__ のような名前のプレイヤーでも保存できる', () => {
  const st = mem(); let b = createBackend(st, DATA);
  ['constructor', 'toString', '__proto__', 'hasOwnProperty'].forEach(s => assert.strictEqual(b.call('addHand', [s, 'W001']), true, s));
  b = createBackend(st, DATA);
  const all = b.call('getHandsAll', []);
  ['constructor', 'toString', 'hasOwnProperty'].forEach(s => assert.deepStrictEqual(all[s], ['W001'], s));
  assert.deepStrictEqual(Object.getOwnPropertyDescriptor(all, '__proto__').value, ['W001']);
});

test('オフライン: sw.js が保存するファイルがすべて存在し、画面が sw.js を登録する', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const files = JSON.parse(sw.match(/const FILES = (\[.*?\]);/)[1].replace(/'/g, '"'));
  files.filter(f => f !== './').forEach(f => assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f));
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes("register('sw.js')"));
  assert.ok(html.includes(sw.match(/const ZXING = '([^']+)'/)[1]), 'ZXing の場所が画面と違う');
  assert.ok(/serve|OK/.test(fs.readFileSync(path.join(__dirname, '..', 'serve.js'), 'utf8')));
});

test('版の番号: 画面と sw.js の版を変えたときに気づける（sw.js は HTTPキャッシュを使わない）', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.ok(/CACHE = 'karuta-app-v\d+'/.test(sw));
  assert.ok(sw.includes("cache: 'no-cache'"));
  assert.ok(/id="appVersion"[^>]*>版 v\d+/.test(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')));
  const n = x => Number(x.match(/v(\d+)/)[1]);
  assert.strictEqual(n(sw.match(/CACHE = '([^']+)'/)[1]), n(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/id="appVersion"[^>]*>(版 v\d+)/)[1]));
});
test('まとめ登録: addQuickMany は、保存されている最新の内容に足す（別タブの登録を消さない）', () => {
  const st = mem(); const a = createBackend(st, DATA), b = createBackend(st, DATA);
  a.call('addQuick', ['W001']); b.call('addQuick', ['W002']);          // 2つのタブ
  assert.deepStrictEqual(a.call('addQuickMany', [['W003', 'W001', ' ', 'W004']]), ['W001', 'W002', 'W003', 'W004']);
  assert.deepStrictEqual(a.call('addQuickMany', [[]]), ['W001', 'W002', 'W003', 'W004']);
});
test('画像: データに書いた画像のファイルがあり、オフライン保存の一覧にも入っている。出典がある', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const cr = fs.readFileSync(path.join(__dirname, '..', 'images', 'CREDITS.txt'), 'utf8');
  const withImg = DATA.items.filter(i => /^images\//.test(String(i.img || '')));
  assert.strictEqual(withImg.length, 137);
  withImg.forEach(i => {
    const f = path.join(__dirname, '..', i.img);
    assert.ok(fs.existsSync(f) && fs.statSync(f).size > 5000, i.img);
    assert.ok(sw.includes("'" + i.img + "'"), 'sw.js に無い: ' + i.img);
    assert.ok(cr.includes(path.basename(i.img)), '出典に無い: ' + i.img);
  });
});
test('覚える練習: 出題範囲・並び替え・「まだ」の記録', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r/g, '');
  const core = html.slice(html.indexOf('/* CORE-START'), html.indexOf('/* CORE-END */'));
  const c = { ITEMS: DATA.items }; vm.createContext(c); vm.runInContext(core, c);
  const rows = vm.runInContext("studyRows('history', ITEMS)", c);
  assert.strictEqual(rows.length, DATA.items.filter(i => /^R/.test(i.id)).length);
  assert.ok(rows.every(r => r.ask && r.term));
  c.rows = rows;
  const scopes = vm.runInContext("studyScopes(rows, ['R001', 'W001'])", c);
  assert.deepStrictEqual(Array.from(scopes[0].ids), ['R001']);
  assert.strictEqual(scopes[1].ids.length, rows.length);
  assert.ok(scopes.some(s => s.value.startsWith('era:')));
  const next = (q, ok) => Array.from(c.studyNext(q, ok));
  assert.deepStrictEqual(next(['a', 'b', 'c', 'd', 'e'], true), ['b', 'c', 'd', 'e']);
  assert.deepStrictEqual(next(['a', 'b', 'c', 'd', 'e'], false), ['b', 'c', 'd', 'a', 'e']);
  assert.deepStrictEqual(next(['a'], false), ['a']);
  assert.deepStrictEqual(Array.from(c.studyUnknown(['a', 'b', 'c'], { a: 'ok', b: 'ng' })), ['b', 'c']);
});
test('ふりがな: 歴史カードの文字はすべて読みがある（ひらがな表示に漢字が残らない）', () => {
  const c = { window: {} }; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'yomi.js'), 'utf8'), c);
  const K = c.window.KARUTA_RUBY;
  DATA.items.filter(i => /^R/.test(i.id)).forEach(i => [i.title, i.answer, i.question, i.era, i.group].forEach(s => {
    const k = K.kana(s);
    assert.ok(!/[一-龯々]/.test(k), i.id + ' ' + k);
    assert.strictEqual(Array.from(K.split(s), p => p[0]).join(''), String(s || ''), i.id + ' もとの文が変わる');
  }));
});

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r/g, '');
function section(start, end){ return HTML.slice(HTML.indexOf(start), HTML.indexOf(end, HTML.indexOf(start))); }
test('ゲーム: 準備ボックスはタブ末尾にあり、フォーカス時に隠れる', () => {
  const game = section('<div id="tab-game"', '<!-- ③管理 -->');
  // タグの親子関係を読み、末尾のラッパーより後に要素がないことも確認する。
  const root = { children: [] }, stack = [root], ids = {};
  const voidTags = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
  for(const m of game.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi)){
    if(m[1]){ assert.strictEqual(stack.pop().tag, m[2]); continue; }
    const parent = stack[stack.length-1];
    const node = { tag: m[2], attrs: m[3], parent, children: [] };
    parent.children.push(node);
    const id = m[3].match(/\bid="([^"]+)"/);
    if(id){ assert.ok(!ids[id[1]], 'ID重複'); ids[id[1]] = node; }
    if(!voidTags.test(m[2])) stack.push(node);
  }
  assert.strictEqual(stack.length, 1);
  const prep = ids.prepBox, tab = ids['tab-game'];
  assert.ok(prep && tab);
  assert.strictEqual(prep.parent, tab.children.at(-1));
  assert.deepStrictEqual(prep.parent.children, [prep]);
  assert.match(prep.parent.attrs, /class="hide-when-focus"/);
  assert.strictEqual(ids.prepSummary.parent, prep);
  assert.strictEqual(ids.prepList.parent, prep);
});

function uiContext(extra={}){
  const nodes = {};
  const c = { $: id => nodes[id] || (nodes[id]={style:{}, classList:{add(){},remove(){}}, checked:false, value:'5', textContent:''}),
    escapeHtml: String, playBeep(){}, ...extra };
  vm.createContext(c); return c;
}
function run(c, code){ return vm.runInContext(code, c); }

test('選択保存: 別タブで変更した他教科の選択を残し、対象教科だけ置きかえる', () => {
  const st=mem(), a=createBackend(st, DATA), b=createBackend(st, DATA);
  a.call('setQuick', [['W001','R001']]);
  const history=DATA.items.filter(i=>i.id.startsWith('R')).map(i=>i.id);
  b.call('setQuick', [['W002','R001']]);
  assert.deepStrictEqual(a.call('replaceQuickSubject', [history, ['R002','R002','W003']]), ['W002','R002']);
  assert.deepStrictEqual(a.call('replaceQuickSubject', [history, []]), ['W002']);
});

test('読み上げ: 数字を含む辞書を歴史のふりがな変換より先に適用する', () => {
  const c={window:{},currentSubject:'history'};vm.createContext(c);
  run(c, fs.readFileSync(path.join(__dirname,'..','yomi.js'),'utf8'));
  c.KARUTA_RUBY=c.window.KARUTA_RUBY;
  run(c, section('const YOMI_FIX', '/* 日本語の文を、'));
  for(const [word, expected] of [['701年','ななひゃくいちねん'],['710年','ななひゃくじゅうねん'],['794年','ななひゃくきゅうじゅうよねん'],['4500首','よんせんごひゃくしゅ'],['10円硬貨','じゅうえんこうか'],['10世紀','じっせいき'],['11世紀','じゅういっせいき']]){
    assert.strictEqual(c.spokenJa(word),expected);
  }
});

test('並び替え: 同年・昇順・降順・未完成と、一問一回の加点', () => {
  let points=0;
  const c=uiContext({addCommonPoint:n=>points+=n});
  run(c,section('let sortState =', '/* ====== ②同じ区分'));
  run(c,'renderSortUI=()=>{}');
  c.pool=[{id:'a',year:'紀元前300'},{id:'b',year:'701年'},{id:'c',year:'701'}];
  const setup=asc=>run(c,'sortState={pool,pick:[],correctOrder:pool,asc:'+asc+',scored:false}');
  const check=()=>c.$('#sortCheck').onclick();
  setup(true); check(); assert.strictEqual(points,0);
  run(c,'sortState.pick=[pool[0]]'); check(); assert.strictEqual(points,0);
  run(c,'sortState.pick=[pool[0],pool[2],pool[1]]'); check(); check(); assert.strictEqual(points,1);
  c.$('#sortReset').onclick();run(c,'sortState.pick=pool.slice()');check();assert.strictEqual(points,1);
  setup(false);run(c,'sortState.pick=pool.slice()');check();assert.strictEqual(points,1);
  run(c,'sortState.pick=[pool[2],pool[1],pool[0]]');check();assert.strictEqual(points,2);
});

test('同じ区分: 選び直しや繰り返しの判定では加点せず、新しい問題では加点する', () => {
  let points=0;const c=uiContext({addCommonPoint:n=>points+=n});
  run(c,section('let matchState=null', '/* ====== 共通：ポイント'));
  run(c,'renderMatchUI=()=>{}');
  const setup=()=>run(c,"matchState={correctSet:new Set(['a']),selected:new Set(['a']),options:[],targetValue:'奈良',scored:false}");
  setup();c.$('#matchCheck').onclick();c.$('#matchCheck').onclick();assert.strictEqual(points,1);
  c.$('#matchClear').onclick();run(c,"matchState.selected.add('a')");c.$('#matchCheck').onclick();assert.strictEqual(points,1);
  setup();c.$('#matchCheck').onclick();assert.strictEqual(points,2);
});

function gameContext(items, scope){
  const c=uiContext({ITEMS:items, BY:{history:items.filter(i=>i.subject==='history')}, currentSubject:'history',
    baseIdsByScope:()=>scope, filterByLevels:ids=>ids, fisherYatesShuffle:a=>a,
    hideAllGamePanels(){}, addCommonPoint(){}, document:{createElement:()=>({})}});
  for(const id of ['#sortPool','#sortPick','#matchGrid']){
    const el=c.$(id);el.children=[];el.appendChild=x=>el.children.push(x);
    Object.defineProperty(el,'innerHTML',{set(){el.children=[];}});
  }
  run(c,section('let sortState =', '/* ====== 共通：ポイント'));
  return c;
}
test('並び替え: 候補・選択済みに年号を出さず、判定後だけ正しい年号を表示', () => {
  const items=[1,2,3].map(n=>({id:String(n),title:'札'+n,year:String(600+n)}));
  const c=gameContext(items,items.map(i=>i.id));c.$('#sortN').value='3';c.$('#sortAsc').checked=true;
  c.startSortGame();c.$('#sortPool').children[0].onclick();
  for(const id of ['#sortPool','#sortPick']) c.$(id).children.forEach(b=>assert.ok(!/60[123]/.test(b.innerHTML)));
  run(c,'sortState.pick=sortState.correctOrder.slice()');c.$('#sortCheck').onclick();
  assert.ok(c.$('#sortResult').innerHTML.includes('601'));
});
test('区分: 範囲外の同教科から不正解を補充し、正解は範囲内・表示は日本語', () => {
  for(const [key,label,value] of [['era','時代','平安時代'],['group','まとまり','仏教'],['region','地域','京都']]){
    const items=Array.from({length:9},(_,n)=>({id:String(n),title:'札'+n,subject:'history',[key]:n<5?value:'別の値'}));
    items.push({id:'blank',subject:'history',[key]:' '},{id:'en',subject:'english',[key]:'別の値'});
    for(const scope of [['0','1','2','3','4'],['0','1','5']]){
      const c=gameContext(items,scope);c.$('#matchKey').value=key;c.$('#matchN').value='6';c.startMatchGame();
      const state=run(c,'matchState');assert.strictEqual(state.options.length,6);
      assert.ok([...state.correctSet].every(id=>scope.includes(id)));
      assert.strictEqual(new Set(state.options.map(i=>i.id)).size,6);
      assert.ok(state.options.some(i=>!state.correctSet.has(i.id)));
      assert.ok(state.options.every(i=>i.subject==='history'&&String(i[key]).trim()));
      assert.strictEqual(c.$('#prompt').textContent,key==='era'?`${value}のカードをぜんぶ選ぼう`:`${label}が「${value}」のカードをぜんぶ選ぼう`);
      assert.ok(c.$('#matchPrompt').innerHTML.includes(label));
      c.$('#matchGrid').children[0].onclick();
      c.$('#matchGrid').children.forEach(b=>assert.ok(!b.innerHTML.includes(value)&&!b.innerHTML.includes('別の値')));
    }
  }
});
test('区分: 不正解が1枚でも出題でき、全くなければ古い問題を消して開始しない', () => {
  const items=[{id:'a',subject:'history',era:'平安時代'},{id:'b',subject:'history',era:'平安時代'},
    {id:'c',subject:'history',era:'奈良時代'},{id:'en',subject:'english',era:'飛鳥時代'}];
  const c=gameContext(items,['a','b']);c.$('#matchKey').value='era';c.startMatchGame();
  assert.strictEqual(run(c,'matchState.options.length'),3);
  items[2].era=' ';c.startMatchGame();
  assert.strictEqual(run(c,'matchState'),null);assert.strictEqual(c.$('#matchGrid').children.length,0);
  assert.ok(c.$('#matchResult').textContent.includes('ちがう時代'));
  assert.strictEqual(c.$('#matchNextRound').style.display,'none');
});
test('ふりがな: ゲームの案内を読めて、既存の歴史カードの読みと区切りは変わらない', () => {
  const c={window:{}};vm.createContext(c);run(c,fs.readFileSync(path.join(__dirname,'..','yomi.js'),'utf8'));
  const K=c.window.KARUTA_RUBY;
  for(const [s,k] of [['年号を古い順に並べよう','ねんごうをふるいじゅんにならべよう'],
    ['年号を新しい順に並べよう','ねんごうをあたらしいじゅんにならべよう'],
    ['カードをタップして並べてください','カードをタップしてならべてください'],
    ['同じ区分のカードを選ぼう','おなじくぶんのカードをえらぼう'],
    ['平安時代のカードをぜんぶ選ぼう','へいあんじだいのカードをぜんぶえらぼう'],
    ['まとまりが「仏教」のカードをぜんぶ選ぼう','まとまりが「ぶっきょう」のカードをぜんぶえらぼう'],
    ['地域が「京都」のカードをぜんぶ選ぼう','ちいきが「きょうと」のカードをぜんぶえらぼう'],
    ['お題：時代・まとまり・地域','おだい：じだい・まとまり・ちいき']])assert.strictEqual(K.kana(s),k);
  assert.ok(K.split('年号').some(p=>p[0]==='年号'&&p[1]==='ねんごう'));
  const rows=DATA.items.filter(i=>/^R/.test(i.id)).map(i=>[i.title,i.answer,i.question,i.era,i.group,i.region].map(s=>K.split(s)));
  assert.strictEqual(require('crypto').createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    "2c997414a323d432a921088c44027fdf9200d6d1bdcf138727c42165d3b44e24");
});

function timers(){
  let serial=0;const tasks=new Map();
  return {tasks,setTimeout:fn=>{tasks.set(++serial,fn);return serial;},clearTimeout:id=>tasks.delete(id),
    setInterval:fn=>{tasks.set(++serial,fn);return serial;},clearInterval:id=>tasks.delete(id)};
}
test('読み直し: 古い予備タイマーとカウントを解除し、読み終わってから再開する', () => {
  const clock=timers();let end, revealed=0, passed=0;
  const c=uiContext({...clock,SOUND_OFF:false,readStudy:fn=>{end=fn;},studyRate:()=>1,
    revealStudy:()=>revealed++,passStudy:()=>passed++});
  run(c,section('let studyQueue=[]', 'function resumeStudy()'));
  run(c,"studyQueue=['a'];studyMap.set('a',{ask:'問題'});");
  c.$('#studyAuto').checked=true;c.$('#studyRead').checked=true;c.$('#studyAnswer').style.display='none';
  c.$('#studyStage').style.display='block';
  run(c, section("$('#studyAgain').onclick=", 'function revealStudy()'));
  c.askStudy();const oldEnd=end;const oldFallback=[...clock.tasks.values()][0];
  c.$('#studyAgain').onclick();assert.strictEqual(clock.tasks.size,1);
  oldEnd();oldFallback();assert.strictEqual(c.$('#studyCount').style.display,'none');
  end();assert.strictEqual(clock.tasks.size,1);assert.ok(c.$('#studyCount').textContent.startsWith('答えまで'));
  c.$('#studyAgain').onclick();assert.strictEqual(c.$('#studyCount').style.display,'none');
  c.$('#studyAnswer').style.display='block';c.$('#studyAgain').onclick();end();
  assert.ok(c.$('#studyCount').textContent.startsWith('次の問題まで'));
  for(let i=0;i<5;i++) [...clock.tasks.values()][0]();
  assert.strictEqual(passed,1);assert.strictEqual(revealed,0);
});

test('カルタ: 文の区切り中に設定を閉じる・再開しても待ち、消音時は読み上げ状態を解除する', () => {
  const clock=timers();let utterance,scheduled=0;
  const c=uiContext({...clock,SOUND_OFF:false,speakGen:0,reading:false,playing:'karuta',currentQ:{},autoHold:true,
    SpeechSynthesisUtterance:function(t){this.text=t;},
    speechSynthesis:{speaking:false,cancel(){},speak:u=>{utterance=u;}},
    pickVoice:()=>null,spokenJa:t=>t,pauseOn:()=>true,splitJa:()=>['最初の文。','次の文。'],
    scheduleAuto:()=>scheduled++,stopAuto(){},showAutoFab(){},settingsOpen:()=>true});
  run(c,section('function speak(t,','/* 声の選択 */'));
  run(c,section('function closePlaySettings()', "$('#autoOn').onchange="));
  c.$('#startGame').closest=()=>({before(){}});
  c.speak('文','ja-JP',1,c.scheduleAuto);utterance.onend();
  assert.strictEqual(c.reading,true);c.closePlaySettings();c.$('#autoFab').onclick();assert.strictEqual(scheduled,0);
  [...clock.tasks.values()][0]();utterance.onend();assert.strictEqual(c.reading,false);assert.strictEqual(scheduled,1);
  c.speak('文','ja-JP',1,c.scheduleAuto);const stale=utterance;c.stopSpeak();stale.onend();assert.strictEqual(c.reading,false);
  c.SOUND_OFF=true;c.speak('文','ja-JP',1,c.scheduleAuto);assert.strictEqual(c.reading,false);
  [...clock.tasks.values()].at(-1)();assert.strictEqual(scheduled,2);
});

test('教材: R027・R049の問題文が指定どおり', () => {
  assert.strictEqual(DATA.items.find(i=>i.id==='R027').question,'平安時代に、比叡山に延暦寺を建て、唐で学んで天台宗を広めた僧。');
  assert.strictEqual(DATA.items.find(i=>i.id==='R049').question,'平安時代に、唐がおとろえたことなどから、唐への使いを送るのをやめたできごと。');
});


test('教材 v34: 修正した問題文のふりがなと読み上げが一致する', () => {
  const c={window:{},currentSubject:'history'};vm.createContext(c);
  run(c,fs.readFileSync(path.join(__dirname,'..','yomi.js'),'utf8'));c.KARUTA_RUBY=c.window.KARUTA_RUBY;
  run(c,section('const YOMI_FIX','/* 日本語の文を、'));
  const expected=[
    ['R012','あすかじだいに、こせきにもとづいて、ろくさいいじょうのだんじょにあたえられたた。'],
    ['R014','ななひゃくいちねんにかんせいした、とうにならったけいばつとせいじのきまり。'],
    ['R015','ななひゃくじゅうねんにならにつくられた、とうのちょうあんにならったみやこ。'],
    ['R021','ならじだいに、てんのうからのうみんやさきもりまで、やくよんせんごひゃくしゅのうたをあつめたかしゅう。'],
    ['R025','ななひゃくきゅうじゅうよねんにかんむてんのうがきょうとにうつしたみやこ。'],
    ['R056','へいあんじだいのなかごろ（じゅういっせいきのはじめ）に、むらさきしきぶがかなでかいたながいものがたり。'],
    ['R061','へいあんじだいに、ふじわらのよりみちがうじにたてたあみだどうで、いまのじゅうえんこうかにえがかれているたてもの。'],
    ['R063','じっせいきのなかごろ、かんとうで「しんのう」となのったぶしがおこしたはんらん。'],
    ['R065','せんはちじゅうろくねん、このほりかわてんのうにくらいをゆずり、はじめていんせいをはじめたじょうこう。'],
    ['R078','かまくらじだいに、みなもとのよりとものしご、ばくふをたおそうとへいをあげ、やぶれておきにながされたじょうこう。'],
    ['R079','かまくらじだいに、ごとばじょうこうがばくふをたおそうとしておこし、ちょうていがわがやぶれたあらそい。'],
    ['R080','じょうきゅうのらんご、ちょうていをみはるために、きょうとにおかれたばくふのやくしょ。'],
    ['R081','かまくらじだいに、ぶしのさいばんのきじゅんとなるほうりつをさだめた、さんだいしっけん。'],
    ['R084','かまくらじだいに、げんのぐんがせめてきたときの、はちだいしっけん。'],
    ['R086','げんこうのあと、せいかつにくるしむごけにんをすくうため、しゃっきんをちょうけしにさせためいれい。']
  ];
  for(const [id,kana] of expected){
    const q=DATA.items.find(i=>i.id===id).question;
    assert.strictEqual(c.KARUTA_RUBY.kana(q),kana,id+' ふりがな');
    assert.strictEqual(c.spokenJa(q),kana,id+' 読み上げ');
  }
  assert.ok(DATA.items.filter(i=>/^R/.test(i.id)).every(i=>!/[0-9０-９]/.test(i.question)));
});

test('削除カード: 保存済みのQuick・手札に残っていても出題範囲から除外する', () => {
  const st=mem();st.setItem('karuta.quick',JSON.stringify(['R087','R001','R094','R096']));
  st.setItem('karuta.hands',JSON.stringify({S1:['R094','R001','R087','R096']}));
  const b=createBackend(st,DATA),items=b.call('fetchItems',[]),history=items.filter(i=>/^R/.test(i.id));
  let scope='quick';
  const c=uiContext({ITEMS:items,BY:{history},currentSubject:'history',
    QUICK_SET:new Set(b.call('getQuick',[])),HANDS:b.call('getHandsAll',[]),
    document:{querySelector:()=>({value:scope})},uniq:a=>[...new Set(a)]});
  run(c,section('function subjectIdSet()', 'function otherQuickCount()'));
  run(c,section('function getUnionIds()', 'function filterByLevels('));
  assert.deepStrictEqual(Array.from(c.quickInSubject()),['R001']);
  for(scope of ['quick','hands'])assert.deepStrictEqual(Array.from(c.baseIdsByScope()),['R001']);
  run(c,section('/* CORE-START','/* CORE-END */'));
  c.saved=b.call('getQuick',[]);
  assert.deepStrictEqual(Array.from(run(c,"studyScopes(studyRows('history',ITEMS),saved)[0].ids")),['R001']);
  c.QUICK_SET=new Set(['R087','R094','R096']);c.HANDS={S1:['R094','R087','R096']};
  for(scope of ['quick','hands'])assert.deepStrictEqual(Array.from(c.baseIdsByScope()),[]);
  for(const id of ['R087','R094','R096']){
    assert.ok(!items.some(i=>i.id===id));
    assert.ok(DATA.menus.every(m=>!m.cardIds.includes(id)));
  }
  for(const id of ['R094','R096']){
    assert.ok(!fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8').includes('images/'+id+'.jpg'));
    assert.ok(!fs.readFileSync(path.join(__dirname,'..','images','CREDITS.txt'),'utf8').includes(id));
    assert.ok(fs.existsSync(path.join(__dirname,'..','images',id+'.jpg')));
  }
});


test('室町: 指定順・年号・分類・問い・全読み・読み上げを確認', () => {
  const expected=[
  [
    "後醍醐天皇",
    "ごだいごてんのう",
    "",
    "鎌倉幕府がほろんだあと、建武の新政を始めた天皇。",
    "かまくらばくふがほろんだあと、けんむのしんせいをはじめたてんのう。",
    "南北朝"
  ],
  [
    "建武の新政",
    "けんむのしんせい",
    "1334",
    "鎌倉幕府がほろんだあと、後醍醐天皇が始めた、天皇中心の新しい政治。",
    "かまくらばくふがほろんだあと、ごだいごてんのうがはじめた、てんのうちゅうしんのあたらしいせいじ。",
    "南北朝"
  ],
  [
    "足利尊氏",
    "あしかがたかうじ",
    "",
    "京都に室町幕府を開いた、初代将軍。",
    "きょうとにむろまちばくふをひらいた、しょだいしょうぐん。",
    "南北朝"
  ],
  [
    "南北朝時代",
    "なんぼくちょうじだい",
    "",
    "室町時代の初めに、吉野と京都に二つの朝廷が並び立ち、争った時代。",
    "むろまちじだいのはじめに、よしのときょうとにふたつのちょうていがならびたち、あらそったじだい。",
    "南北朝"
  ],
  [
    "足利義満",
    "あしかがよしみつ",
    "",
    "南北朝を統一し、明との貿易を始めた室町幕府の三代将軍。",
    "なんぼくちょうをとういつし、みんとのぼうえきをはじめたむろまちばくふのさんだいしょうぐん。",
    "室町幕府"
  ],
  [
    "管領",
    "かんれい",
    "",
    "室町幕府で、将軍を補佐して政治を行った役職。",
    "むろまちばくふで、しょうぐんをほさしてせいじをおこなったやくしょく。",
    "室町幕府"
  ],
  [
    "守護大名",
    "しゅごだいみょう",
    "",
    "南北朝の争いの中で、国ごとの軍事や警察の役職から成長し、領国を支配した武士。",
    "なんぼくちょうのあらそいのなかで、くにごとのぐんじやけいさつのやくしょくからせいちょうし、りょうごくをしはいしたぶし。",
    "室町幕府"
  ],
  [
    "足利義政",
    "あしかがよしまさ",
    "",
    "京都の東山に銀閣を建てた、室町幕府の八代将軍。",
    "きょうとのひがしやまにぎんかくをたてた、むろまちばくふのはちだいしょうぐん。",
    "室町幕府"
  ],
  [
    "応仁の乱",
    "おうにんのらん",
    "1467",
    "室町時代に、将軍のあとつぎ争いなどから、京都を中心に十一年続いた戦乱。",
    "むろまちじだいに、しょうぐんのあとつぎあらそいなどから、きょうとをちゅうしんにじゅういちねんつづいたせんらん。",
    "室町幕府"
  ],
  [
    "勘合貿易",
    "かんごうぼうえき",
    "1404",
    "室町時代に、正式な貿易船を海賊と区別するため、割り符を使った日本と明の貿易。",
    "むろまちじだいに、せいしきなぼうえきせんをかいぞくとくべつするため、わりふをつかったにほんとみんのぼうえき。",
    "外交"
  ],
  [
    "倭寇",
    "わこう",
    "",
    "室町時代に、中国や朝鮮の沿岸で、貿易や略奪を行った海賊の集団。",
    "むろまちじだいに、ちゅうごくやちょうせんのえんがんで、ぼうえきやりゃくだつをおこなったかいぞくのしゅうだん。",
    "外交"
  ],
  [
    "琉球王国",
    "りゅうきゅうおうこく",
    "1429",
    "室町時代に、尚巴志が沖縄を統一してでき、日本・中国・東南アジアの間の貿易で栄えた国。",
    "むろまちじだいに、しょうはしがおきなわをとういつしてでき、にほん・ちゅうごく・とうなんあじあのあいだのぼうえきでさかえたくに。",
    "外交"
  ],
  [
    "惣",
    "そう",
    "",
    "室町時代の村で、農民が寄り合いを開いて運営した自治組織。",
    "むろまちじだいのむらで、のうみんがよりあいをひらいてうんえいしたじちそしき。",
    "くらし・一揆"
  ],
  [
    "座",
    "ざ",
    "",
    "室町時代に、寺社や貴族の保護を受け、営業を独占する権利を持った同業者の組合。",
    "むろまちじだいに、じしゃやきぞくのほごをうけ、えいぎょうをどくせんするけんりをもったどうぎょうしゃのくみあい。",
    "くらし・一揆"
  ],
  [
    "馬借",
    "ばしゃく",
    "",
    "室町時代に、馬を使って荷物を運んだ、中世の運送業者。",
    "むろまちじだいに、うまをつかってにもつをはこんだ、ちゅうせいのうんそうぎょうしゃ。",
    "くらし・一揆"
  ],
  [
    "正長の土一揆",
    "しょうちょうのつちいっき",
    "1428",
    "室町時代に、近江の馬借らが起こし、京都周辺に広がった、借金の帳消しを求める一揆。",
    "むろまちじだいに、おうみのばしゃくらがおこし、きょうとしゅうへんにひろがった、しゃっきんのちょうけしをもとめるいっき。",
    "くらし・一揆"
  ],
  [
    "山城の国一揆",
    "やましろのくにいっき",
    "1485",
    "室町時代に、京都南部で国人や農民が守護大名の軍を追い出し、八年間自治を行った一揆。",
    "むろまちじだいに、きょうとなんぶでこくじんやのうみんがしゅごだいみょうのぐんをおいだし、はちねんかんじちをおこなったいっき。",
    "くらし・一揆"
  ],
  [
    "加賀の一向一揆",
    "かがのいっこういっき",
    "1488",
    "室町時代に、今の石川県南部で、浄土真宗の信者らが守護を倒し、自治を行った一揆。",
    "むろまちじだいに、いまのいしかわけんなんぶで、じょうどしんしゅうのしんじゃらがしゅごをたおし、じちをおこなったいっき。",
    "くらし・一揆"
  ],
  [
    "下剋上",
    "げこくじょう",
    "",
    "戦国時代に、身分が下の者が実力で上の者を倒す風潮。",
    "せんごくじだいに、みぶんがしたのものがじつりょくでうえのものをたおすふうちょう。",
    "戦国"
  ],
  [
    "戦国大名",
    "せんごくだいみょう",
    "",
    "応仁の乱のあと、幕府から自立し、実力で領国を支配した大名。",
    "おうにんのらんのあと、ばくふからじりつし、じつりょくでりょうごくをしはいしただいみょう。",
    "戦国"
  ],
  [
    "分国法",
    "ぶんこくほう",
    "",
    "戦国時代に、戦国大名が、領国を治めるために独自に定めた法律。",
    "せんごくじだいに、せんごくだいみょうが、りょうごくをおさめるためにどくじにさだめたほうりつ。",
    "戦国"
  ],
  [
    "金閣",
    "きんかく",
    "1397",
    "室町時代に、足利義満が京都の北山に建てた、北山文化を代表する建物。",
    "むろまちじだいに、あしかがよしみつがきょうとのきたやまにたてた、きたやまぶんかをだいひょうするたてもの。",
    "室町文化"
  ],
  [
    "銀閣",
    "ぎんかく",
    "1489",
    "室町時代に、足利義政が京都の東山に建てた、東山文化を代表する建物。",
    "むろまちじだいに、あしかがよしまさがきょうとのひがしやまにたてた、ひがしやまぶんかをだいひょうするたてもの。",
    "室町文化"
  ],
  [
    "書院造",
    "しょいんづくり",
    "",
    "室町時代の東山文化のころに発達した、床の間や違い棚を備える住宅の様式。",
    "むろまちじだいのひがしやまぶんかのころにはったつした、とこのまやちがいだなをそなえるじゅうたくのようしき。",
    "室町文化"
  ],
  [
    "観阿弥・世阿弥",
    "かんあみ・ぜあみ",
    "",
    "室町時代に、足利義満の保護を受け、能を大成した親子。",
    "むろまちじだいに、あしかがよしみつのほごをうけ、のうをたいせいしたおやこ。",
    "室町文化"
  ],
  [
    "狂言",
    "きょうげん",
    "",
    "室町時代に、能とともに演じられ、日常生活をせりふやしぐさでこっけいに表す劇。",
    "むろまちじだいに、のうとともにえんじられ、にちじょうせいかつをせりふやしぐさでこっけいにあらわすげき。",
    "室町文化"
  ],
  [
    "雪舟",
    "せっしゅう",
    "",
    "室町時代に、明で学び、日本の水墨画を大成した禅僧。",
    "むろまちじだいに、みんでまなび、にほんのすいぼくがをたいせいしたぜんそう。",
    "室町文化"
  ]
];
  const c={window:{},currentSubject:'history'};vm.createContext(c);
  run(c,fs.readFileSync(path.join(__dirname,'..','yomi.js'),'utf8'));c.KARUTA_RUBY=c.window.KARUTA_RUBY;
  run(c,section('const YOMI_FIX','/* 日本語の文を、'));
  const cards=DATA.items.filter(i=>i.era==='室町時代');
  assert.strictEqual(cards.length,27);
  expected.forEach(([title,kana,year,question,qkana,group],j)=>{
    const i=cards[j];assert.strictEqual(i.id,'R'+(102+j));
    assert.strictEqual(i.title,title);assert.strictEqual(i.answer,title);
    assert.strictEqual(i.year,APPROX_YEARS[i.id] || (year?year+'年':''));assert.strictEqual(i.sortKey,APPROX_YEARS[i.id]?.match(/^\d+/)[0] || year);
    assert.strictEqual(i.group,group);assert.strictEqual(i.img,(NEW_IMAGE_IDS.includes(i.id)||ART_IMAGE_IDS.includes(i.id))?'images/'+i.id+'.jpg':'');assert.strictEqual(i.type,'HISTORY');
    assert.strictEqual(i.question,question);assert.ok(!question.includes(title));
    assert.strictEqual(DATA.items.filter(x=>x.question===question).length,1);
    for(const [text,k] of [[title,kana],[question,qkana]]){
      assert.strictEqual(c.KARUTA_RUBY.kana(text),k,i.id+' ふりがな');
      assert.strictEqual(c.spokenJa(text),k,i.id+' 読み上げ');
    }
  });
  const menu=DATA.menus.filter(m=>m.menuId==='HIS_MUROMACHI');assert.strictEqual(menu.length,1);
  assert.strictEqual(menu[0].title,'歴史 室町時代');assert.strictEqual(menu[0].gameMode,'karuta');
  assert.deepStrictEqual(menu[0].cardIds,cards.map(i=>i.id));
  const old=DATA.items.filter(i=>/^R/.test(i.id)&&Number(i.id.slice(1))<102);
  assert.strictEqual(old.length,87);
  const rows=old.map(i=>[i.title,i.answer,i.question,i.era,i.group,i.region].map(s=>c.KARUTA_RUBY.split(s)));
  assert.strictEqual(require('crypto').createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    '7f033c6f4824dd27def7c6ef95605588e209409ec5a62dd8da5d41d827983acc');
  assert.ok(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').includes('版 v46（歴史カードの図を大きな文字の縦長画像に）'));
  assert.ok(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8').includes("karuta-app-v46"));
});


test('教材 v41: 全137問の時代・答え非混入・一意性・読み・他フィールド不変', () => {
  const expected = [
  [
    "R001",
    "飛鳥時代に、推古天皇の摂政として政治を行った人物。",
    "あすかじだいに、すいこてんのうのせっしょうとしてせいじをおこなったじんぶつ。"
  ],
  [
    "R002",
    "飛鳥時代に、役人の心がまえを示したきまり。「和をもって貴しとなす」で始まる。",
    "あすかじだいに、やくにんのこころがまえをしめしたきまり。「わをもってとうとしとなす」ではじまる。"
  ],
  [
    "R003",
    "飛鳥時代に、家柄にとらわれず能力のある人を役人にするため、冠の色で位を分けた制度。",
    "あすかじだいに、いえがらにとらわれずのうりょくのあるひとをやくにんにするため、かんむりのいろでくらいをわけたせいど。"
  ],
  [
    "R004",
    "飛鳥時代に、小野妹子らを中国に送り、進んだ制度や文化を学ぼうとしたできごと。",
    "あすかじだいに、おののいもこらをちゅうごくにおくり、すすんだせいどやぶんかをまなぼうとしたできごと。"
  ],
  [
    "R005",
    "飛鳥時代に、止利仏師がつくったとされる、中央の仏と左右の菩薩の三体の仏像。",
    "あすかじだいに、とりぶっしがつくったとされる、ちゅうおうのほとけとさゆうのぼさつのさんたいのぶつぞう。"
  ],
  [
    "R006",
    "飛鳥時代に、聖徳太子が建てた寺で、現存する世界最古の木造建築がある。",
    "あすかじだいに、しょうとくたいしがたてたてらで、げんぞんするせかいさいこのもくぞうけんちくがある。"
  ],
  [
    "R007",
    "飛鳥時代に、中大兄皇子と中臣鎌足が、蘇我氏を倒して始めた政治改革。",
    "あすかじだいに、なかのおおえのおうじとなかとみのかまたりが、そがしをたおしてはじめたせいじかいかく。"
  ],
  [
    "R008",
    "飛鳥時代に、豪族が持っていた土地と人々を、すべて国のものとする方針。",
    "あすかじだいに、ごうぞくがもっていたとちとひとびとを、すべてくにのものとするほうしん。"
  ],
  [
    "R009",
    "飛鳥時代に、天智天皇の死後、あとつぎをめぐって起こり、大海人皇子が勝った内乱。",
    "あすかじだいに、てんじてんのうのしご、あとつぎをめぐっておこり、おおあまのおうじがかったないらん。"
  ],
  [
    "R010",
    "飛鳥時代に、百済を助けるために出兵した日本が、唐と新羅の連合軍に敗れた戦い。",
    "あすかじだいに、くだらをたすけるためにしゅっぺいしたにほんが、とうとしらぎのれんごうぐんにやぶれたたたかい。"
  ],
  [
    "R011",
    "飛鳥時代に、戸籍にもとづいて人々に田を与え、死ぬと国に返させる制度。",
    "あすかじだいに、こせきにもとづいてひとびとにたをあたえ、しぬとくににかえさせるせいど。"
  ],
  [
    "R012",
    "飛鳥時代に、戸籍にもとづいて、六歳以上の男女に与えられた田。",
    "あすかじだいに、こせきにもとづいて、ろくさいいじょうのだんじょにあたえられたた。"
  ],
  [
    "R013",
    "飛鳥時代に、稲を納める税、労役の代わりに布を納める税、特産物を納める税を、まとめた呼び方。",
    "あすかじだいに、いねをおさめるぜい、ろうえきのかわりにぬのをおさめるぜい、とくさんぶつをおさめるぜいを、まとめたよびかた。"
  ],
  [
    "R014",
    "七百一年に完成した、唐にならった刑罰と政治のきまり。",
    "ななひゃくいちねんにかんせいした、とうにならったけいばつとせいじのきまり。"
  ],
  [
    "R015",
    "七百十年に奈良につくられた、唐の長安にならった都。",
    "ななひゃくじゅうねんにならにつくられた、とうのちょうあんにならったみやこ。"
  ],
  [
    "R016",
    "奈良時代に、新しく開墾した土地を、いつまでも自分のものにしてよいと認めた法律。",
    "ならじだいに、あたらしくかいこんしたとちを、いつまでもじぶんのものにしてよいとみとめたほうりつ。"
  ],
  [
    "R017",
    "奈良時代に、貴族や寺院が、開墾などで広げた私有地。",
    "ならじだいに、きぞくやじいんが、かいこんなどでひろげたしゆうち。"
  ],
  [
    "R018",
    "奈良時代に、聖武天皇の遺品などを納めた、東大寺にある校倉造の倉。",
    "ならじだいに、しょうむてんのうのいひんなどをおさめた、とうだいじにあるあぜくらづくりのくら。"
  ],
  [
    "R019",
    "奈良時代に、稗田阿礼が覚えた話を太安万侶がまとめた、現存する日本最古の歴史書。",
    "ならじだいに、ひえだのあれがおぼえたはなしをおおのやすまろがまとめた、げんぞんするにほんさいこのれきししょ。"
  ],
  [
    "R020",
    "奈良時代に、舎人親王らがまとめた、漢文で年代順に書かれた歴史書。",
    "ならじだいに、とねりしんのうらがまとめた、かんぶんでねんだいじゅんにかかれたれきししょ。"
  ],
  [
    "R021",
    "奈良時代に、天皇から農民や防人まで、約四千五百首の歌を集めた歌集。",
    "ならじだいに、てんのうからのうみんやさきもりまで、やくよんせんごひゃくしゅのうたをあつめたかしゅう。"
  ],
  [
    "R022",
    "奈良時代に、国ごとの産物、地名の由来、伝説などを記録させた書物。",
    "ならじだいに、くにごとのさんぶつ、ちめいのゆらい、でんせつなどをきろくさせたしょもつ。"
  ],
  [
    "R023",
    "奈良時代に、聖武天皇が仏教の力で国を守ろうとつくらせた大きな仏像。",
    "ならじだいに、しょうむてんのうがぶっきょうのちからでくにをまもろうとつくらせたおおきなぶつぞう。"
  ],
  [
    "R024",
    "奈良時代に、何度も遭難し、失明しながら唐から来日して、唐招提寺を開いた僧。",
    "ならじだいに、なんどもそうなんし、しつめいしながらとうかららいにちして、とうしょうだいじをひらいたそう。"
  ],
  [
    "R025",
    "七百九十四年に桓武天皇が京都に移した都。",
    "ななひゃくきゅうじゅうよねんにかんむてんのうがきょうとにうつしたみやこ。"
  ],
  [
    "R026",
    "平安時代に、坂上田村麻呂が任じられた、蝦夷を討つ軍の総大将の役職。",
    "へいあんじだいに、さかのうえのたむらまろがにんじられた、えみしをうつぐんのそうだいしょうのやくしょく。"
  ],
  [
    "R027",
    "平安時代に、比叡山に延暦寺を建て、唐で学んで天台宗を広めた僧。",
    "へいあんじだいに、ひえいざんにえんりゃくじをたて、とうでまなんでてんだいしゅうをひろめたそう。"
  ],
  [
    "R028",
    "平安時代に、唐で学び、高野山に金剛峯寺を建てて真言宗を広めた僧。",
    "へいあんじだいに、とうでまなび、こうやさんにこんごうぶじをたててしんごんしゅうをひろめたそう。"
  ],
  [
    "R040",
    "壬申の乱に勝って即位し、天皇の力を強めた天皇。",
    "じんしんのらんにかってそくいし、てんのうのちからをつよめたてんのう。"
  ],
  [
    "R041",
    "飛鳥時代から、刑罰や政治の決まりにもとづいて、政治を行った国のしくみ。",
    "あすかじだいから、けいばつやせいじのきまりにもとづいて、せいじをおこなったくにのしくみ。"
  ],
  [
    "R042",
    "奈良時代に、聖武天皇が、国ごとに建てさせた寺。",
    "ならじだいに、しょうむてんのうが、くにごとにたてさせたてら。"
  ],
  [
    "R043",
    "奈良時代に、鑑真が建てた寺。",
    "ならじだいに、がんじんがたてたてら。"
  ],
  [
    "R044",
    "奈良時代に、仏教の力で国を守ろうと、国分寺や大仏をつくらせた天皇。",
    "ならじだいに、ぶっきょうのちからでくにをまもろうと、こくぶんじやだいぶつをつくらせたてんのう。"
  ],
  [
    "R045",
    "平安時代に、都を平安京に移し、政治を立て直そうとした天皇。",
    "へいあんじだいに、みやこをへいあんきょうにうつし、せいじをたてなおそうとしたてんのう。"
  ],
  [
    "R046",
    "平安時代に、征夷大将軍として、東北地方の蝦夷を従えた人物。",
    "へいあんじだいに、せいいたいしょうぐんとして、とうほくちほうのえみしをしたがえたじんぶつ。"
  ],
  [
    "R047",
    "平安時代に、最澄が唐で学んで伝え、比叡山延暦寺で広めた仏教の宗派。",
    "へいあんじだいに、さいちょうがとうでまなんでつたえ、ひえいざんえんりゃくじでひろめたぶっきょうのしゅうは。"
  ],
  [
    "R048",
    "平安時代に、空海が唐で学んで伝え、高野山金剛峯寺で広めた仏教の宗派。",
    "へいあんじだいに、くうかいがとうでまなんでつたえ、こうやさんこんごうぶじでひろめたぶっきょうのしゅうは。"
  ],
  [
    "R049",
    "平安時代に、唐がおとろえたことなどから、唐への使いを送るのをやめたできごと。",
    "へいあんじだいに、とうがおとろえたことなどから、とうへのつかいをおくるのをやめたできごと。"
  ],
  [
    "R050",
    "平安時代の中ごろに栄えた、かな文字や寝殿造などを特色とする日本風の文化。",
    "へいあんじだいのなかごろにさかえた、かなもじやしんでんづくりなどをとくしょくとするにほんふうのぶんか。"
  ],
  [
    "R051",
    "平安時代に、漢字をもとにつくられた、ひらがなやかたかな。",
    "へいあんじだいに、かんじをもとにつくられた、ひらがなやかたかな。"
  ],
  [
    "R052",
    "平安時代に、天皇の命令で、紀貫之らがまとめた和歌集。",
    "へいあんじだいに、てんのうのめいれいで、きのつらゆきらがまとめたわかしゅう。"
  ],
  [
    "R053",
    "平安時代に、古今和歌集をまとめ、「土佐日記」を書いた人物。",
    "へいあんじだいに、こきんわかしゅうをまとめ、「とさにっき」をかいたじんぶつ。"
  ],
  [
    "R054",
    "平安時代に、宮中の生活や自然を、するどい目で書いた随筆。",
    "へいあんじだいに、きゅうちゅうのせいかつやしぜんを、するどいめでかいたずいひつ。"
  ],
  [
    "R055",
    "平安時代に、「枕草子」を書いた女性。",
    "へいあんじだいに、「まくらのそうし」をかいたじょせい。"
  ],
  [
    "R056",
    "平安時代の中ごろ（十一世紀の初め）に、紫式部がかなで書いた長い物語。",
    "へいあんじだいのなかごろ（じゅういっせいきのはじめ）に、むらさきしきぶがかなでかいたながいものがたり。"
  ],
  [
    "R057",
    "平安時代に、「源氏物語」を書いた女性。",
    "へいあんじだいに、「げんじものがたり」をかいたじょせい。"
  ],
  [
    "R058",
    "平安時代に、藤原氏が、天皇の代わりや補佐の役職について行った政治。",
    "へいあんじだいに、ふじわらしが、てんのうのかわりやほさのやくしょくについておこなったせいじ。"
  ],
  [
    "R059",
    "平安時代に、娘を次々と天皇のきさきにして、藤原氏の全盛期を築いた人物。",
    "へいあんじだいに、むすめをつぎつぎとてんのうのきさきにして、ふじわらしのぜんせいきをきずいたじんぶつ。"
  ],
  [
    "R060",
    "平安時代に、藤原道長の子で、宇治に平等院鳳凰堂を建てた人物。",
    "へいあんじだいに、ふじわらのみちながのこで、うじにびょうどういんほうおうどうをたてたじんぶつ。"
  ],
  [
    "R061",
    "平安時代に、藤原頼通が宇治に建てた阿弥陀堂で、今の十円硬貨にえがかれている建物。",
    "へいあんじだいに、ふじわらのよりみちがうじにたてたあみだどうで、いまのじゅうえんこうかにえがかれているたてもの。"
  ],
  [
    "R062",
    "平安時代に、関東で反乱を起こし、みずから「新皇」と名のった武士。",
    "へいあんじだいに、かんとうではんらんをおこし、みずから「しんのう」となのったぶし。"
  ],
  [
    "R063",
    "十世紀の中ごろ、関東で「新皇」と名のった武士が起こした反乱。",
    "じっせいきのなかごろ、かんとうで「しんのう」となのったぶしがおこしたはんらん。"
  ],
  [
    "R064",
    "平安時代に、天皇の位をゆずった上皇が、政治の実権をにぎること。",
    "へいあんじだいに、てんのうのくらいをゆずったじょうこうが、せいじのじっけんをにぎること。"
  ],
  [
    "R065",
    "千八十六年、子の堀河天皇に位をゆずり、はじめて院政を始めた上皇。",
    "せんはちじゅうろくねん、このほりかわてんのうにくらいをゆずり、はじめていんせいをはじめたじょうこう。"
  ],
  [
    "R066",
    "平安時代に、奥州藤原氏が平泉に建てた、金ぱくでおおわれたお堂。",
    "へいあんじだいに、おうしゅうふじわらしがひらいずみにたてた、きんぱくでおおわれたおどう。"
  ],
  [
    "R067",
    "平安時代に、天皇家や藤原氏の対立に武士が加わり、後白河天皇の側が勝った争い。",
    "へいあんじだいに、てんのうけやふじわらしのたいりつにぶしがくわわり、ごしらかわてんのうのがわがかったあらそい。"
  ],
  [
    "R068",
    "平安時代に、平清盛が源義朝を破り、平氏が力を強めた争い。",
    "へいあんじだいに、たいらのきよもりがみなもとのよしともをやぶり、へいしがちからをつよめたあらそい。"
  ],
  [
    "R069",
    "平安時代に、武士として初めて太政大臣になった人物。",
    "へいあんじだいに、ぶしとしてはじめてだいじょうだいじんになったじんぶつ。"
  ],
  [
    "R070",
    "平安時代に、平清盛が兵庫の港を整えて、力を入れた中国との貿易。",
    "へいあんじだいに、たいらのきよもりがひょうごのみなとをととのえて、ちからをいれたちゅうごくとのぼうえき。"
  ],
  [
    "R071",
    "平安時代に、源氏が平氏をほろぼした、今の山口県の海での戦い。",
    "へいあんじだいに、げんじがへいしをほろぼした、いまのやまぐちけんのうみでのたたかい。"
  ],
  [
    "R072",
    "鎌倉時代に、鎌倉に幕府を開き、征夷大将軍になった人物。",
    "かまくらじだいに、かまくらにばくふをひらき、せいいたいしょうぐんになったじんぶつ。"
  ],
  [
    "R073",
    "源頼朝の妻で、承久の乱のとき、御家人をまとめた人物。",
    "みなもとのよりとものつまで、じょうきゅうのらんのとき、ごけにんをまとめたじんぶつ。"
  ],
  [
    "R074",
    "鎌倉幕府の将軍と主従の関係を結んだ武士。",
    "かまくらばくふのしょうぐんとしゅじゅうのかんけいをむすんだぶし。"
  ],
  [
    "R075",
    "鎌倉時代に、将軍が土地を守ったり与えたりし、武士が戦いなどで仕える関係。",
    "かまくらじだいに、しょうぐんがとちをまもったりあたえたりし、ぶしがたたかいなどでつかえるかんけい。"
  ],
  [
    "R076",
    "鎌倉時代に、源頼朝が、国ごとと、荘園や公領ごとに置いた役職。",
    "かまくらじだいに、みなもとのよりともが、くにごとと、しょうえんやこうりょうごとにおいたやくしょく。"
  ],
  [
    "R077",
    "鎌倉時代に、北条氏が、将軍を助ける役職について、政治の実権をにぎったしくみ。",
    "かまくらじだいに、ほうじょうしが、しょうぐんをたすけるやくしょくについて、せいじのじっけんをにぎったしくみ。"
  ],
  [
    "R078",
    "鎌倉時代に、源頼朝の死後、幕府をたおそうと兵を挙げ、敗れて隠岐に流された上皇。",
    "かまくらじだいに、みなもとのよりとものしご、ばくふをたおそうとへいをあげ、やぶれておきにながされたじょうこう。"
  ],
  [
    "R079",
    "鎌倉時代に、後鳥羽上皇が幕府をたおそうとして起こし、朝廷側がやぶれた争い。",
    "かまくらじだいに、ごとばじょうこうがばくふをたおそうとしておこし、ちょうていがわがやぶれたあらそい。"
  ],
  [
    "R080",
    "承久の乱後、朝廷を見張るために、京都に置かれた幕府の役所。",
    "じょうきゅうのらんご、ちょうていをみはるために、きょうとにおかれたばくふのやくしょ。"
  ],
  [
    "R081",
    "鎌倉時代に、武士の裁判の基準となる法律を定めた、三代執権。",
    "かまくらじだいに、ぶしのさいばんのきじゅんとなるほうりつをさだめた、さんだいしっけん。"
  ],
  [
    "R082",
    "鎌倉時代に、裁判の基準を示した、初めての武士の法律。",
    "かまくらじだいに、さいばんのきじゅんをしめした、はじめてのぶしのほうりつ。"
  ],
  [
    "R083",
    "日本が鎌倉時代のころ、国の名を元と定め、日本に従うように求めてきた皇帝。",
    "にほんがかまくらじだいのころ、くにのなをげんとさだめ、にほんにしたがうようにもとめてきたこうてい。"
  ],
  [
    "R084",
    "鎌倉時代に、元の軍が攻めてきたときの、八代執権。",
    "かまくらじだいに、げんのぐんがせめてきたときの、はちだいしっけん。"
  ],
  [
    "R085",
    "鎌倉時代に、元の軍が、二度にわたって九州北部に攻めてきたできごと。",
    "かまくらじだいに、げんのぐんが、にどにわたってきゅうしゅうほくぶにせめてきたできごと。"
  ],
  [
    "R086",
    "元寇のあと、生活に苦しむ御家人を救うため、借金を帳消しにさせた命令。",
    "げんこうのあと、せいかつにくるしむごけにんをすくうため、しゃっきんをちょうけしにさせためいれい。"
  ],
  [
    "R088",
    "平安時代の終わりに、念仏を唱えれば救われると説き、浄土宗を開いた僧。",
    "へいあんじだいのおわりに、ねんぶつをとなえればすくわれるととき、じょうどしゅうをひらいたそう。"
  ],
  [
    "R089",
    "鎌倉時代に、法然の弟子で、浄土真宗を開いた僧。",
    "かまくらじだいに、ほうねんのでしで、じょうどしんしゅうをひらいたそう。"
  ],
  [
    "R090",
    "鎌倉時代に、踊りながら念仏を唱える教えを広め、時宗を開いた僧。",
    "かまくらじだいに、おどりながらねんぶつをとなえるおしえをひろめ、じしゅうをひらいたそう。"
  ],
  [
    "R091",
    "鎌倉時代に、法華経を重んじ、題目を唱えれば救われると説いた僧。",
    "かまくらじだいに、ほけきょうをおもんじ、だいもくをとなえればすくわれるとといたそう。"
  ],
  [
    "R092",
    "鎌倉時代に、宋で学び、座禅を重んじる臨済宗を伝えた僧。",
    "かまくらじだいに、そうでまなび、ざぜんをおもんじるりんざいしゅうをつたえたそう。"
  ],
  [
    "R093",
    "鎌倉時代に、宋で学び、ひたすら座禅をする曹洞宗を伝えた僧。",
    "かまくらじだいに、そうでまなび、ひたすらざぜんをするそうとうしゅうをつたえたそう。"
  ],
  [
    "R095",
    "鎌倉時代に、運慶や快慶らがつくった、寺の門の左右に立つ像。",
    "かまくらじだいに、うんけいやかいけいらがつくった、てらのもんのさゆうにたつぞう。"
  ],
  [
    "R097",
    "鎌倉時代にまとめられた、平氏が栄えてほろびるまでをえがいた軍記物語。",
    "かまくらじだいにまとめられた、へいしがさかえてほろびるまでをえがいたぐんきものがたり。"
  ],
  [
    "R098",
    "鎌倉時代に、楽器をひきながら、平家物語を語り伝えた人。",
    "かまくらじだいに、がっきをひきながら、へいけものがたりをかたりつたえたひと。"
  ],
  [
    "R099",
    "鎌倉時代に、後鳥羽上皇の命令で、藤原定家らがまとめた和歌集。",
    "かまくらじだいに、ごとばじょうこうのめいれいで、ふじわらのていからがまとめたわかしゅう。"
  ],
  [
    "R100",
    "鎌倉時代に、鴨長明が、世の中のはかなさを書いた随筆。",
    "かまくらじだいに、かものちょうめいが、よのなかのはかなさをかいたずいひつ。"
  ],
  [
    "R101",
    "鎌倉時代に、兼好法師が、見聞きしたことや考えを書いた随筆。",
    "かまくらじだいに、けんこうほうしが、みききしたことやかんがえをかいたずいひつ。"
  ],
  [
    "R102",
    "鎌倉幕府がほろんだあと、建武の新政を始めた天皇。",
    "かまくらばくふがほろんだあと、けんむのしんせいをはじめたてんのう。"
  ],
  [
    "R103",
    "鎌倉幕府がほろんだあと、後醍醐天皇が始めた、天皇中心の新しい政治。",
    "かまくらばくふがほろんだあと、ごだいごてんのうがはじめた、てんのうちゅうしんのあたらしいせいじ。"
  ],
  [
    "R104",
    "京都に室町幕府を開いた、初代将軍。",
    "きょうとにむろまちばくふをひらいた、しょだいしょうぐん。"
  ],
  [
    "R105",
    "室町時代の初めに、吉野と京都に二つの朝廷が並び立ち、争った時代。",
    "むろまちじだいのはじめに、よしのときょうとにふたつのちょうていがならびたち、あらそったじだい。"
  ],
  [
    "R106",
    "南北朝を統一し、明との貿易を始めた室町幕府の三代将軍。",
    "なんぼくちょうをとういつし、みんとのぼうえきをはじめたむろまちばくふのさんだいしょうぐん。"
  ],
  [
    "R107",
    "室町幕府で、将軍を補佐して政治を行った役職。",
    "むろまちばくふで、しょうぐんをほさしてせいじをおこなったやくしょく。"
  ],
  [
    "R108",
    "南北朝の争いの中で、国ごとの軍事や警察の役職から成長し、領国を支配した武士。",
    "なんぼくちょうのあらそいのなかで、くにごとのぐんじやけいさつのやくしょくからせいちょうし、りょうごくをしはいしたぶし。"
  ],
  [
    "R109",
    "京都の東山に銀閣を建てた、室町幕府の八代将軍。",
    "きょうとのひがしやまにぎんかくをたてた、むろまちばくふのはちだいしょうぐん。"
  ],
  [
    "R110",
    "室町時代に、将軍のあとつぎ争いなどから、京都を中心に十一年続いた戦乱。",
    "むろまちじだいに、しょうぐんのあとつぎあらそいなどから、きょうとをちゅうしんにじゅういちねんつづいたせんらん。"
  ],
  [
    "R111",
    "室町時代に、正式な貿易船を海賊と区別するため、割り符を使った日本と明の貿易。",
    "むろまちじだいに、せいしきなぼうえきせんをかいぞくとくべつするため、わりふをつかったにほんとみんのぼうえき。"
  ],
  [
    "R112",
    "室町時代に、中国や朝鮮の沿岸で、貿易や略奪を行った海賊の集団。",
    "むろまちじだいに、ちゅうごくやちょうせんのえんがんで、ぼうえきやりゃくだつをおこなったかいぞくのしゅうだん。"
  ],
  [
    "R113",
    "室町時代に、尚巴志が沖縄を統一してでき、日本・中国・東南アジアの間の貿易で栄えた国。",
    "むろまちじだいに、しょうはしがおきなわをとういつしてでき、にほん・ちゅうごく・とうなんあじあのあいだのぼうえきでさかえたくに。"
  ],
  [
    "R114",
    "室町時代の村で、農民が寄り合いを開いて運営した自治組織。",
    "むろまちじだいのむらで、のうみんがよりあいをひらいてうんえいしたじちそしき。"
  ],
  [
    "R115",
    "室町時代に、寺社や貴族の保護を受け、営業を独占する権利を持った同業者の組合。",
    "むろまちじだいに、じしゃやきぞくのほごをうけ、えいぎょうをどくせんするけんりをもったどうぎょうしゃのくみあい。"
  ],
  [
    "R116",
    "室町時代に、馬を使って荷物を運んだ、中世の運送業者。",
    "むろまちじだいに、うまをつかってにもつをはこんだ、ちゅうせいのうんそうぎょうしゃ。"
  ],
  [
    "R117",
    "室町時代に、近江の馬借らが起こし、京都周辺に広がった、借金の帳消しを求める一揆。",
    "むろまちじだいに、おうみのばしゃくらがおこし、きょうとしゅうへんにひろがった、しゃっきんのちょうけしをもとめるいっき。"
  ],
  [
    "R118",
    "室町時代に、京都南部で国人や農民が守護大名の軍を追い出し、八年間自治を行った一揆。",
    "むろまちじだいに、きょうとなんぶでこくじんやのうみんがしゅごだいみょうのぐんをおいだし、はちねんかんじちをおこなったいっき。"
  ],
  [
    "R119",
    "室町時代に、今の石川県南部で、浄土真宗の信者らが守護を倒し、自治を行った一揆。",
    "むろまちじだいに、いまのいしかわけんなんぶで、じょうどしんしゅうのしんじゃらがしゅごをたおし、じちをおこなったいっき。"
  ],
  [
    "R120",
    "戦国時代に、身分が下の者が実力で上の者を倒す風潮。",
    "せんごくじだいに、みぶんがしたのものがじつりょくでうえのものをたおすふうちょう。"
  ],
  [
    "R121",
    "応仁の乱のあと、幕府から自立し、実力で領国を支配した大名。",
    "おうにんのらんのあと、ばくふからじりつし、じつりょくでりょうごくをしはいしただいみょう。"
  ],
  [
    "R122",
    "戦国時代に、戦国大名が、領国を治めるために独自に定めた法律。",
    "せんごくじだいに、せんごくだいみょうが、りょうごくをおさめるためにどくじにさだめたほうりつ。"
  ],
  [
    "R123",
    "室町時代に、足利義満が京都の北山に建てた、北山文化を代表する建物。",
    "むろまちじだいに、あしかがよしみつがきょうとのきたやまにたてた、きたやまぶんかをだいひょうするたてもの。"
  ],
  [
    "R124",
    "室町時代に、足利義政が京都の東山に建てた、東山文化を代表する建物。",
    "むろまちじだいに、あしかがよしまさがきょうとのひがしやまにたてた、ひがしやまぶんかをだいひょうするたてもの。"
  ],
  [
    "R125",
    "室町時代の東山文化のころに発達した、床の間や違い棚を備える住宅の様式。",
    "むろまちじだいのひがしやまぶんかのころにはったつした、とこのまやちがいだなをそなえるじゅうたくのようしき。"
  ],
  [
    "R126",
    "室町時代に、足利義満の保護を受け、能を大成した親子。",
    "むろまちじだいに、あしかがよしみつのほごをうけ、のうをたいせいしたおやこ。"
  ],
  [
    "R127",
    "室町時代に、能とともに演じられ、日常生活をせりふやしぐさでこっけいに表す劇。",
    "むろまちじだいに、のうとともにえんじられ、にちじょうせいかつをせりふやしぐさでこっけいにあらわすげき。"
  ],
  [
    "R128",
    "室町時代に、明で学び、日本の水墨画を大成した禅僧。",
    "むろまちじだいに、みんでまなび、にほんのすいぼくがをたいせいしたぜんそう。"
  ],
[
  "R129",
  "戦国時代に、種子島に来たポルトガル人が、火薬で弾を飛ばす武器を日本に伝えた出来事。",
  "せんごくじだいに、たねがしまにきたぽるとがるじんが、かやくでたまをとばすぶきをにほんにつたえたできごと。"
],
[
  "R130",
  "戦国時代に、鹿児島に来て、日本にキリスト教を伝えたイエズス会の宣教師。",
  "せんごくじだいに、かごしまにきて、にほんにきりすときょうをつたえたいえずすかいのせんきょうし。"
],
[
  "R131",
  "安土桃山時代の初めに、足利義昭を京都から追い出し、室町幕府をほろぼした武将。",
  "あづちももやまじだいのはじめに、あしかがよしあきをきょうとからおいだし、むろまちばくふをほろぼしたぶしょう。"
],
[
  "R132",
  "戦国時代に、織田信長が今川義元を破り、討ち取った戦い。",
  "せんごくじだいに、おだのぶなががいまがわよしもとをやぶり、うちとったたたかい。"
],
[
  "R133",
  "安土桃山時代に、織田信長と徳川家康の連合軍が、多くの鉄砲を使って武田勝頼を破った戦い。",
  "あづちももやまじだいに、おだのぶながととくがわいえやすのれんごうぐんが、おおくのてっぽうをつかってたけだかつよりをやぶったたたかい。"
],
[
  "R134",
  "安土桃山時代に、織田信長が商工業者の特権をなくし、自由な商売を認めた政策。",
  "あづちももやまじだいに、おだのぶなががしょうこうぎょうしゃのとっけんをなくし、じゆうなしょうばいをみとめたせいさく。"
],
[
  "R135",
  "安土桃山時代に、明智光秀が京都で織田信長を襲い、信長が自害した事件。",
  "あづちももやまじだいに、あけちみつひでがきょうとでおだのぶながをおそい、のぶなががじがいしたじけん。"
],
[
  "R136",
  "安土桃山時代に、織田信長のあとをつぎ、小田原の北条氏を倒して全国統一を成しとげた武将。",
  "あづちももやまじだいに、おだのぶながのあとをつぎ、おだわらのほうじょうしをたおしてぜんこくとういつをなしとげたぶしょう。"
],
[
  "R137",
  "安土桃山時代に、豊臣秀吉が石山本願寺の跡に築き始め、政治の拠点とした城。",
  "あづちももやまじだいに、とよとみひでよしがいしやまほんがんじのあとにきずきはじめ、せいじのきょてんとしたしろ。"
],
[
  "R138",
  "安土桃山時代に、豊臣秀吉が田畑の面積や収穫量、耕す人を全国で調べた土地の調査。",
  "あづちももやまじだいに、とよとみひでよしがたはたのめんせきやしゅうかくりょう、たがやすひとをぜんこくでしらべたとちのちょうさ。"
],
[
  "R139",
  "安土桃山時代に、豊臣秀吉が一揆を防ぐため、農民から武器を取り上げた政策。",
  "あづちももやまじだいに、とよとみひでよしがいっきをふせぐため、のうみんからぶきをとりあげたせいさく。"
],
[
  "R140",
  "安土桃山時代に、豊臣秀吉がキリスト教の宣教師に、日本から出ていくよう命じた法令。",
  "あづちももやまじだいに、とよとみひでよしがきりすときょうのせんきょうしに、にほんからでていくようめいじたほうれい。"
],
[
  "R141",
  "安土桃山時代に、徳川家康が率いる東軍が、石田三成らの西軍を破った戦い。",
  "あづちももやまじだいに、とくがわいえやすがひきいるとうぐんが、いしだみつなりらのせいぐんをやぶったたたかい。"
],
[
  "R142",
  "安土桃山時代に、日本がポルトガル人やスペイン人と行い、生糸などを輸入し、銀などを輸出した取引。",
  "あづちももやまじだいに、にほんがぽるとがるじんやすぺいんじんとおこない、きいとなどをゆにゅうし、ぎんなどをゆしゅつしたとりひき。"
],
[
  "R143",
  "安土桃山時代に、九州のキリシタン大名がローマ教皇のもとへ送った、四人の少年を中心とする一行。",
  "あづちももやまじだいに、きゅうしゅうのきりしたんだいみょうがろーまきょうこうのもとへおくった、よにんのしょうねんをちゅうしんとするいっこう。"
],
[
  "R144",
  "安土桃山時代に、豊臣秀吉が明を征服しようとして、その手前の半島へ二度にわたり軍を送った戦争。",
  "あづちももやまじだいに、とよとみひでよしがみんをせいふくしようとして、そのてまえのはんとうへにどにわたりぐんをおくったせんそう。"
],
[
  "R145",
  "織田信長と豊臣秀吉の時代に、大名や豊かな商人の力を背景に栄えた、城や金びょうぶに代表される豪華な文化。",
  "おだのぶながととよとみひでよしのじだいに、だいみょうやゆたかなしょうにんのちからをはいけいにさかえた、しろやきんびょうぶにだいひょうされるごうかなぶんか。"
],
[
  "R146",
  "織田信長と豊臣秀吉の時代に、信長が琵琶湖のほとりに築き始めた、大きな天守を持つ城。",
  "おだのぶながととよとみひでよしのじだいに、のぶなががびわこのほとりにきずきはじめた、おおきなてんしゅをもつしろ。"
],
[
  "R147",
  "安土桃山時代に、織田信長や豊臣秀吉に仕え、唐獅子図屏風などの豪華な絵をえがいた画家。",
  "あづちももやまじだいに、おだのぶながやとよとみひでよしにつかえ、からじしずびょうぶなどのごうかなえをえがいたがか。"
],
[
  "R148",
  "安土桃山時代に、狩野永徳が金色の背景に、二頭のたくましい想像上の動物をえがいた作品。",
  "あづちももやまじだいに、かのうえいとくがきんいろのはいけいに、にとうのたくましいそうぞうじょうのどうぶつをえがいたさくひん。"
],
[
  "R149",
  "安土桃山時代に、豊臣秀吉に仕え、簡素な道具や茶室を使うわび茶を大成した人物。",
  "あづちももやまじだいに、とよとみひでよしにつかえ、かんそなどうぐやちゃしつをつかうわびちゃをたいせいしたじんぶつ。"
],
[
  "R150",
  "安土桃山時代の終わりごろに、京都でかぶき踊りを演じ、歌舞伎の始まりをつくった女性。",
  "あづちももやまじだいのおわりごろに、きょうとでかぶきおどりをえんじ、かぶきのはじまりをつくったじょせい。"
],
[
  "R151",
  "安土桃山時代に、ポルトガル人やスペイン人との交流で伝わった、パンやカステラ、洋服などに見られる文化。",
  "あづちももやまじだいに、ぽるとがるじんやすぺいんじんとのこうりゅうでつたわった、ぱんやかすてら、ようふくなどにみられるぶんか。"
]
];
  const c={window:{},currentSubject:'history'};vm.createContext(c);
  run(c,fs.readFileSync(path.join(__dirname,'..','yomi.js'),'utf8'));c.KARUTA_RUBY=c.window.KARUTA_RUBY;
  run(c,section('const YOMI_FIX','/* 日本語の文を、'));
  const cards=DATA.items.filter(i=>i.type==='HISTORY');
  assert.strictEqual(cards.length,137);assert.strictEqual(expected.length,137);
  assert.strictEqual(new Set(cards.map(i=>i.question)).size,137);
  // Generic words (e.g. 時代・政治・物語) are not identifying answer terms.
  const keyParts={R002:['十七条'],R003:['冠位','十二階'],R004:['遣隋使'],R005:['釈迦三尊'],R007:['大化'],R009:['壬申'],R010:['白村江'],R014:['大宝','律令'],R016:['墾田','永年私財'],R023:['東大寺','大仏'],R041:['律令'],R042:['国分寺','国分尼寺'],R049:['遣唐使'],R050:['国風'],R052:['古今'],R056:['源氏'],R058:['摂関'],R061:['平等院','鳳凰堂'],R063:['平将門'],R066:['中尊寺','金色堂'],R067:['保元'],R068:['平治'],R070:['日宋'],R071:['壇ノ浦'],R075:['御恩','奉公'],R076:['守護','地頭'],R077:['執権'],R079:['承久'],R080:['六波羅','探題'],R082:['御成敗','式目'],R095:['金剛力士'],R097:['平家'],R098:['琵琶'],R099:['新古今'],R103:['建武'],R105:['南北朝'],R108:['守護'],R110:['応仁'],R111:['勘合'],R113:['琉球'],R117:['正長','土一揆'],R118:['山城','国一揆'],R119:['加賀','一向'],R121:['戦国'],R122:['分国'],R125:['書院'],R126:['観阿弥','世阿弥'],"R129":["鉄砲"],"R130":["フランシスコ","ザビエル"],"R131":["織田","信長"],"R132":["桶狭間"],"R133":["長篠"],"R134":["楽市","楽座"],"R135":["本能寺"],"R136":["豊臣","秀吉"],"R137":["大阪","大坂"],"R138":["太閤","検地"],"R139":["刀"],"R140":["バテレン","追放"],"R141":["関ヶ原","関ケ原"],"R142":["南蛮"],"R143":["天正","遣欧","使節"],"R144":["朝鮮","出兵"],"R145":["桃山"],"R146":["安土"],"R147":["狩野","永徳"],"R148":["唐獅子","獅子","屏風"],"R149":["利休"],"R150":["出雲","阿国"],"R151":["南蛮"]};
  for(const [id,q,k] of expected){
    const card=cards.find(i=>i.id===id);assert.ok(card,id);
    assert.strictEqual(card.question,q,id+' 問題文');
    for(const term of [card.answer,...(keyParts[id]||[])])assert.ok(!q.includes(term),id+' 答え混入: '+term);
    assert.ok(!/[0-9０-９]/.test(q),id+' 算用数字');
    assert.ok(/(?:飛鳥|奈良|平安|鎌倉|室町|戦国|安土桃山)時代|織田信長と豊臣秀吉の時代|[一二三四五六七八九十百千]+年|十世紀|壬申の乱|承久の乱|元寇のあと|鎌倉幕府|室町幕府|南北朝|応仁の乱のあと/.test(q),id+' 時代の手がかり');
    assert.strictEqual(c.KARUTA_RUBY.kana(q),k,id+' ふりがな');
    assert.strictEqual(c.spokenJa(q),k,id+' 読み上げ');
  }
  const unchanged={items:DATA.items.map(i=>{const x={...beforeApproxYear(i)};if(ART_IMAGE_IDS.includes(i.id))x.img='';if(i.type==='HISTORY')delete x.question;return x;}),menus:DATA.menus};
  assert.strictEqual(require('crypto').createHash('sha256').update(JSON.stringify(unchanged)).digest('hex'),'05e13f2b9879557b6a5c03cac4bc83b68793af7af98b9c251ab697f338b93155');
});


test('教材 v41: 新規23枚の属性・読み・メニューと既存教材の完全保持', () => {
  const expected=[
  [
    "鉄砲伝来",
    "てっぽうでんらい",
    "1543",
    "戦国時代",
    "戦国時代に、種子島に来たポルトガル人が、火薬で弾を飛ばす武器を日本に伝えた出来事。",
    "せんごくじだいに、たねがしまにきたぽるとがるじんが、かやくでたまをとばすぶきをにほんにつたえたできごと。"
  ],
  [
    "フランシスコ・ザビエル",
    "ふらんしすこ・ざびえる",
    "1549",
    "戦国時代",
    "戦国時代に、鹿児島に来て、日本にキリスト教を伝えたイエズス会の宣教師。",
    "せんごくじだいに、かごしまにきて、にほんにきりすときょうをつたえたいえずすかいのせんきょうし。"
  ],
  [
    "織田信長",
    "おだのぶなが",
    "",
    "安土桃山時代",
    "安土桃山時代の初めに、足利義昭を京都から追い出し、室町幕府をほろぼした武将。",
    "あづちももやまじだいのはじめに、あしかがよしあきをきょうとからおいだし、むろまちばくふをほろぼしたぶしょう。"
  ],
  [
    "桶狭間の戦い",
    "おけはざまのたたかい",
    "1560",
    "戦国時代",
    "戦国時代に、織田信長が今川義元を破り、討ち取った戦い。",
    "せんごくじだいに、おだのぶなががいまがわよしもとをやぶり、うちとったたたかい。"
  ],
  [
    "長篠の戦い",
    "ながしののたたかい",
    "1575",
    "安土桃山時代",
    "安土桃山時代に、織田信長と徳川家康の連合軍が、多くの鉄砲を使って武田勝頼を破った戦い。",
    "あづちももやまじだいに、おだのぶながととくがわいえやすのれんごうぐんが、おおくのてっぽうをつかってたけだかつよりをやぶったたたかい。"
  ],
  [
    "楽市・楽座",
    "らくいち・らくざ",
    "",
    "安土桃山時代",
    "安土桃山時代に、織田信長が商工業者の特権をなくし、自由な商売を認めた政策。",
    "あづちももやまじだいに、おだのぶなががしょうこうぎょうしゃのとっけんをなくし、じゆうなしょうばいをみとめたせいさく。"
  ],
  [
    "本能寺の変",
    "ほんのうじのへん",
    "1582",
    "安土桃山時代",
    "安土桃山時代に、明智光秀が京都で織田信長を襲い、信長が自害した事件。",
    "あづちももやまじだいに、あけちみつひでがきょうとでおだのぶながをおそい、のぶなががじがいしたじけん。"
  ],
  [
    "豊臣秀吉",
    "とよとみひでよし",
    "1590",
    "安土桃山時代",
    "安土桃山時代に、織田信長のあとをつぎ、小田原の北条氏を倒して全国統一を成しとげた武将。",
    "あづちももやまじだいに、おだのぶながのあとをつぎ、おだわらのほうじょうしをたおしてぜんこくとういつをなしとげたぶしょう。"
  ],
  [
    "大阪城",
    "おおさかじょう",
    "1583",
    "安土桃山時代",
    "安土桃山時代に、豊臣秀吉が石山本願寺の跡に築き始め、政治の拠点とした城。",
    "あづちももやまじだいに、とよとみひでよしがいしやまほんがんじのあとにきずきはじめ、せいじのきょてんとしたしろ。"
  ],
  [
    "太閤検地",
    "たいこうけんち",
    "",
    "安土桃山時代",
    "安土桃山時代に、豊臣秀吉が田畑の面積や収穫量、耕す人を全国で調べた土地の調査。",
    "あづちももやまじだいに、とよとみひでよしがたはたのめんせきやしゅうかくりょう、たがやすひとをぜんこくでしらべたとちのちょうさ。"
  ],
  [
    "刀狩",
    "かたながり",
    "1588",
    "安土桃山時代",
    "安土桃山時代に、豊臣秀吉が一揆を防ぐため、農民から武器を取り上げた政策。",
    "あづちももやまじだいに、とよとみひでよしがいっきをふせぐため、のうみんからぶきをとりあげたせいさく。"
  ],
  [
    "バテレン追放令",
    "ばてれんついほうれい",
    "1587",
    "安土桃山時代",
    "安土桃山時代に、豊臣秀吉がキリスト教の宣教師に、日本から出ていくよう命じた法令。",
    "あづちももやまじだいに、とよとみひでよしがきりすときょうのせんきょうしに、にほんからでていくようめいじたほうれい。"
  ],
  [
    "関ヶ原の戦い",
    "せきがはらのたたかい",
    "1600",
    "安土桃山時代",
    "安土桃山時代に、徳川家康が率いる東軍が、石田三成らの西軍を破った戦い。",
    "あづちももやまじだいに、とくがわいえやすがひきいるとうぐんが、いしだみつなりらのせいぐんをやぶったたたかい。"
  ],
  [
    "南蛮貿易",
    "なんばんぼうえき",
    "",
    "安土桃山時代",
    "安土桃山時代に、日本がポルトガル人やスペイン人と行い、生糸などを輸入し、銀などを輸出した取引。",
    "あづちももやまじだいに、にほんがぽるとがるじんやすぺいんじんとおこない、きいとなどをゆにゅうし、ぎんなどをゆしゅつしたとりひき。"
  ],
  [
    "天正遣欧使節",
    "てんしょうけんおうしせつ",
    "1582",
    "安土桃山時代",
    "安土桃山時代に、九州のキリシタン大名がローマ教皇のもとへ送った、四人の少年を中心とする一行。",
    "あづちももやまじだいに、きゅうしゅうのきりしたんだいみょうがろーまきょうこうのもとへおくった、よにんのしょうねんをちゅうしんとするいっこう。"
  ],
  [
    "朝鮮出兵",
    "ちょうせんしゅっぺい",
    "",
    "安土桃山時代",
    "安土桃山時代に、豊臣秀吉が明を征服しようとして、その手前の半島へ二度にわたり軍を送った戦争。",
    "あづちももやまじだいに、とよとみひでよしがみんをせいふくしようとして、そのてまえのはんとうへにどにわたりぐんをおくったせんそう。"
  ],
  [
    "桃山文化",
    "ももやまぶんか",
    "",
    "安土桃山時代",
    "織田信長と豊臣秀吉の時代に、大名や豊かな商人の力を背景に栄えた、城や金びょうぶに代表される豪華な文化。",
    "おだのぶながととよとみひでよしのじだいに、だいみょうやゆたかなしょうにんのちからをはいけいにさかえた、しろやきんびょうぶにだいひょうされるごうかなぶんか。"
  ],
  [
    "安土城",
    "あづちじょう",
    "1576",
    "安土桃山時代",
    "織田信長と豊臣秀吉の時代に、信長が琵琶湖のほとりに築き始めた、大きな天守を持つ城。",
    "おだのぶながととよとみひでよしのじだいに、のぶなががびわこのほとりにきずきはじめた、おおきなてんしゅをもつしろ。"
  ],
  [
    "狩野永徳",
    "かのうえいとく",
    "",
    "安土桃山時代",
    "安土桃山時代に、織田信長や豊臣秀吉に仕え、唐獅子図屏風などの豪華な絵をえがいた画家。",
    "あづちももやまじだいに、おだのぶながやとよとみひでよしにつかえ、からじしずびょうぶなどのごうかなえをえがいたがか。"
  ],
  [
    "唐獅子図屏風",
    "からじしずびょうぶ",
    "",
    "安土桃山時代",
    "安土桃山時代に、狩野永徳が金色の背景に、二頭のたくましい想像上の動物をえがいた作品。",
    "あづちももやまじだいに、かのうえいとくがきんいろのはいけいに、にとうのたくましいそうぞうじょうのどうぶつをえがいたさくひん。"
  ],
  [
    "千利休",
    "せんのりきゅう",
    "",
    "安土桃山時代",
    "安土桃山時代に、豊臣秀吉に仕え、簡素な道具や茶室を使うわび茶を大成した人物。",
    "あづちももやまじだいに、とよとみひでよしにつかえ、かんそなどうぐやちゃしつをつかうわびちゃをたいせいしたじんぶつ。"
  ],
  [
    "出雲の阿国",
    "いずものおくに",
    "1603",
    "安土桃山時代",
    "安土桃山時代の終わりごろに、京都でかぶき踊りを演じ、歌舞伎の始まりをつくった女性。",
    "あづちももやまじだいのおわりごろに、きょうとでかぶきおどりをえんじ、かぶきのはじまりをつくったじょせい。"
  ],
  [
    "南蛮文化",
    "なんばんぶんか",
    "",
    "安土桃山時代",
    "安土桃山時代に、ポルトガル人やスペイン人との交流で伝わった、パンやカステラ、洋服などに見られる文化。",
    "あづちももやまじだいに、ぽるとがるじんやすぺいんじんとのこうりゅうでつたわった、ぱんやかすてら、ようふくなどにみられるぶんか。"
  ]
];
  const c={window:{},currentSubject:'history'};vm.createContext(c);
  run(c,fs.readFileSync(path.join(__dirname,'..','yomi.js'),'utf8'));c.KARUTA_RUBY=c.window.KARUTA_RUBY;
  run(c,section('const YOMI_FIX','/* 日本語の文を、'));
  const cards=DATA.items.filter(i=>/^R/.test(i.id)&&Number(i.id.slice(1))>=129);
  assert.strictEqual(cards.length,23);
  expected.forEach(([title,kana,year,era,question,qkana],j)=>{
    const card=cards[j];
    assert.deepStrictEqual(card,{id:'R'+(129+j),title,subtitle:'',type:'HISTORY',img:(NEW_IMAGE_IDS.includes(card.id)||ART_IMAGE_IDS.includes(card.id))?'images/'+card.id+'.jpg':'',answer:title,question,level:'',year:APPROX_YEARS[card.id] || (year?year+'年':''),sortKey:APPROX_YEARS[card.id]?.match(/^\d+/)[0] || year,era,region:'',group:j<7?'信長の時代':j<13?'豊臣政権':j<16?'外交・貿易':'桃山文化'});
    for(const [text,k] of [[title,kana],[question,qkana]]){
      assert.strictEqual(c.KARUTA_RUBY.kana(text),k,card.id+' ふりがな');
      assert.strictEqual(c.spokenJa(text),k,card.id+' 読み上げ');
    }
  });
  const menus=DATA.menus.filter(m=>m.menuId==='HIS_AZUCHI');
  assert.deepStrictEqual(menus,[{menuId:'HIS_AZUCHI',title:'歴史 安土桃山時代',gameMode:'karuta',note:'R129〜R151',cardIds:cards.map(i=>i.id),levels:[]}]);
  const old={items:DATA.items.filter(i=>!cards.includes(i)),menus:DATA.menus.filter(m=>m.menuId!=='HIS_AZUCHI')};
  const hash=x=>require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
  assert.strictEqual(hash({...old,items:old.items.map(beforeApproxYear).map(i=>ART_IMAGE_IDS.includes(i.id)?{...i,img:''}:i)}),'adc41d78f32a18ce9b4522b88bb3e8fa1dac55f944092531344d127dddac39c0');
  assert.strictEqual(hash(old.items.map(i=>[i.title,i.answer,i.question,i.era,i.group,i.region].map(s=>c.KARUTA_RUBY.split(s)))),'9e4a95e1d2234f0c8ec1bdca80fb53bfb45c3cbe00dfa1d084e881e0d8402966');
});


test('v46: 歴史137枚の出典・学習モード・ヒントシート・歴史以外の出典保持', () => {
  const ids=DATA.items.filter(i=>/^R/.test(i.id)).map(i=>i.id);
  const cr=fs.readFileSync(path.join(__dirname,'..','images','CREDITS.txt'),'utf8');
  const c={};vm.createContext(c);run(c,section('/* CORE-START','/* CORE-END */'));
  c.document={createElement:()=>({}),createTextNode:text=>({textContent:text})};
  run(c,section('function setImageCredit(', '/* ====== ヒントシート'));
  const hints=c.hintRows('history',ids,DATA.items),studies=c.studyRows('history',DATA.items);
  assert.strictEqual(ids.length,137);assert.strictEqual(hints.length,137);assert.strictEqual(studies.length,137);
  assert.strictEqual(cr.split(/\r?\n/).filter(l=>/^R\d{3}\.jpg/.test(l)).length,137);
  for(const id of ids){
    const card=DATA.items.find(i=>i.id===id);assert.strictEqual(card.img,'images/'+id+'.jpg');
    assert.strictEqual(cr.split(/\r?\n/).filter(l=>l===id+'.jpg  自作の図（利用者作成）').length,1,id);
    for(const credit of [c.imageCredit(card),hints.find(r=>r.id===id).credit,studies.find(r=>r.id===id).credit]){
      const el={children:[],appendChild(x){this.children.push(x);}};c.setImageCredit(el,credit);
      assert.strictEqual(el.hidden,false);assert.strictEqual(el.children.length,1);
      assert.strictEqual(el.children[0].textContent,'自作の図（利用者作成）');assert.ok(!el.children[0].href);
    }
  }
  const existing={id:'W001',credit:{text:'Original credit',url:'https://example.com/source'}};
  const el={children:[],appendChild(x){this.children.push(x);}};
  c.setImageCredit(el,c.imageCredit(existing));assert.strictEqual(el.children[0].href,existing.credit.url);
  assert.strictEqual(el.children[0].rel,'noopener noreferrer');
  c.setImageCredit(el,null);assert.strictEqual(el.hidden,true);assert.strictEqual(el.textContent,'');
});

test('自作の図72枚: カード・保存対象・出典表示・画像なし0枚・CRLF', () => {
  assert.strictEqual(ART_IMAGE_IDS.length,72);
  const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
  const cr=fs.readFileSync(path.join(__dirname,'..','images','CREDITS.txt'),'utf8');
  const c={};vm.createContext(c);run(c,section('/* CORE-START','/* CORE-END */'));
  c.document={createElement:()=>({}),createTextNode:text=>({textContent:text})};
  run(c,section('function setImageCredit(', '/* ====== ヒントシート'));
  const hints=c.hintRows('history',ART_IMAGE_IDS,DATA.items);
  const studies=c.studyRows('history',DATA.items).filter(r=>ART_IMAGE_IDS.includes(r.id));
  assert.strictEqual(hints.length,72);assert.strictEqual(studies.length,72);
  for(const id of ART_IMAGE_IDS){
    const card=DATA.items.find(i=>i.id===id);assert.strictEqual(card.img,'images/'+id+'.jpg');
    assert.strictEqual(sw.split("'"+card.img+"'").length-1,1,id);
    assert.strictEqual(cr.split(/\r?\n/).filter(l=>l===id+'.jpg  自作の図（利用者作成）').length,1,id);
    for(const credit of [c.imageCredit(card),hints.find(r=>r.id===id).credit,studies.find(r=>r.id===id).credit]){
      const el={children:[],appendChild(x){this.children.push(x);}};
      c.setImageCredit(el,credit);assert.strictEqual(el.hidden,false);
      assert.strictEqual(el.children.length,1);assert.strictEqual(el.children[0].textContent,'自作の図（利用者作成）');
      assert.ok(!el.children[0].href);
    }
  }
  assert.deepStrictEqual(DATA.items.filter(i=>/^R/.test(i.id)&&!i.img).map(i=>[i.id,i.title]),[]);
  const data=fs.readFileSync(path.join(__dirname,'..','data.js'),'utf8');
  assert.ok(data.includes('\r\n'));assert.ok(!/(?<!\r)\n/.test(data));
});


test('v45: 指定30枚の年・歴史の空年0枚・その他データ不変', () => {
  assert.strictEqual(Object.keys(APPROX_YEARS).length,30);
  for(const [id,year] of Object.entries(APPROX_YEARS)){
    const card=DATA.items.find(i=>i.id===id);
    assert.strictEqual(card.year,year,id);assert.strictEqual(card.sortKey,year.match(/^\d+/)[0],id);
  }
  assert.deepStrictEqual(DATA.items.filter(i=>i.type==='HISTORY'&&!i.year).map(i=>i.id),[]);
  assert.ok(DATA.items.filter(i=>i.type==='HISTORY').every(i=>!i.year.includes('世紀')));
  const previous={...DATA,items:DATA.items.map(beforeApproxYear)};
  assert.strictEqual(require('crypto').createHash('sha256').update(JSON.stringify(previous)).digest('hex'),'c20d8eede6055bdca0e78142fc04c57bf2c574dcc8359eaa29d81003854f863f');
});

test('v45: 年ごろの数値化・世紀の誤変換防止・学習画面の年表示', () => {
  const c=uiContext({clearStudyTimer(){},stopSpeak(){},setImageCredit(){},countDown(){},passStudy(){}});
  run(c,section('/* CORE-START','/* CORE-END */'));
  run(c,section('function parseYear(', 'function startSortGame('));
  for(const year of ['13世紀ごろ','14世紀ごろ','15世紀ごろ','16世紀ごろ',''])assert.ok(Number.isNaN(c.parseYear(year)));
  for(const [text,year] of [['1336〜1392年',1336],['1333年ごろ',1333],['1590年ごろ',1590],['701年',701],['紀元前300',-300]])assert.strictEqual(c.parseYear(text),year);
  const rows=c.studyRows('history',DATA.items);
  run(c,section('function revealStudy()', "$('#studyShow')"));
  for(const [id,year] of Object.entries(APPROX_YEARS)){
    const row=rows.find(r=>r.id===id);assert.strictEqual(row.year,year);
    c.studyMap=new Map([[id,row]]);c.studyQueue=[id];c.revealStudy();
    assert.ok(c.$('#studySub').textContent.startsWith(year+'　'),id);
  }
});

test('v45: 追加30枚は期間の開始年を含め昇順・降順に並ぶ', () => {
  const added=DATA.items.filter(i=>Object.hasOwn(APPROX_YEARS,i.id));
  for(let offset=0;offset<added.length;offset+=10){
  const items=added.slice(offset,offset+10);
  const c=gameContext(items,items.map(i=>i.id));c.$('#sortN').value=String(items.length);
  for(const asc of [true,false]){
    c.$('#sortAsc').checked=asc;c.startSortGame();
    const state=run(c,'sortState');assert.strictEqual(state.pool.length,items.length);
    const expected=items.slice().sort((a,b)=>(asc?1:-1)*(Number(a.sortKey)-Number(b.sortKey)));
    assert.deepStrictEqual(Array.from(state.correctOrder,i=>i.id),expected.map(i=>i.id));
    run(c,'sortState.pick=sortState.correctOrder.slice()');c.$('#sortCheck').onclick();
    assert.ok(c.$('#sortResult').innerHTML.includes('✅ 正解'));
    for(const item of items)assert.ok(c.$('#sortResult').innerHTML.includes(item.year),item.id);
    run(c,'sortState.pick.reverse()');c.$('#sortCheck').onclick();
    assert.ok(c.$('#sortResult').innerHTML.includes('❌ ちがう'));
  }
  }
});

(async()=>{
  try{
    const cached={cached:true},bad={ok:false,status:503},good={ok:true,clone(){return this;}};
    let response=bad,hit=cached,writes=0,timeout,finishWrite,life;
    const c={self:{addEventListener(){}},caches:{open:async()=>({match:async()=>hit,put:()=>new Promise(resolve=>{finishWrite=()=>{writes++;resolve();};})})},
      fetch:()=>Promise.resolve(response),setTimeout:fn=>{timeout=fn;}};
    vm.createContext(c);run(c,fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'));
    const event={waitUntil:p=>{life=p;}};
    assert.strictEqual(await c.networkFirst({},event),cached);await life;
    hit=null;assert.strictEqual(await c.networkFirst({},event),bad);await life;
    hit=cached;response=good;
    const pending=c.networkFirst({},event);
    while(!finishWrite) await Promise.resolve();
    timeout();assert.strictEqual(await pending,cached);assert.strictEqual(writes,0);
    finishWrite();await life;assert.strictEqual(writes,1);
    console.log('  ok  オフライン: 503のキャッシュ代替・キャッシュなし・タイムアウト後の保存');n++;
  }catch(e){process.exitCode=1;console.log('  NG  オフラインの応答と保存\n      '+e.stack);}
console.log(process.exitCode ? '\n失敗があります' : '\nすべて成功: ' + n + '件');
})();
