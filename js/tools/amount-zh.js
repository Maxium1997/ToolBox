/* 金額轉國字大寫，可勾選會計寫法 */
TB.register('amount-zh', {
  UPPER:{ dig:['零','壹','貳','參','肆','伍','陸','柒','捌','玖'], unit:['','拾','佰','仟'] },
  LOWER:{ dig:['零','一','二','三','四','五','六','七','八','九'], unit:['','十','百','千'] },
  BIG:['','萬','億','兆'],

  // 整數字串轉中文，最多 16 位；set 為 UPPER 或 LOWER
  intToZh(s, set){
    set = set || this.UPPER;
    s = s.replace(/^0+/, '');
    if(!s) return '零';
    const groups = [];
    for(let i=s.length; i>0; i-=4) groups.unshift(s.slice(Math.max(0,i-4), i));
    let out = '', zero = false;
    groups.forEach((g, gi)=>{
      const d = g.padStart(4, '0');
      if(+d === 0){ if(out) zero = true; return; }
      for(let i=0;i<4;i++){
        const n = +d[i];
        if(n === 0){ if(out) zero = true; }
        else{
          if(zero){ out += '零'; zero = false; }
          out += set.dig[n] + set.unit[3-i];
        }
      }
      out += this.BIG[groups.length - 1 - gi];
    });
    // 小寫慣例：開頭的「一十」寫成「十」
    if(set === this.LOWER && out.startsWith('一十')) out = out.slice(1);
    return out;
  },

  // 解析輸入：可含逗號、空白、NT$、負號或會計括號
  parse(input){
    let raw = String(input).replace(/[,\s，]/g, '').replace(/^NT\$/i, '').replace(/^\$/, '');
    let neg = false;
    const paren = raw.match(/^\((.*)\)$/) || raw.match(/^（(.*)）$/);
    if(paren){ neg = true; raw = paren[1].replace(/^NT\$/i, ''); }
    if(raw.startsWith('-')){ neg = !neg; raw = raw.slice(1).replace(/^NT\$/i, ''); }
    if(!raw) return null;
    const m = raw.match(/^(\d+)(?:\.(\d{1,2}))?$/);
    if(!m) return { error:'請輸入正確的金額（整數或最多 2 位小數）。' };
    const int = m[1].replace(/^0+(?=\d)/, '');
    if(int.length > 16) return { error:'金額過大，最多支援到 9999 兆。' };
    const dec = m[2] || '';
    const isZero = !/[1-9]/.test(int + dec);
    return { neg: neg && !isZero, int, dec };
  },

  words(p, set, prefix){
    const dec = p.dec.padEnd(2, '0');
    const jiao = +dec[0], fen = +dec[1];
    const hasInt = /[1-9]/.test(p.int);
    let t = hasInt ? this.intToZh(p.int, set) + '元' : '';
    if(jiao === 0 && fen === 0) t = (hasInt ? t : '零元') + '整';
    else{
      if(jiao) t += set.dig[jiao] + '角';
      else if(hasInt) t += '零';
      if(fen) t += set.dig[fen] + '分'; else t += '整';
    }
    return (prefix ? '新臺幣' : '') + (p.neg ? '負' : '') + t;
  },

  // 舊介面：回傳 { ok, text }
  convert(input, prefix){
    const p = this.parse(input);
    if(!p) return { ok:false, text:'' };
    if(p.error) return { ok:false, text:p.error };
    return { ok:true, text:this.words(p, this.UPPER, prefix) };
  },

  // 會計數字：opts = { dec2, symbol, paren }
  accounting(p, opts){
    let n = p.int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const dec = opts.dec2 ? p.dec.padEnd(2, '0') : p.dec;
    if(dec) n += '.' + dec;
    if(opts.symbol) n = 'NT$' + n;
    if(p.neg) n = opts.paren ? `(${n})` : '-' + n;
    return n;
  },

  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div>
          <label>輸入金額（阿拉伯數字）</label>
          <input type="text" class="a-in mono" inputmode="decimal" placeholder="例如 1,234,500" autocomplete="off">
        </div>
        <div class="btn-row hint" style="gap:16px;">
          <label style="display:inline;margin:0;"><input type="checkbox" class="a-prefix" checked> 加上「新臺幣」</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="a-dec2"> 千分位加兩位小數</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="a-symbol"> 幣別符號 NT$</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="a-paren"> 負數用括號</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="a-lower"> 中文小寫數字</label>
        </div>
        <div class="result-box stack a-out"></div>
        <div class="hint">依公文與支票慣用寫法：用「參」而非「叁」，十位數寫「壹拾」，整數金額結尾加「整」。</div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const block = (label, text, big)=>`
      <div>
        <div class="result-label">${label}</div>
        <div class="btn-row" style="align-items:center;">
          <div class="${big ? 'result-big' : 'result-big mono'}" style="${big ? '' : 'font-size:18px;'}">${TB.esc(text)}</div>
          <button class="btn ghost sm" data-c="${TB.esc(text)}">複製</button>
        </div>
      </div>`;
    function update(){
      const out = $('.a-out');
      const p = self.parse($('.a-in').value);
      if(!p){ out.innerHTML = '<div class="result-big" style="color:var(--ink-faint);">—</div>'; return; }
      if(p.error){ out.innerHTML = `<div class="msg err">${TB.esc(p.error)}</div>`; return; }
      const prefix = $('.a-prefix').checked;
      let html = block('國字大寫', self.words(p, self.UPPER, prefix), true);
      if($('.a-lower').checked) html += block('中文小寫', self.words(p, self.LOWER, prefix), true);
      html += block('會計數字', self.accounting(p, { dec2:$('.a-dec2').checked, symbol:$('.a-symbol').checked, paren:$('.a-paren').checked }), false);
      out.innerHTML = html;
      out.querySelectorAll('button[data-c]').forEach(b=>b.onclick = ()=>TB.copy(b.dataset.c, b));
    }
    $('.a-in').addEventListener('input', update);
    el.querySelectorAll('input[type=checkbox]').forEach(c=>c.addEventListener('change', update));
    update();
  }
});
