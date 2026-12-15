/* Base64 編碼 / 解碼（UTF-8） */
TB.register('base64', {
  encode(text, urlSafe){
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for(let i=0;i<bytes.length;i+=0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i+0x8000));
    let out = btoa(bin);
    if(urlSafe) out = out.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    return out;
  },
  decode(b64){
    let s = b64.replace(/\s+/g,'').replace(/-/g,'+').replace(/_/g,'/');
    if(!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('invalid');
    s = s.replace(/=+$/,'');
    if(s.length % 4 === 1) throw new Error('invalid');
    while(s.length % 4) s += '=';
    const bin = atob(s);
    const bytes = Uint8Array.from(bin, c=>c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal:true }).decode(bytes);
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div>
          <label>輸入</label>
          <textarea class="mono b-in" placeholder="輸入文字，或貼上 Base64 字串"></textarea>
        </div>
        <div class="btn-row">
          <button class="btn b-enc">編碼 Encode</button>
          <button class="btn b-dec">解碼 Decode</button>
          <label class="hint" style="display:inline;margin:0 0 0 6px;"><input type="checkbox" class="b-url"> 編碼為 URL-safe 格式（- _ 取代 + /，不補 =）</label>
        </div>
        <div class="b-msg"></div>
        <div>
          <label>結果</label>
          <textarea class="mono b-out" readonly></textarea>
        </div>
        <div class="btn-row">
          <button class="btn ghost sm b-copy">複製結果</button>
          <button class="btn ghost sm b-swap">結果移到輸入</button>
          <button class="btn ghost sm b-clear">清除</button>
        </div>
        <div class="hint">文字以 UTF-8 處理，中文可正常互轉。解碼可接受一般與 URL-safe 兩種格式。</div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const msg = (t, c)=>{ $('.b-msg').innerHTML = t ? `<div class="msg ${c}">${TB.esc(t)}</div>` : ''; };
    $('.b-enc').onclick = ()=>{ msg(''); $('.b-out').value = self.encode($('.b-in').value, $('.b-url').checked); };
    $('.b-dec').onclick = ()=>{
      msg('');
      try{ $('.b-out').value = self.decode($('.b-in').value); }
      catch(e){ $('.b-out').value=''; msg('解碼失敗：不是有效的 Base64，或解出來的內容不是文字（可能是圖片等二進位檔）。', 'err'); }
    };
    $('.b-copy').onclick = e=>TB.copy($('.b-out').value, e.target);
    $('.b-swap').onclick = ()=>{ $('.b-in').value = $('.b-out').value; $('.b-out').value = ''; };
    $('.b-clear').onclick = ()=>{ $('.b-in').value=''; $('.b-out').value=''; msg(''); };
  }
});
