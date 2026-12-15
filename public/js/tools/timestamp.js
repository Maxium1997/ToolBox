/* Unix Timestamp 轉換 */
TB.register('timestamp', {
  WEEK:['日','一','二','三','四','五','六'],
  pad(n){ return String(n).padStart(2,'0'); },
  // 10 位以內視為秒，13 位視為毫秒
  parse(input){
    const s = String(input).trim();
    if(!/^-?\d+(\.\d+)?$/.test(s)) return null;
    const n = Number(s);
    const isMs = Math.abs(n) >= 1e11;
    const ms = isMs ? n : n * 1000;
    const d = new Date(ms);
    return isNaN(d) ? null : { d, unit: isMs ? '毫秒' : '秒' };
  },
  fmtLocal(d){
    return `${d.getFullYear()}-${this.pad(d.getMonth()+1)}-${this.pad(d.getDate())} ${this.pad(d.getHours())}:${this.pad(d.getMinutes())}:${this.pad(d.getSeconds())}`;
  },
  fmtUTC(d){
    return `${d.getUTCFullYear()}-${this.pad(d.getUTCMonth()+1)}-${this.pad(d.getUTCDate())} ${this.pad(d.getUTCHours())}:${this.pad(d.getUTCMinutes())}:${this.pad(d.getUTCSeconds())}`;
  },
  mount(el){
    const self = this;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '本機時區';
    el.innerHTML = `
      <div class="stack">
        <div class="result-box">
          <div class="result-label">現在</div>
          <div class="btn-row"><span class="result-big mono t-now-s" style="font-size:20px;"></span><button class="btn ghost sm t-copy-now">複製</button></div>
          <div class="hint t-now-ms"></div>
        </div>
        <div class="two-col">
          <div class="stack">
            <div>
              <label>時間戳記 → 日期</label>
              <input type="text" class="mono t-ts" inputmode="numeric" placeholder="例如 1797321424 或 1797321424000" autocomplete="off">
            </div>
            <div class="t-ts-out"></div>
          </div>
          <div class="stack">
            <div>
              <label>日期 → 時間戳記（${TB.esc(tz)}）</label>
              <input type="datetime-local" class="mono t-dt" step="1">
            </div>
            <div class="t-dt-out"></div>
          </div>
        </div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const line = (k, v)=>`<span class="k">${k}</span><span class="v">${TB.esc(v)}</span><button class="btn ghost sm" data-c="${TB.esc(v)}">複製</button>`;
    const bind = box=>box.querySelectorAll('button[data-c]').forEach(b=>b.onclick=()=>TB.copy(b.dataset.c, b));

    function tick(){
      const now = Date.now();
      $('.t-now-s').textContent = Math.floor(now/1000);
      $('.t-now-ms').textContent = `毫秒：${now}`;
    }
    tick(); setInterval(tick, 1000);
    $('.t-copy-now').onclick = e=>TB.copy($('.t-now-s').textContent, e.target);

    $('.t-ts').addEventListener('input', ()=>{
      const box = $('.t-ts-out'), v = $('.t-ts').value;
      if(!v.trim()){ box.innerHTML = ''; return; }
      const r = self.parse(v);
      if(!r){ box.innerHTML = '<div class="msg err">請輸入數字。</div>'; return; }
      const d = r.d;
      box.innerHTML = `<div class="hint" style="margin-bottom:6px;">判斷為「${r.unit}」</div><div class="kv">
        ${line(tz, self.fmtLocal(d) + `（星期${self.WEEK[d.getDay()]}）`)}
        ${line('UTC', self.fmtUTC(d))}
        ${line('ISO 8601', d.toISOString())}</div>`;
      bind(box);
    });
    $('.t-dt').addEventListener('input', ()=>{
      const box = $('.t-dt-out'), v = $('.t-dt').value;
      if(!v){ box.innerHTML = ''; return; }
      const d = new Date(v);
      if(isNaN(d)){ box.innerHTML = ''; return; }
      box.innerHTML = `<div class="kv">${line('秒', String(Math.floor(d.getTime()/1000)))}${line('毫秒', String(d.getTime()))}</div>`;
      bind(box);
    });
  }
});
