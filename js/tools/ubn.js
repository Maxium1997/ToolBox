/* 統一編號驗證
   規則（財政部 112 年起適用新制，可相容舊統編）：
   8 碼各乘權數 1,2,1,2,1,2,4,1，乘積的十位數與個位數相加後加總，
   總和能被 5 整除即為正確（舊制為 10，能被 10 整除者也必能被 5 整除）。
   第 7 碼為 7 時，乘積 28 → 2+8=10，此位可取 1 或 0，任一能整除即正確。 */
TB.register('ubn', {
  W:[1,2,1,2,1,2,4,1],
  check(input){
    const s = String(input).replace(/\s/g,'');
    if(!/^\d{8}$/.test(s)) return { ok:false, error:'統一編號必須是 8 位數字。' };
    const steps = [];
    let sum = 0;
    for(let i=0;i<8;i++){
      const d = +s[i], p = d * this.W[i];
      const ds = Math.floor(p/10) + (p%10);
      steps.push({ d, w:this.W[i], p, ds });
      sum += ds;
    }
    let valid, note = '';
    if(s[6] === '7'){
      // 第 7 碼乘積 28，digit-sum 為 10，可取 1 或 0
      const sum1 = sum - 10 + 1, sum0 = sum - 10;
      valid = sum1 % 5 === 0 || sum0 % 5 === 0;
      note = `第 7 碼為 7，該位可取 1 或 0：總和為 ${sum1} 或 ${sum0}。`;
      steps[6].ds = '1 或 0';
      return { ok:true, valid, steps, sum:`${sum1} 或 ${sum0}`, note };
    }
    valid = sum % 5 === 0;
    return { ok:true, valid, steps, sum, note };
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div>
          <label>輸入統一編號</label>
          <input type="text" class="n-in mono" inputmode="numeric" maxlength="8" placeholder="8 位數字" autocomplete="off" style="font-size:20px;letter-spacing:4px;max-width:260px;">
        </div>
        <div class="n-out"></div>
        <div class="hint">只檢查號碼的檢查碼是否符合規則，不代表這家公司存在或仍在營業。要查公司資料請到經濟部商工登記公示資料查詢。驗證只在瀏覽器內計算，不會查詢任何資料庫。</div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function update(){
      const v = $('.n-in').value.replace(/\D/g,'');
      if($('.n-in').value !== v) $('.n-in').value = v;
      const out = $('.n-out');
      if(v.length === 0){ out.innerHTML = ''; return; }
      if(v.length < 8){ out.innerHTML = `<div class="msg info">還差 ${8-v.length} 碼</div>`; return; }
      const r = self.check(v);
      if(!r.ok){ out.innerHTML = `<div class="msg err">${TB.esc(r.error)}</div>`; return; }
      out.innerHTML = `
        <div class="msg ${r.valid?'ok':'err'}" style="font-size:14px;font-weight:600;">${r.valid ? '✓ 檢查碼正確' : '✕ 檢查碼不正確，請確認號碼是否輸入錯誤'}</div>
        <div class="result-box" style="margin-top:12px;overflow-x:auto;">
          <table class="mono" style="border-collapse:collapse;font-size:13px;text-align:center;width:100%;">
            <tr><td class="hint" style="text-align:left;padding:4px 8px;">號碼</td>${r.steps.map(x=>`<td style="padding:4px 8px;font-weight:700;">${x.d}</td>`).join('')}</tr>
            <tr><td class="hint" style="text-align:left;padding:4px 8px;">× 權數</td>${r.steps.map(x=>`<td style="padding:4px 8px;">${x.w}</td>`).join('')}</tr>
            <tr><td class="hint" style="text-align:left;padding:4px 8px;">乘積</td>${r.steps.map(x=>`<td style="padding:4px 8px;">${x.p}</td>`).join('')}</tr>
            <tr><td class="hint" style="text-align:left;padding:4px 8px;">位數相加</td>${r.steps.map(x=>`<td style="padding:4px 8px;">${x.ds}</td>`).join('')}</tr>
          </table>
          <div style="margin-top:10px;font-size:13px;">總和：<b class="mono">${r.sum}</b>　${r.valid?'能':'不能'}被 5 整除</div>
          ${r.note ? `<div class="hint" style="margin-top:4px;">${TB.esc(r.note)}</div>` : ''}
        </div>`;
    }
    $('.n-in').addEventListener('input', update);
  }
});
