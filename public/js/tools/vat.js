/* 營業稅計算（四捨五入到元） */
TB.register('vat', {
  calc(amount, ratePct, mode){
    const x = Number(amount), r = Number(ratePct);
    if(!isFinite(x) || x < 0 || !isFinite(r) || r < 0) return null;
    if(mode === 'net'){         // 輸入未稅
      const net = Math.round(x);
      const tax = Math.round(net * r / 100);
      return { net, tax, gross: net + tax };
    }else{                      // 輸入含稅
      const gross = Math.round(x);
      const net = Math.round(gross * 100 / (100 + r));
      return { net, tax: gross - net, gross };
    }
  },
  mount(el){
    const self = this;
    let mode = 'net';
    el.innerHTML = `
      <div class="stack">
        <div class="seg v-mode">
          <button class="active" data-m="net">輸入未稅金額</button>
          <button data-m="gross">輸入含稅金額</button>
        </div>
        <div class="row">
          <div>
            <label class="v-label">未稅金額</label>
            <input type="text" class="v-amt mono" inputmode="decimal" placeholder="例如 100000" autocomplete="off">
          </div>
          <div style="flex:0 0 140px;min-width:120px;">
            <label>稅率（%）</label>
            <input type="number" class="v-rate mono" value="5" min="0" step="0.1">
          </div>
        </div>
        <div class="result-box">
          <div class="kv v-out"></div>
        </div>
        <div class="hint">金額四捨五入到元。由含稅回推時，先算未稅金額（含稅 ÷ 1.05 四捨五入），稅額＝含稅－未稅，三個數字一定對得起來。</div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const fmt = n=>n.toLocaleString('zh-TW');
    function update(){
      const raw = $('.v-amt').value.replace(/[,\s，]/g,'');
      const r = raw === '' ? null : self.calc(raw, $('.v-rate').value, mode);
      const rows = [['未稅金額','net'],['營業稅額','tax'],['含稅金額','gross']];
      $('.v-out').innerHTML = rows.map(([k,key])=>`
        <span class="k">${k}</span>
        <span class="v">${r ? fmt(r[key]) : '—'}</span>
        <button class="btn ghost sm" data-key="${key}" ${r?'':'disabled'}>複製</button>`).join('');
      $('.v-out').querySelectorAll('button').forEach(b=>b.onclick = ()=>TB.copy(String(r[b.dataset.key]), b));
      if(raw !== '' && !r) $('.v-out').insertAdjacentHTML('beforeend', '<span class="k" style="grid-column:1/-1;color:var(--danger);">請輸入正確的數字</span>');
    }
    el.querySelectorAll('.v-mode button').forEach(b=>b.onclick = ()=>{
      el.querySelectorAll('.v-mode button').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      mode = b.dataset.m;
      $('.v-label').textContent = mode==='net' ? '未稅金額' : '含稅金額';
      update();
    });
    $('.v-amt').addEventListener('input', update);
    $('.v-rate').addEventListener('input', update);
    update();
  }
});
