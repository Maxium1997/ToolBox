/* URL 編碼 / 解碼 */
TB.register('url-codec', {
  encode(text, whole){ return whole ? encodeURI(text) : encodeURIComponent(text); },
  decode(text, plusAsSpace){
    if(plusAsSpace) text = text.replace(/\+/g, ' ');
    return decodeURIComponent(text);
  },
  // 批次：每行一筆；失敗的行輸出空白並回報行號，讓結果與輸入逐行對齊
  batch(text, fn){
    const lines = text.split(/\r\n|\r|\n/);
    const bad = [];
    const out = lines.map((l, i)=>{
      if(l === '') return '';
      try{ return fn(l); }catch(e){ bad.push(i+1); return ''; }
    });
    return { text: out.join('\n'), count: lines.filter(l=>l!=='').length, bad };
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div>
          <label>輸入</label>
          <textarea class="mono u-in" placeholder="貼上網址或文字；批次模式下每行一筆"></textarea>
        </div>
        <div class="btn-row">
          <button class="btn u-enc">編碼 Encode</button>
          <button class="btn u-dec">解碼 Decode</button>
          <span class="hint" style="margin-left:6px;">
            <label style="display:inline;"><input type="checkbox" class="u-batch" checked> 批次：每行一筆</label><br>
            <label style="display:inline;"><input type="checkbox" class="u-whole"> 完整網址模式（保留 : / ? &amp; = 等符號）</label><br>
            <label style="display:inline;"><input type="checkbox" class="u-plus" checked> 解碼時把 + 視為空白</label>
          </span>
        </div>
        <div class="u-msg"></div>
        <div>
          <label>結果</label>
          <textarea class="mono u-out" readonly></textarea>
        </div>
        <div class="btn-row">
          <button class="btn ghost sm u-copy">複製結果</button>
          <button class="btn ghost sm u-swap">結果移到輸入</button>
          <button class="btn ghost sm u-clear">清除</button>
        </div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const msg = (t, c)=>{ $('.u-msg').innerHTML = t ? `<div class="msg ${c}">${TB.esc(t)}</div>` : ''; };
    function run(fn, failMsg){
      msg('');
      const input = $('.u-in').value;
      if($('.u-batch').checked){
        const r = self.batch(input, fn);
        $('.u-out').value = r.text;
        if(r.bad.length) msg(`已處理 ${r.count} 行，其中第 ${r.bad.join('、')} 行${failMsg}`, 'err');
        else if(r.count > 1) msg(`已處理 ${r.count} 行。`, 'ok');
        return;
      }
      try{ $('.u-out').value = fn(input); }
      catch(e){ msg('無法處理：'+failMsg, 'err'); }
    }
    $('.u-enc').onclick = ()=>{ const w = $('.u-whole').checked; run(t=>self.encode(t, w), '含有無法編碼的字元。'); };
    $('.u-dec').onclick = ()=>{ const p = $('.u-plus').checked; run(t=>self.decode(t, p), '有不完整的 % 編碼，無法解碼。'); };
    $('.u-copy').onclick = e=>TB.copy($('.u-out').value, e.target);
    $('.u-swap').onclick = ()=>{ $('.u-in').value = $('.u-out').value; $('.u-out').value = ''; };
    $('.u-clear').onclick = ()=>{ $('.u-in').value = ''; $('.u-out').value = ''; msg(''); };
  }
});
