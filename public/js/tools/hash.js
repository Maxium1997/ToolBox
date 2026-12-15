/* Hash 計算：MD5（spark-md5）、SHA-1 / SHA-256 / SHA-512（瀏覽器內建 Web Crypto） */
TB.register('hash', {
  ALGOS:['MD5','SHA-1','SHA-256','SHA-512'],
  MAX_FILE: 500 * 1024 * 1024,
  hex(buf){ return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join(''); },
  async digest(bytes){
    const out = {};
    out['MD5'] = SparkMD5.ArrayBuffer.hash(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    for(const a of ['SHA-1','SHA-256','SHA-512']) out[a] = this.hex(await crypto.subtle.digest(a, bytes));
    return out;
  },
  mount(el){
    const self = this;
    let mode = 'text', last = null;
    el.innerHTML = `
      <div class="stack">
        <div class="seg h-mode">
          <button class="active" data-m="text">文字</button>
          <button data-m="file">檔案</button>
          <button data-m="batch">批次</button>
        </div>
        <div class="stack h-single">
        <div class="h-text">
          <label>輸入文字（以 UTF-8 計算）</label>
          <textarea class="mono h-in" placeholder="輸入要計算的文字"></textarea>
        </div>
        <div class="h-file hidden">
          <label class="drop-zone h-drop">
            <input type="file" class="h-fileinput" hidden>
            <span class="drop-title">拖曳檔案到這裡，或點擊選擇檔案（檔案只在你的瀏覽器內讀取，不會上傳）</span>
          </label>
        </div>
        <div>
          <label>比對用（選填）：貼上對方提供的雜湊值</label>
          <input type="text" class="mono h-expect" placeholder="例如下載頁面上的 SHA-256 值" autocomplete="off">
        </div>
        <label class="hint" style="display:inline;margin:0;"><input type="checkbox" class="h-upper"> 大寫顯示</label>
        <div class="h-msg"></div>
        <div class="result-box"><div class="kv h-out"></div></div>
        </div>
        <div class="stack h-batch hidden">
          <div class="result-box stack">
            <label class="drop-zone hb-drop">
              <input type="file" class="hb-input" multiple hidden>
              <span class="drop-title hb-title">拖曳多個檔案到這裡，或點擊選擇檔案（只在瀏覽器內讀取，不會上傳）</span>
            </label>
            <div>
              <label>演算法（最多選 2 項）</label>
              <div class="btn-row hint hb-algos" style="gap:16px;">
                ${self.ALGOS.map(a=>`<label style="display:inline;margin:0;"><input type="checkbox" value="${a}" ${a==='SHA-256'?'checked':''}> ${a}</label>`).join('')}
              </div>
            </div>
            <div class="btn-row">
              <button class="btn hb-run" disabled>開始計算</button>
              <button class="btn ghost sm hb-clear">清除</button>
              <span class="hint hb-count"></span>
            </div>
          </div>
          <div class="result-box hb-status hidden"></div>
          <div class="hb-result hidden stack">
            <div class="result-box scroll-x" style="padding:8px;"><table class="data-table hb-table" style="--w:none;"></table></div>
            <div class="btn-row">
              <button class="btn hb-xlsx">匯出 Excel</button>
              <label class="hint" style="display:inline;margin:0;"><input type="checkbox" class="hb-upper"> 大寫顯示</label>
              <span class="hint hb-dupe"></span>
            </div>
          </div>
        </div>
      </div>`;
    const $ = s=>el.querySelector(s);

    function render(){
      const out = $('.h-out');
      if(!last){ out.innerHTML = self.ALGOS.map(a=>`<span class="k">${a}</span><span class="v">—</span><span></span>`).join(''); return; }
      const up = $('.h-upper').checked;
      const expect = $('.h-expect').value.trim().toLowerCase();
      out.innerHTML = self.ALGOS.map(a=>{
        const v = up ? last[a].toUpperCase() : last[a];
        const hit = expect && last[a] === expect;
        return `<span class="k">${a}</span><span class="v" style="${hit?'color:var(--ok);':''}">${v}${hit?'　✓ 相符':''}</span><button class="btn ghost sm" data-c="${v}">複製</button>`;
      }).join('');
      out.querySelectorAll('button[data-c]').forEach(b=>b.onclick=()=>TB.copy(b.dataset.c, b));
      const msg = $('.h-msg');
      if(!expect) msg.innerHTML = '';
      else if(self.ALGOS.some(a=>last[a] === expect)) msg.innerHTML = '<div class="msg ok">✓ 與比對值相符</div>';
      else msg.innerHTML = '<div class="msg err">✕ 與比對值不相符</div>';
    }

    const ready = TB.loadScript('assets/vendor/spark-md5.min.js');
    async function fromText(){
      await ready;
      const t = $('.h-in').value;
      last = t === '' ? null : await self.digest(new TextEncoder().encode(t));
      render();
    }
    async function fromFile(f){
      if(!f) return;
      if(f.size > self.MAX_FILE){ $('.h-msg').innerHTML = '<div class="msg err">檔案超過 500 MB，無法在瀏覽器內計算。</div>'; return; }
      $('.h-drop .drop-title').textContent = `計算中：${f.name}`;
      await ready;
      last = await self.digest(new Uint8Array(await f.arrayBuffer()));
      $('.h-drop .drop-title').textContent = `${f.name}（${f.size.toLocaleString()} bytes）— 點擊可換檔案`;
      render();
    }

    el.querySelectorAll('.h-mode button').forEach(b=>b.onclick = ()=>{
      el.querySelectorAll('.h-mode button').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      mode = b.dataset.m;
      $('.h-single').classList.toggle('hidden', mode==='batch');
      $('.h-batch').classList.toggle('hidden', mode!=='batch');
      $('.h-text').classList.toggle('hidden', mode!=='text');
      $('.h-file').classList.toggle('hidden', mode!=='file');
      if(mode==='batch') return;
      last = null; $('.h-msg').innerHTML = '';
      if(mode==='text') fromText(); else render();
    });
    $('.h-in').addEventListener('input', fromText);
    $('.h-expect').addEventListener('input', render);
    $('.h-upper').addEventListener('change', render);
    const drop = $('.h-drop');
    $('.h-fileinput').addEventListener('change', e=>{ fromFile(e.target.files[0]); e.target.value=''; });
    ['dragenter','dragover'].forEach(t=>drop.addEventListener(t, e=>{ e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave','drop'].forEach(t=>drop.addEventListener(t, e=>{ e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e=>fromFile(e.dataTransfer.files[0]));

    /* ---------- 批次 ---------- */
    let files = [], results = [], running = false;
    const algos = ()=>[...el.querySelectorAll('.hb-algos input:checked')].map(i=>i.value);
    function syncAlgos(){
      const n = algos().length;
      el.querySelectorAll('.hb-algos input').forEach(i=>{ i.disabled = !i.checked && n >= 2; });
      $('.hb-run').disabled = running || !files.length || !n;
    }
    function setFiles(list){
      files = [...list];
      $('.hb-title').textContent = files.length ? `已選 ${files.length} 個檔案，點擊或拖曳可重新選擇` : '拖曳多個檔案到這裡，或點擊選擇檔案（只在瀏覽器內讀取，不會上傳）';
      const total = files.reduce((s,f)=>s+f.size, 0);
      const size = total >= 1048576 ? (total/1048576).toFixed(1) + ' MB' : total >= 1024 ? (total/1024).toFixed(1) + ' KB' : total + ' bytes';
      $('.hb-count').textContent = files.length ? `共 ${files.length} 個檔案，${size}` : '';
      syncAlgos();
    }
    // 依值分組上色：同一欄中出現 2 次以上的值給同一個底色。
    // 各欄共用一組顏色序列（隨機起點、黃金角間隔），同一批檔案在不同欄位會是同一個顏色
    function buildColors(cols){
      const out = {}, byRows = {};
      let hue = Math.random() * 360;
      cols.forEach(c=>{
        const groups = {};
        results.forEach((r,i)=>{ if(r.ok) (groups[r.hash[c]] = groups[r.hash[c]] || []).push(i); });
        out[c] = {};
        Object.entries(groups).filter(([,rows])=>rows.length > 1).forEach(([v, rows])=>{
          const key = rows.join(',');
          if(!byRows[key]){ byRows[key] = `hsla(${Math.round(hue)}, 75%, 70%, 0.45)`; hue = (hue + 137.5) % 360; }
          out[c][v] = byRows[key];
        });
      });
      return out;
    }
    let colors = {};
    function renderResult(){
      const cols = results.cols;
      const up = $('.hb-upper').checked;
      const ok = results.filter(r=>r.ok);
      if(!ok.length){ $('.hb-result').classList.add('hidden'); return; }
      $('.hb-table').innerHTML = `<tr><th>檔名</th>${cols.map(c=>`<th>${c}</th>`).join('')}</tr>` + ok.map(r=>`<tr><td title="${TB.esc(r.name)}">${TB.esc(r.name)}</td>${
        cols.map(c=>{ const v = r.hash[c], bg = colors[c][v]; return `<td class="mono" style="${bg?`background:${bg};`:''}">${up ? v.toUpperCase() : v}</td>`; }).join('')}</tr>`).join('');
      const dupes = cols.reduce((s,c)=>s + Object.keys(colors[c]).length, 0);
      $('.hb-dupe').textContent = dupes ? '底色相同的格子代表雜湊值相同' : '沒有相同的雜湊值';
      $('.hb-result').classList.remove('hidden');
    }
    async function runBatch(){
      const cols = algos();
      if(!files.length || !cols.length || running) return;
      running = true; syncAlgos();
      await ready;
      results = []; results.cols = cols;
      const status = $('.hb-status');
      status.classList.remove('hidden');
      const rows = [];
      const draw = done=>{
        const fail = results.filter(r=>!r.ok).length;
        status.innerHTML = `<div class="result-label">${done ? `處理完成：成功 ${results.length - fail} 個、失敗 ${fail} 個` : `處理中… ${results.length} / ${files.length}`}</div>
          <div class="stack" style="gap:4px;max-height:220px;overflow:auto;font-size:13px;">${rows.join('')}</div>`;
      };
      draw(false);
      for(const f of files){
        let r;
        try{
          if(f.size > self.MAX_FILE) throw new Error('檔案超過 500 MB');
          const bytes = new Uint8Array(await f.arrayBuffer());
          const hash = {};
          for(const c of cols){
            hash[c] = c === 'MD5' ? SparkMD5.ArrayBuffer.hash(bytes.buffer) : self.hex(await crypto.subtle.digest(c, bytes));
          }
          r = { name:f.name, size:f.size, ok:true, hash };
          rows.push(`<div><span style="color:var(--ok);">✓ 成功</span>　${TB.esc(f.name)}</div>`);
        }catch(e){
          r = { name:f.name, size:f.size, ok:false, error:e.message || '無法讀取檔案' };
          rows.push(`<div><span style="color:var(--danger);">✕ 失敗</span>　${TB.esc(f.name)}　<span class="hint">${TB.esc(r.error)}</span></div>`);
        }
        results.push(r);
        draw(false);
      }
      draw(true);
      colors = buildColors(cols);
      renderResult();
      running = false; syncAlgos();
    }
    const bdrop = $('.hb-drop');
    $('.hb-input').addEventListener('change', e=>{ setFiles(e.target.files); e.target.value=''; });
    ['dragenter','dragover'].forEach(t=>bdrop.addEventListener(t, e=>{ e.preventDefault(); bdrop.classList.add('over'); }));
    ['dragleave','drop'].forEach(t=>bdrop.addEventListener(t, e=>{ e.preventDefault(); bdrop.classList.remove('over'); }));
    bdrop.addEventListener('drop', e=>setFiles(e.dataTransfer.files));
    el.querySelectorAll('.hb-algos input').forEach(i=>i.addEventListener('change', syncAlgos));
    $('.hb-run').onclick = runBatch;
    $('.hb-upper').addEventListener('change', renderResult);
    $('.hb-clear').onclick = ()=>{
      if(running) return;
      setFiles([]); results = [];
      $('.hb-status').classList.add('hidden'); $('.hb-result').classList.add('hidden');
    };
    $('.hb-xlsx').onclick = async ()=>{
      const cols = results.cols, up = $('.hb-upper').checked;
      if(!cols) return;
      await TB.loadScript('js/lib/xlsx-lite.js');
      const rows = [['檔名', '大小（bytes）', ...cols, '狀態'], ...results.map(r=>[r.name, r.size, ...cols.map(c=>r.ok ? (up ? r.hash[c].toUpperCase() : r.hash[c]) : ''), r.ok ? '成功' : '失敗：' + r.error])];
      const url = URL.createObjectURL(TB.xlsx(rows, 'Hash'));
      const a = document.createElement('a');
      a.href = url; a.download = 'hash-results.xlsx'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 2000);
    };
    syncAlgos();
    render();
  }
});
