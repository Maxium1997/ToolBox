/* 簡繁轉換（OpenCC 字典，自行提供，打開此工具時才載入） */
TB.register('zh-convert', {
  MODES:{
    'cn-twp':{ from:'cn', to:'twp', label:'簡體 → 繁體（臺灣用語）' },
    'cn-tw': { from:'cn', to:'tw',  label:'簡體 → 繁體（只轉字）' },
    'twp-cn':{ from:'twp', to:'cn', label:'繁體 → 簡體（大陸用語）' },
    'tw-cn': { from:'tw', to:'cn',  label:'繁體 → 簡體（只轉字）' },
  },
  mount(el){
    const self = this;
    const conv = {};
    el.innerHTML = `
      <div class="stack">
        <select class="z-mode" style="max-width:320px;">
          ${Object.entries(self.MODES).map(([k,m])=>`<option value="${k}">${m.label}</option>`).join('')}
        </select>
        <div class="two-col">
          <div><label>輸入</label><textarea class="z-in" style="min-height:220px;" placeholder="貼上要轉換的文字"></textarea></div>
          <div><label>結果</label><textarea class="z-out" style="min-height:220px;" readonly></textarea></div>
        </div>
        <div class="btn-row">
          <button class="btn ghost sm z-copy">複製結果</button>
          <button class="btn ghost sm z-swap">結果移到輸入</button>
          <button class="btn ghost sm z-clear">清除</button>
          <span class="hint z-status">字典載入中…</span>
        </div>
        <div class="hint">「臺灣用語」會一併轉換常見詞彙，例如 软件 → 軟體、鼠标 → 滑鼠；「只轉字」則只換字形。轉換結果建議再人工確認。</div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const ready = TB.loadScript('assets/vendor/opencc-full.js').then(()=>{ $('.z-status').textContent = ''; });
    async function run(){
      await ready;
      const k = $('.z-mode').value, m = self.MODES[k];
      if(!conv[k]) conv[k] = OpenCC.Converter({ from:m.from, to:m.to });
      $('.z-out').value = conv[k]($('.z-in').value);
    }
    $('.z-in').addEventListener('input', run);
    $('.z-mode').addEventListener('change', run);
    $('.z-copy').onclick = e=>TB.copy($('.z-out').value, e.target);
    $('.z-swap').onclick = ()=>{ $('.z-in').value = $('.z-out').value; run(); };
    $('.z-clear').onclick = ()=>{ $('.z-in').value=''; $('.z-out').value=''; };
  }
});
