/* 單位換算：各類別以一個基準單位換算；溫度另外處理 */
TB.register('unit', {
  CATS:{
    area:{ name:'面積', units:[
      ['坪', 400/121], ['平方公尺', 1], ['公頃', 10000], ['甲', 2934*400/121], ['分（0.1 甲）', 293.4*400/121],
      ['平方公里', 1e6], ['平方英尺', 0.09290304], ['英畝', 4046.8564224] ]},
    length:{ name:'長度', units:[
      ['公尺', 1], ['公分', 0.01], ['公釐', 0.001], ['公里', 1000], ['台尺', 10/33], ['台寸', 1/33],
      ['英尺', 0.3048], ['英寸', 0.0254], ['碼', 0.9144], ['英里', 1609.344], ['海里', 1852] ]},
    weight:{ name:'重量', units:[
      ['公斤', 1], ['公克', 0.001], ['公噸', 1000], ['台斤', 0.6], ['台兩', 0.0375], ['錢', 0.00375],
      ['磅', 0.45359237], ['盎司', 0.028349523125] ]},
    volume:{ name:'容量', units:[
      ['公升', 1], ['毫升', 0.001], ['立方公尺', 1000], ['美制加侖', 3.785411784], ['英制加侖', 4.54609], ['美制液量盎司', 0.0295735295625] ]},
    temp:{ name:'溫度', units:[['攝氏 °C'], ['華氏 °F'], ['克氏 K']] },
  },
  convert(cat, value, fromIdx){
    const c = this.CATS[cat];
    if(cat === 'temp'){
      const C = fromIdx === 0 ? value : fromIdx === 1 ? (value - 32) * 5/9 : value - 273.15;
      return [C, C * 9/5 + 32, C + 273.15];
    }
    const base = value * c.units[fromIdx][1];
    return c.units.map(u=>base / u[1]);
  },
  fmt(n){
    if(!isFinite(n)) return '—';
    const a = Math.abs(n);
    if(a !== 0 && (a < 1e-6 || a >= 1e15)) return n.toExponential(6);
    return n.toLocaleString('en-US', { maximumFractionDigits: a < 1 ? 8 : 6 });
  },
  mount(el){
    const self = this;
    let cat = 'area';
    el.innerHTML = `
      <div class="stack">
        <div class="seg u-cats">${Object.entries(self.CATS).map(([k,c],i)=>`<button class="${i===0?'active':''}" data-c="${k}">${c.name}</button>`).join('')}</div>
        <div class="row">
          <div><label>數值</label><input type="text" class="mono u-val" inputmode="decimal" value="1" autocomplete="off"></div>
          <div style="flex:0 0 200px;min-width:160px;"><label>單位</label><select class="u-from"></select></div>
        </div>
        <div class="result-box"><div class="kv u-out"></div></div>
        <div class="hint u-note"></div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function fillUnits(){
      $('.u-from').innerHTML = self.CATS[cat].units.map((u,i)=>`<option value="${i}">${u[0]}</option>`).join('');
      $('.u-note').textContent = cat === 'area' ? '1 坪 = 400/121 平方公尺（約 3.3058）；1 甲 = 2,934 坪。' :
        cat === 'weight' ? '1 台斤 = 600 公克 = 16 台兩。' : cat === 'length' ? '1 台尺 = 10/33 公尺（約 30.3 公分）。' : '';
    }
    function update(){
      const raw = $('.u-val').value.replace(/[,\s]/g,'');
      const v = Number(raw), from = +$('.u-from').value;
      const out = $('.u-out');
      if(raw === '' || !isFinite(v)){ out.innerHTML = '<span class="k" style="grid-column:1/-1;">請輸入數字</span>'; return; }
      const res = self.convert(cat, v, from);
      out.innerHTML = self.CATS[cat].units.map((u,i)=>{
        const s = self.fmt(res[i]);
        return `<span class="k">${u[0]}</span><span class="v" style="${i===from?'color:var(--accent);':''}">${s}</span><button class="btn ghost sm" data-c="${s.replace(/,/g,'')}">複製</button>`;
      }).join('');
      out.querySelectorAll('button[data-c]').forEach(b=>b.onclick=()=>TB.copy(b.dataset.c, b));
    }
    el.querySelectorAll('.u-cats button').forEach(b=>b.onclick=()=>{
      el.querySelectorAll('.u-cats button').forEach(x=>x.classList.remove('active'));
      b.classList.add('active'); cat = b.dataset.c; fillUnits(); update();
    });
    $('.u-val').addEventListener('input', update);
    $('.u-from').addEventListener('change', update);
    fillUnits(); update();
  }
});
