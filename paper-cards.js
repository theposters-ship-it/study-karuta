/* 紙カード。ページ割りは DOM に依存させずテストする。 */
(function(root){
  'use strict';
  function pages(cards){
    const out=[];
    for(let i=0;i<cards.length;i+=9){
      const front=Array.from({length:9},(_,n)=>cards[i+n] || null);
      const back=front.map((_,n)=>front[Math.floor(n/3)*3+2-n%3]);
      ['a-front','a-back','b-front','b-back'].forEach((kind,n)=>out.push({kind, slots:(n%2 ? back : front).slice()}));
    }
    return out;
  }
  function colour(card){ return card.category==='人物' ? '#7e22ce' : '#15803d'; }
  // Writer の行列をそのまま SVG にする。4 モジュールの余白は writer に含める。
  function qr(id, z){
    if(!z || !z.QRCodeWriter) throw new Error('QR部品（ZXing）が使えません。オフラインの保存状態を確認してください。');
    const payload='kg:'+id;
    const hints=new Map([[z.EncodeHintType.MARGIN,4]]);
    const matrix=new z.QRCodeWriter().encode(payload,z.BarcodeFormat.QR_CODE,0,0,hints);
    const w=matrix.getWidth(), h=matrix.getHeight(), scale=4;
    const pixels=new Uint8ClampedArray(w*h*scale*scale);
    let path='';
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const dark=matrix.get(x,y);
      if(dark) path+='M'+x+' '+y+'h1v1h-1z';
      for(let dy=0;dy<scale;dy++) for(let dx=0;dx<scale;dx++) pixels[(y*scale+dy)*w*scale+x*scale+dx]=dark ? 0 : 255;
    }
    const bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(pixels,w*scale,h*scale)));
    if(new z.QRCodeReader().decode(bitmap).getText()!==payload) throw new Error('QRの読み取り検証に失敗しました。');
    return {w,h,path};
  }
  const api={pages,colour,qr};
  if(typeof module!=='undefined' && module.exports){ module.exports=api; return; }
  root.PAPER_CARDS=api;
  const $=s=>document.querySelector(s), preview=$('#paperPreview');
  let ready=false, generation=0;
  const visible=()=>currentSubject==='history' && $('#app').style.display!=='none' && $('#tab-hint').style.display==='block' && !$('#paperPanel').hidden;
  function el(tag,cls,text){ const e=document.createElement(tag); e.className=cls||''; if(text!==undefined)e.textContent=text; return e; }
  function ruby(text,cls){
    const e=el('div',cls);
    KARUTA_RUBY.split(String(text||'')).forEach(([base,reading])=>{
      if(!reading){e.append(base);return;}
      const r=el('ruby'),rt=el('rt','',reading);r.append(base,rt);e.append(r);
    });
    return e;
  }
  function fit(){
    let ok=true;
    preview.querySelectorAll('.paper-fit').forEach(e=>{
      let size=Number(e.dataset.size); e.style.fontSize=size+'pt';
      while((e.scrollHeight>e.clientHeight || e.scrollWidth>e.clientWidth) && size>1){size-=0.25;e.style.fontSize=size+'pt';}
      if(e.scrollHeight>e.clientHeight || e.scrollWidth>e.clientWidth)ok=false;
    });
    return ok;
  }
  function fitted(text,cls,size){const e=ruby(text,'paper-fit '+cls);e.dataset.size=size;return e;}
  async function render(){
    const token=++generation;ready=false;$('#paperPrint').disabled=true;preview.replaceChildren();
    const chosen=new Set(quickInSubject());
    const cards=ITEMS.filter(c=>subjectOf(c)==='history' && ($('#paperScope').value==='all' || chosen.has(String(c.id))))
      .slice().sort((a,b)=>String(a.id).localeCompare(String(b.id),'ja',{numeric:true}));
    const sheets=pages(cards);
    $('#paperCount').textContent=cards.length+'枚の教材（A・B 各'+cards.length+'枚）／'+sheets.length+'ページ';
    $('#paperMsg').textContent=cards.length ? 'プレビューを準備しています…' : '「カードを選ぶ」で印を付けてください。';
    if(!cards.length)return;
    try{
      const codes=new Map(cards.map(c=>[c.id,qr(c.id,root.ZXing)]));
      sheets.forEach((page,index)=>{
        const sheet=el('section','paper-page');sheet.dataset.kind=page.kind;
        sheet.setAttribute('aria-label',(index+1)+'ページ '+page.kind);
        page.slots.forEach(c=>{
          const cell=el('div','paper-card '+page.kind);sheet.append(cell);
          if(!c)return;
          cell.dataset.id=c.id;
          if(page.kind.endsWith('front'))cell.style.setProperty('--paper-frame',colour(c));
          if(page.kind==='a-front'){
            cell.append(fitted(correctText('history',c),'paper-term',28));
            const code=codes.get(c.id),ns='http://www.w3.org/2000/svg';
            const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+code.w+' '+code.h);svg.classList.add('paper-qr');
            const bg=document.createElementNS(ns,'rect');bg.setAttribute('width',code.w);bg.setAttribute('height',code.h);bg.setAttribute('fill','white');
            const p=document.createElementNS(ns,'path');p.setAttribute('d',code.path);p.setAttribute('fill','black');svg.append(bg,p);cell.append(svg);
          }else if(page.kind==='a-back'){
            const info=fitted([c.year,c.group,c.era].filter(Boolean).join('\n'),'paper-info',22);cell.append(info);
          }else if(page.kind==='b-front'){
            if(c.img){
              // 教材のローカル画像だけを使い、外部サービスには送らない。
              if(!/^images\/[\w.-]+$/.test(c.img))throw new Error('ローカル画像ではないカードがあります。');
              const img=el('img','paper-image');img.alt='';img.src=c.img;cell.append(img);
              if(c.credit)cell.append(el('div','paper-credit',typeof c.credit==='string' ? c.credit : c.credit.text));
            }
          }else cell.append(fitted(c.question,'paper-question',20));
          cell.append(el('small','paper-id',c.id));
        });
        preview.append(sheet);
      });
      await Promise.all([...preview.querySelectorAll('img')].map(img=>img.decode()));
      if(document.fonts)await document.fonts.ready;
      if(token!==generation)return;
      if(!fit())throw new Error('文字が枠内に収まりません。印刷を中止しました。');
      ready=true;$('#paperPrint').disabled=false;
      $('#paperMsg').textContent='A4・縦・倍率100%（実際のサイズ）・両面「長辺とじ」。ヘッダーとフッターはオフにしてください。9枚ごとに A表 → A裏 → B表 → B裏です。';
    }catch(e){if(token===generation){preview.replaceChildren();$('#paperMsg').textContent='印刷できません：'+e.message;}}
  }
  $('#paperOpen').onclick=()=>{
    $('#paperPanel').hidden=!$('#paperPanel').hidden;
    $('#paperOpen').setAttribute('aria-expanded',String(!$('#paperPanel').hidden));
    $('#hintSheet').hidden=!$('#paperPanel').hidden;
    $('#hintPrint').hidden=!$('#paperPanel').hidden;
    if(!$('#paperPanel').hidden)render();
  };
  $('#paperScope').onchange=render;
  new MutationObserver(()=>{if(visible())render();}).observe($('#quickCount'),{childList:true,subtree:true,characterData:true});
  new MutationObserver(()=>{
    $('#paperOpen').hidden=currentSubject!=='history';$('#paperPanel').hidden=true;
    $('#hintSheet').hidden=false;$('#hintPrint').hidden=false;$('#paperOpen').setAttribute('aria-expanded','false');
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-subject']});
  $('#paperPrint').onclick=()=>{if(ready && fit())window.print();};
  window.addEventListener('beforeprint',()=>{
    const on=visible();document.documentElement.classList.toggle('paper-print',on);
    if(on){
      document.documentElement.classList.remove('hint-print');
      const valid=ready && fit();document.documentElement.classList.toggle('paper-blocked',!valid);
      if(!valid)$('#paperMsg').textContent='印刷できません。プレビューとQR部品の読み込みを確認してください。';
    }
  });
  window.addEventListener('afterprint',()=>document.documentElement.classList.remove('paper-print','paper-blocked'));
})(typeof window!=='undefined' ? window : globalThis);
