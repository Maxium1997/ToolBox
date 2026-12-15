/* 民國 / 西元換算（民國元年 = 西元 1912 年） */
TB.register('roc-year', {
  WEEK:['日','一','二','三','四','五','六'],
  // 西元年 → 民國文字
  adToRoc(y){
    if(y >= 1912) return `民國 ${y-1911} 年`;
    return `民國前 ${1912-y} 年`;
  },
  // 民國年（可為負數代表民國前）→ 西元
  rocToAd(y, before){ return before ? 1912 - y : y + 1911; },
  validDate(y, m, d){
    const dt = new Date(Date.UTC(y, m-1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m-1 && dt.getUTCDate() === d;
  },
  // 解析民國日期字串：115/12/15、115-12-15、115.12.15、115年12月15日、1151215
  parseRoc(s){
    s = s.trim().replace(/^民國/, '').trim();
    let m = s.match(/^(\d{1,3})\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})\s*日?$/);
    if(!m){
      const c = s.match(/^(\d{2,3})(\d{2})(\d{2})$/);
      if(c) m = c;
    }
    if(!m) return null;
    const ry = +m[1], mo = +m[2], d = +m[3];
    if(ry < 1) return null;
    const y = ry + 1911;
    if(!this.validDate(y, mo, d)) return null;
    return { y, mo, d };
  },
  pad(n){ return String(n).padStart(2,'0'); },
  mount(el){
    const self = this;
    const now = new Date();
    const today = `${now.getFullYear()}-${self.pad(now.getMonth()+1)}-${self.pad(now.getDate())}`;
    el.innerHTML = `
      <div class="stack">
        <div class="result-box">
          <div class="result-label">今天</div>
          <div class="result-big" style="font-size:18px;">民國 ${now.getFullYear()-1911} 年 ${now.getMonth()+1} 月 ${now.getDate()} 日（星期${self.WEEK[now.getDay()]}）／西元 ${today}</div>
        </div>

        <h3 style="margin:8px 0 0;font-size:15px;">年份換算</h3>
        <div class="two-col">
          <div>
            <label>西元年 → 民國年</label>
            <input type="number" class="r-ad mono" placeholder="例如 2026">
            <div class="result-big r-ad-out" style="font-size:18px;margin-top:8px;">—</div>
          </div>
          <div>
            <label>民國年 → 西元年 <span class="hint">（<label style="display:inline;"><input type="checkbox" class="r-before"> 民國前</label>）</span></label>
            <input type="number" class="r-roc mono" placeholder="例如 115">
            <div class="result-big r-roc-out" style="font-size:18px;margin-top:8px;">—</div>
          </div>
        </div>

        <h3 style="margin:8px 0 0;font-size:15px;">日期換算</h3>
        <div class="two-col">
          <div>
            <label>西元日期 → 民國日期</label>
            <input type="date" class="r-date mono" value="${today}">
            <div class="r-date-out" style="margin-top:8px;"></div>
          </div>
          <div>
            <label>民國日期 → 西元日期</label>
            <input type="text" class="r-rdate mono" placeholder="115/12/15、115年12月15日、1151215">
            <div class="r-rdate-out" style="margin-top:8px;"></div>
          </div>
        </div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const line = (txt)=>`<div class="btn-row" style="margin-bottom:4px;"><span class="mono" style="font-weight:700;font-size:15px;">${TB.esc(txt)}</span><button class="btn ghost sm" data-c="${TB.esc(txt)}">複製</button></div>`;
    const bindCopy = box=>box.querySelectorAll('button[data-c]').forEach(b=>b.onclick=()=>TB.copy(b.dataset.c, b));

    $('.r-ad').addEventListener('input', e=>{
      const y = parseInt(e.target.value, 10);
      $('.r-ad-out').textContent = (y > 0 && y < 10000) ? self.adToRoc(y) : '—';
    });
    const rocYear = ()=>{
      const y = parseInt($('.r-roc').value, 10);
      $('.r-roc-out').textContent = y > 0 ? `西元 ${self.rocToAd(y, $('.r-before').checked)} 年` : '—';
    };
    $('.r-roc').addEventListener('input', rocYear);
    $('.r-before').addEventListener('change', rocYear);

    function dateOut(){
      const v = $('.r-date').value, box = $('.r-date-out');
      if(!v){ box.innerHTML = ''; return; }
      const [y, m, d] = v.split('-').map(Number);
      if(y < 1912){ box.innerHTML = `<div class="msg info">民國前 ${1912-y} 年 ${m} 月 ${d} 日</div>`; return; }
      const ry = y - 1911;
      const wd = self.WEEK[new Date(y, m-1, d).getDay()];
      box.innerHTML = line(`民國${ry}年${m}月${d}日`) + line(`${ry}/${self.pad(m)}/${self.pad(d)}`) + line(`${String(ry).padStart(3,'0')}${self.pad(m)}${self.pad(d)}`) + `<div class="hint">星期${wd}</div>`;
      bindCopy(box);
    }
    function rdateOut(){
      const v = $('.r-rdate').value, box = $('.r-rdate-out');
      if(!v.trim()){ box.innerHTML = ''; return; }
      const r = self.parseRoc(v);
      if(!r){ box.innerHTML = '<div class="msg err">無法辨識，或日期不存在（例如 2 月 30 日）。</div>'; return; }
      const wd = self.WEEK[new Date(r.y, r.mo-1, r.d).getDay()];
      box.innerHTML = line(`${r.y}-${self.pad(r.mo)}-${self.pad(r.d)}`) + line(`${r.y}年${r.mo}月${r.d}日`) + `<div class="hint">星期${wd}</div>`;
      bindCopy(box);
    }
    $('.r-date').addEventListener('input', dateOut);
    $('.r-rdate').addEventListener('input', rdateOut);
    dateOut();
  }
});
