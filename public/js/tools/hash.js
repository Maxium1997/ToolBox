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
        </div>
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
      $('.h-text').classList.toggle('hidden', mode!=='text');
      $('.h-file').classList.toggle('hidden', mode!=='file');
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
    render();
  }
});
