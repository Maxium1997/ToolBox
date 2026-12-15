/* 日期計算：相差天數、加減天數（以日曆天計算，不扣假日） */
TB.register('date-calc', {
  WEEK:['日','一','二','三','四','五','六'],
  pad(n){ return String(n).padStart(2,'0'); },
  // 'YYYY-MM-DD' → UTC 毫秒（避免時區與日光節約影響天數）
  utc(s){ const [y,m,d] = s.split('-').map(Number); return Date.UTC(y, m-1, d); },
  fmt(ms){ const d = new Date(ms); return `${d.getUTCFullYear()}-${this.pad(d.getUTCMonth()+1)}-${this.pad(d.getUTCDate())}`; },
  roc(ms){ const d = new Date(ms); const y = d.getUTCFullYear() - 1911; return y > 0 ? `民國${y}年${d.getUTCMonth()+1}月${d.getUTCDate()}日` : ''; },
  week(ms){ return this.WEEK[new Date(ms).getUTCDay()]; },
  diff(a, b){ return Math.round((this.utc(b) - this.utc(a)) / 86400000); },
  // 相差幾年幾月幾天：先加整月（遇月底取當月最後一天），剩下的算天數
  ymd(a, b){
    let sign = 1;
    if(this.utc(b) < this.utc(a)){ [a, b] = [b, a]; sign = -1; }
    const [y1,m1,d1] = a.split('-').map(Number), [y2,m2,d2] = b.split('-').map(Number);
    const anchor = months=>{
      const y = y1 + Math.floor((m1 - 1 + months) / 12), m = (m1 - 1 + months) % 12;
      const last = new Date(Date.UTC(y, m+1, 0)).getUTCDate();
      return Date.UTC(y, m, Math.min(d1, last));
    };
    let months = (y2 - y1) * 12 + (m2 - m1);
    if(anchor(months) > this.utc(b)) months--;
    const d = Math.round((this.utc(b) - anchor(months)) / 86400000);
    return { y:Math.floor(months/12), m:months%12, d, sign };
  },
  add(s, n){ return this.fmt(this.utc(s) + n * 86400000); },
  mount(el){
    const self = this;
    const now = new Date();
    const today = `${now.getFullYear()}-${self.pad(now.getMonth()+1)}-${self.pad(now.getDate())}`;
    el.innerHTML = `
      <div class="stack">
        <h3 style="margin:0;font-size:15px;">兩個日期相差幾天</h3>
        <div class="row">
          <div><label>開始日期</label><input type="date" class="c-a mono" value="${today}"></div>
          <div><label>結束日期</label><input type="date" class="c-b mono"></div>
        </div>
        <label class="hint" style="display:inline;margin:0;"><input type="checkbox" class="c-incl"> 頭尾都算（開始日也算 1 天）</label>
        <div class="result-box c-diff-out"><div class="result-big" style="color:var(--ink-faint);">—</div></div>

        <h3 style="margin:12px 0 0;font-size:15px;">某天加減天數</h3>
        <div class="row">
          <div><label>起算日期</label><input type="date" class="c-s mono" value="${today}"></div>
          <div style="flex:0 0 150px;min-width:130px;"><label>天數（負數為往前）</label><input type="number" class="c-n mono" placeholder="例如 90"></div>
        </div>
        <div class="result-box c-add-out"><div class="result-big" style="color:var(--ink-faint);">—</div></div>
        <div class="hint">以日曆天計算，週末與假日都算在內。</div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function diffOut(){
      const a = $('.c-a').value, b = $('.c-b').value, box = $('.c-diff-out');
      if(!a || !b){ box.innerHTML = '<div class="result-big" style="color:var(--ink-faint);">—</div>'; return; }
      let n = self.diff(a, b);
      if($('.c-incl').checked) n += n >= 0 ? 1 : -1;
      const r = self.ymd(a, b);
      const abs = Math.abs(n);
      box.innerHTML = `
        <div class="result-label">${n < 0 ? '結束日期在開始日期之前' : '相差'}</div>
        <div class="btn-row"><span class="result-big">${abs.toLocaleString()} 天</span><button class="btn ghost sm" data-c="${abs}">複製</button></div>
        <div class="hint" style="margin-top:6px;">約 ${Math.floor(abs/7)} 週又 ${abs%7} 天　／　${r.y} 年 ${r.m} 個月 ${r.d} 天${$('.c-incl').checked ? '（未含頭尾加 1）' : ''}</div>`;
      box.querySelector('button').onclick = e=>TB.copy(e.target.dataset.c, e.target);
    }
    function addOut(){
      const s = $('.c-s').value, n = parseInt($('.c-n').value, 10), box = $('.c-add-out');
      if(!s || isNaN(n)){ box.innerHTML = '<div class="result-big" style="color:var(--ink-faint);">—</div>'; return; }
      const r = self.add(s, n), ms = self.utc(r);
      box.innerHTML = `
        <div class="result-label">${s} ${n >= 0 ? '加' : '減'} ${Math.abs(n)} 天</div>
        <div class="btn-row"><span class="result-big">${r}（星期${self.week(ms)}）</span><button class="btn ghost sm" data-c="${r}">複製</button></div>
        <div class="hint" style="margin-top:6px;">${self.roc(ms)}</div>`;
      box.querySelector('button').onclick = e=>TB.copy(e.target.dataset.c, e.target);
    }
    ['.c-a','.c-b','.c-incl'].forEach(s=>$(s).addEventListener('input', diffOut));
    $('.c-incl').addEventListener('change', diffOut);
    ['.c-s','.c-n'].forEach(s=>$(s).addEventListener('input', addOut));
  }
});
