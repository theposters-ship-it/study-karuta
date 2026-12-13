/* 学習カルタ アプリ版: Apps Script の代わりに、端末の中（localStorage）へ保存する。
 * 画面側は今まで通り google.script.run.関数名() を呼ぶ。 */
(function(root){
  'use strict';
  function createBackend(storage, data, now){
    now = now || function(){ return new Date().toISOString(); };
    var P = 'karuta.';
    function load(k, d){
      var v;
      try{ v = storage.getItem(P + k); }catch(e){ throw new Error('この端末の保存領域を読めません（' + e.message + '）'); }
      if(!v) return d;
      try{ return JSON.parse(v); }catch(e){ return d; }
    }
    function save(k, v){
      try{ storage.setItem(P + k, JSON.stringify(v)); }
      catch(e){ throw new Error('保存できませんでした。端末の空き容量や、プライベートモードを確認してください（' + e.message + '）'); }
    }
    function log(kind, sid, id, menuId, memo){
      try{
        var l = load('logs', []); l.push([now(), kind || '', sid || '', id || '', menuId || '', memo || '']);
        if(l.length > 2000) l = l.slice(-2000);
        save('logs', l);
      }catch(e){ /* ログだけの失敗では、保存済みの操作を失敗にしない */ }
    }
    function clone(v){ return JSON.parse(JSON.stringify(v === undefined ? null : v)); }
    function loadHands(){
      var o = load('hands', {}), r = Object.create(null);
      Object.keys(o).forEach(function(k){ r[k] = o[k]; });
      return r;
    }
    var impl = {
      fetchItems: function(){ return data.items; },
      fetchMenus: function(){ return data.menus; },
      getQuick: function(){ return load('quick', []).map(String); },
      setQuick: function(ids){
        ids = Array.from(new Set((ids || []).map(String)));
        save('quick', ids); log('quick_set', '', ids.join(','), '', 'count=' + ids.length); return ids;
      },
      replaceQuickSubject: function(subjectIds, ids){
        // 保存直前の内容から、この教科の選択だけを置きかえる
        var mine = new Set((subjectIds || []).map(String));
        var keep = impl.getQuick().filter(function(id){ return !mine.has(id); });
        return impl.setQuick(keep.concat((ids || []).map(String).filter(function(id){ return mine.has(id); })));
      },
      addQuick: function(id){
        id = String(id || '').trim(); var cur = impl.getQuick();
        if(!id) return cur;
        if(cur.indexOf(id) < 0) cur.push(id);
        return impl.setQuick(cur);
      },
      addQuickMany: function(ids){                    // 保存されている最新の内容に、まとめて足す
        var cur = impl.getQuick();
        (ids || []).forEach(function(id){ id = String(id || '').trim(); if(id && cur.indexOf(id) < 0) cur.push(id); });
        return impl.setQuick(cur);
      },
      clearQuick: function(){ impl.setQuick([]); log('quick_clear', '', '', '', ''); return true; },
      applyMenuToQuick: function(menuId){
        var m = data.menus.filter(function(x){ return x.menuId === menuId; })[0];
        if(!m) throw new Error('メニューが見つかりません: ' + menuId);
        impl.setQuick(m.cardIds || []); log('menu_apply', '', '', menuId, 'count=' + (m.cardIds || []).length);
        return { menuId: m.menuId, title: m.title, count: (m.cardIds || []).length, gameMode: m.gameMode };
      },
      getHandsAll: function(){ return loadHands(); },
      addHand: function(sid, id){
        sid = String(sid || '').trim(); id = String(id || '').trim();
        if(!sid || !id) return false;
        var h = loadHands(); h[sid] = Array.isArray(h[sid]) ? h[sid] : [];
        if(h[sid].indexOf(id) < 0) h[sid].push(id);
        save('hands', h); log('hand_add', sid, id, '', ''); return true;
      },
      getLogsUrl: function(){
        var rows = [['ts','kind','sid','id','menuId','memo']].concat(load('logs', []));
        var csv = rows.map(function(r){ return r.map(function(c){ return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
        var url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
        setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
        return url;
      },
      getImageData: function(){ throw new Error('アプリ版では、まだ画像を取得できません'); }
    };
    return { call: function(name, args){
      if(!impl[name]) throw new Error('未対応の関数: ' + name);
      return clone(impl[name].apply(null, args));
    }, names: Object.keys(impl) };
  }
  function banner(win, text){
    try{
      var d = win.document, b = d.getElementById('storageBanner');
      if(!b){ b = d.createElement('div'); b.id = 'storageBanner'; b.setAttribute('role', 'alert');
        b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#fee2e2;color:#7f1d1d;border:2px solid #dc2626;border-radius:10px;padding:10px 12px;font-size:14px;';
        (d.body || d.documentElement).appendChild(b); }
      b.textContent = text;
    }catch(e){}
  }
  function memoryStorage(){ var m = {}; return { getItem: function(k){ return k in m ? m[k] : null; }, setItem: function(k, v){ m[k] = String(v); } }; }
  function install(win, storage, data){
    var memory = false;
    if(!storage){ try{ storage = win.localStorage; }catch(e){ storage = null; } }
    if(!storage){ storage = memoryStorage(); memory = true; }
    var be = createBackend(storage, data);
    if(memory) win.addEventListener('DOMContentLoaded', function(){ banner(win, 'この端末では保存できません。登録は、このページを閉じると消えます。'); });
    function runner(ok, ng){
      return new Proxy({}, { get: function(_, name){
        if(name === 'withSuccessHandler') return function(f){ return runner(f, ng); };
        if(name === 'withFailureHandler') return function(g){ return runner(ok, g); };
        return function(){
          var args = [].slice.call(arguments);
          setTimeout(function(){
            try{ var v = be.call(name, args); if(ok) ok(v); }
            catch(e){ if(ng) ng({ message: e.message }); else { console.error(e); banner(win, name + ' に失敗しました: ' + e.message); } }
          }, 0);
        };
      } });
    }
    win.google = { script: { run: runner(null, null) } };
  }
  if(typeof module !== 'undefined' && module.exports) module.exports = { createBackend: createBackend };
  else install(root, null, root.KARUTA_DATA);
})(typeof window !== 'undefined' ? window : this);
