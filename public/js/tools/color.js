/* 顏色碼轉換：HEX、RGB、HSL 互轉 */
TB.register('color', {
  // 解析任一格式 → {r,g,b}（0-255）
  parse(s){
    s = String(s).trim().toLowerCase();
    let m;
    if((m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/))){
      let h = m[1]; if(h.length === 3) h = h.split('').map(c=>c+c).join('');
      return { r:parseInt(h.slice(0,2),16), g:parseInt(h.slice(2,4),16), b:parseInt(h.slice(4,6),16) };
    }
    if((m = s.match(/^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/)) || (m = s.match(/^(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})$/))){
      const [r,g,b] = [m[1],m[2],m[3]].map(Number);
      return (r<256 && g<256 && b<256) ? { r, g, b } : null;
    }
    if((m = s.match(/^hsla?\(\s*(-?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%/))){
      return this.hslToRgb(+m[1], +m[2], +m[3]);
    }
    return null;
  },
  hex({r,g,b}){ return '#' + [r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase(); },
  rgbToHsl({r,g,b}){
    r/=255; g/=255; b/=255;
    const max = Math.max(r,g,b), min = Math.min(r,g,b), l = (max+min)/2;
    let h = 0, s = 0;
    if(max !== min){
      const d = max - min;
      s = l > 0.5 ? d/(2-max-min) : d/(max+min);
      h = max === r ? (g-b)/d + (g<b?6:0) : max === g ? (b-r)/d + 2 : (r-g)/d + 4;
      h *= 60;
    }
    return { h:Math.round(h), s:Math.round(s*100), l:Math.round(l*100) };
  },
  hslToRgb(h, s, l){
    h = ((h % 360) + 360) % 360; s = Math.min(100, s) / 100; l = Math.min(100, l) / 100;
    const k = n=>(n + h/30) % 12, a = s * Math.min(l, 1-l);
    const f = n=>l - a * Math.max(-1, Math.min(k(n)-3, Math.min(9-k(n), 1)));
    return { r:Math.round(f(0)*255), g:Math.round(f(8)*255), b:Math.round(f(4)*255) };
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div class="row">
          <div><label>輸入任一格式：#5B8DEF、rgb(91,141,239)、hsl(220,82%,65%)</label><input type="text" class="mono co-in" value="#5B8DEF" autocomplete="off"></div>
          <div style="flex:0 0 auto;"><label>取色</label><input type="color" class="co-pick" value="#5b8def" style="width:64px;height:46px;border:none;background:none;cursor:pointer;"></div>
        </div>
        <div class="co-swatch" style="height:90px;border-radius:var(--radius-md);box-shadow:var(--shadow-md);"></div>
        <div class="result-box"><div class="kv co-out"></div></div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function show(rgb){
      const out = $('.co-out');
      if(!rgb){ out.innerHTML = '<span class="k" style="grid-column:1/-1;color:var(--danger);">無法辨識的顏色格式</span>'; return; }
      const hex = self.hex(rgb), hsl = self.rgbToHsl(rgb);
      const rows = [['HEX', hex], ['RGB', `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`], ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`]];
      out.innerHTML = rows.map(([k,v])=>`<span class="k">${k}</span><span class="v">${v}</span><button class="btn ghost sm" data-c="${v}">複製</button>`).join('');
      out.querySelectorAll('button[data-c]').forEach(b=>b.onclick=()=>TB.copy(b.dataset.c, b));
      $('.co-swatch').style.background = hex;
      $('.co-pick').value = hex.toLowerCase();
    }
    $('.co-in').addEventListener('input', ()=>show(self.parse($('.co-in').value)));
    $('.co-pick').addEventListener('input', ()=>{ $('.co-in').value = $('.co-pick').value.toUpperCase(); show(self.parse($('.co-pick').value)); });
    show(self.parse($('.co-in').value));
  }
});
