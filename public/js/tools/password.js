/* 隨機密碼產生器（使用瀏覽器的安全亂數，不會傳到任何地方） */
TB.register('password', {
  SETS:{ upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower:'abcdefghijklmnopqrstuvwxyz', digit:'0123456789', symbol:'!@#$%^&*()-_=+[]{};:,.?/' },
  AMBIG:/[Il1O0o]/g,
  // 不偏差的亂數 0..n-1
  rand(n){
    const lim = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
    do crypto.getRandomValues(a); while(a[0] >= lim);
    return a[0] % n;
  },
  make(len, opts){
    const sets = Object.keys(this.SETS).filter(k=>opts[k]).map(k=>opts.noAmbig ? this.SETS[k].replace(this.AMBIG,'') : this.SETS[k]);
    if(!sets.length) return '';
    const all = sets.join('');
    // 先確保每種勾選的字元至少一個，再補滿並打亂
    const chars = sets.map(s=>s[this.rand(s.length)]);
    while(chars.length < len) chars.push(all[this.rand(all.length)]);
    for(let i=chars.length-1; i>0; i--){ const j = this.rand(i+1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    return chars.slice(0, len).join('');
  },
  bits(len, opts){
    const n = Object.keys(this.SETS).filter(k=>opts[k]).reduce((s,k)=>s + (opts.noAmbig ? this.SETS[k].replace(this.AMBIG,'') : this.SETS[k]).length, 0);
    return n ? Math.round(len * Math.log2(n)) : 0;
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div class="row">
          <div style="flex:1;min-width:200px;"><label>長度：<b class="pw-lenv">16</b></label><input type="range" class="pw-len" min="6" max="64" value="16" style="width:100%;"></div>
          <div style="flex:0 0 140px;min-width:120px;"><label>數量</label><input type="number" class="mono pw-n" value="5" min="1" max="100"></div>
        </div>
        <div class="btn-row hint" style="gap:16px;">
          <label style="display:inline;margin:0;"><input type="checkbox" class="pw-upper" checked> 大寫 A-Z</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="pw-lower" checked> 小寫 a-z</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="pw-digit" checked> 數字 0-9</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="pw-symbol"> 符號 !@#$…</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="pw-ambig" checked> 排除易混淆字元（I l 1 O 0 o）</label>
        </div>
        <div class="btn-row"><button class="btn pw-gen">重新產生</button><span class="hint pw-bits"></span></div>
        <div class="result-box stack pw-out" style="gap:8px;"></div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function opts(){ return { upper:$('.pw-upper').checked, lower:$('.pw-lower').checked, digit:$('.pw-digit').checked, symbol:$('.pw-symbol').checked, noAmbig:$('.pw-ambig').checked }; }
    function gen(){
      const len = +$('.pw-len').value, o = opts();
      const n = Math.max(1, Math.min(100, parseInt($('.pw-n').value, 10) || 1));
      $('.pw-lenv').textContent = len;
      const bits = self.bits(len, o);
      if(!bits){ $('.pw-out').innerHTML = '<div class="msg err">請至少勾選一種字元。</div>'; $('.pw-bits').textContent = ''; return; }
      const level = bits >= 100 ? '非常強' : bits >= 75 ? '強' : bits >= 55 ? '中等' : '弱';
      $('.pw-bits').textContent = `強度：約 ${bits} 位元（${level}）`;
      $('.pw-out').innerHTML = Array.from({ length:n }, ()=>{
        const p = self.make(len, o);
        return `<div class="btn-row"><span class="mono" style="font-size:15px;font-weight:600;word-break:break-all;flex:1;">${TB.esc(p)}</span><button class="btn ghost sm" data-c="${TB.esc(p)}">複製</button></div>`;
      }).join('');
      $('.pw-out').querySelectorAll('button[data-c]').forEach(b=>b.onclick=()=>TB.copy(b.dataset.c, b));
    }
    el.querySelectorAll('input').forEach(i=>i.addEventListener('input', gen));
    $('.pw-gen').onclick = gen;
    gen();
  }
});
