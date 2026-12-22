/* =========================================================
   圖片轉可編輯簡報
   1. 文字辨識（Tesseract，繁中＋英文，全部在瀏覽器內執行）
      ・第一次：灰階原圖
      ・第二次：局部對比找「比周圍亮」的字（深色底上的淺色字）
      兩次結果合併，第二次只補第一次沒抓到的區域
   2. 以文字周圍的背景色抹掉原字
   3. 在原位置放上可編輯文字框
   4. 匯出 PowerPoint：抹字後的圖當背景，文字框可在 PowerPoint 繼續編輯
   ========================================================= */
TB.register('img-editable', {
  MAX_DIM: 2600,    // 辨識用圖片的最長邊
  FULL_MAX: 6000,   // 背景圖的最長邊上限
  BASE: 'assets/vendor/tesseract/',

  /* ---------- 文字辨識 ---------- */
  async worker(onStatus){
    if(this._worker) return this._worker;
    await TB.loadScript(this.BASE + 'tesseract.min.js');
    const abs = p=>new URL(p, location.href).href;
    this._worker = await Tesseract.createWorker(['chi_tra', 'eng'], 1, {
      workerPath: abs(this.BASE + 'worker.min.js'),
      corePath: abs(this.BASE + 'core'),
      langPath: abs(this.BASE + 'lang'),
      gzip: true,
      logger: m=>{ if(onStatus && m.status === 'loading language traineddata') onStatus(`載入辨識字典… ${Math.round((m.progress||0)*100)}%`); },
    });
    await this._worker.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });
    return this._worker;
  },

  // 中文字之間的空白去掉
  cjk(s){ return s.replace(/(?<=[⺀-鿿＀-￯])\s+(?=[⺀-鿿＀-￯])/g, ''); },

  // 從辨識結果取出文字行；過濾圖示誤認的字
  lines(data){
    const out = [];
    for(const b of data.blocks || []) for(const p of b.paragraphs) for(const l of p.lines){
      let ws = l.words.filter(w=>w.text.trim() && w.confidence >= 30);
      if(!ws.length) continue;
      const h = Math.max(...ws.map(w=>w.bbox.y1 - w.bbox.y0));
      // 行首若是單一字元、可信度不高、且與下一個字距離較遠，多半是圖示
      while(ws.length > 1){
        const a = ws[0], b2 = ws[1];
        const gap = b2.bbox.x0 - a.bbox.x1;
        if([...a.text].length <= 2 && (a.confidence < 70 || gap > h * 0.6) && !/^\d+$/.test(a.text)) ws.shift();
        else break;
      }
      // 頭尾只有符號（沒有字母、數字、中文）的字詞去掉，例如圖示誤認的 @ ® = |
      const isSym = w=>!/[\p{L}\p{N}]/u.test(w.text);
      while(ws.length && isSym(ws[0]) && !/^[（(「『【]+$/.test(ws[0].text)) ws.shift();
      while(ws.length && isSym(ws[ws.length-1]) && !/^[，。、；：！？）)」』】%,.]+$/.test(ws[ws.length-1].text)) ws.pop();
      if(!ws.length) continue;
      const conf = ws.reduce((s,w)=>s + w.confidence, 0) / ws.length;
      const text = this.cjk(ws.map(w=>w.text).join(' ')).trim();
      const box = {
        x0: Math.min(...ws.map(w=>w.bbox.x0)), y0: Math.min(...ws.map(w=>w.bbox.y0)),
        x1: Math.max(...ws.map(w=>w.bbox.x1)), y1: Math.max(...ws.map(w=>w.bbox.y1)),
      };
      const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
      if(!text || conf < 55 || bh < 8 || bw < 6) continue;
      if([...text].length === 1 && conf < 85) continue;          // 單獨一個字多半是圖示
      const hasCJK = /[\u2e80-\u9fff]/.test(text);
      if(!hasCJK && [...text.replace(/\s/g,'')].length <= 3 && !/^\d+$/.test(text) && conf < 90) continue;  // 短英文碎片多半是圖示
      if(bh > bw * 2.5) continue;                                // 細長直條
      out.push({ text, conf, ...box });
    }
    return out;
  },

  overlap(a, b){
    const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if(w <= 0 || h <= 0) return 0;
    const area = s=>(s.x1 - s.x0) * (s.y1 - s.y0);
    return (w * h) / Math.min(area(a), area(b));
  },

  /* ---------- 影像處理 ---------- */
  gray(img){
    const g = new Float32Array(img.width * img.height), d = img.data;
    for(let i=0, j=0; i<d.length; i+=4, j++) g[j] = 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2];
    return g;
  },
  // 局部對比遮罩：比周圍亮 k 以上的像素變黑字白底
  lightMask(g, W, H){
    const r = Math.max(8, Math.round(Math.min(W, H) / 40)), k = 18;
    const ii = new Float64Array((W+1) * (H+1));
    for(let y=1; y<=H; y++){
      let row = 0;
      for(let x=1; x<=W; x++){ row += g[(y-1)*W + x-1]; ii[y*(W+1) + x] = ii[(y-1)*(W+1) + x] + row; }
    }
    const out = new ImageData(W, H), o = out.data;
    for(let y=0; y<H; y++){
      const y0 = Math.max(0, y-r), y1 = Math.min(H, y+r+1);
      for(let x=0; x<W; x++){
        const x0 = Math.max(0, x-r), x1 = Math.min(W, x+r+1);
        const s = ii[y1*(W+1)+x1] - ii[y0*(W+1)+x1] - ii[y1*(W+1)+x0] + ii[y0*(W+1)+x0];
        const m = s / ((y1-y0) * (x1-x0));
        const v = g[y*W + x] > m + k ? 0 : 255, i = (y*W + x) * 4;
        o[i] = o[i+1] = o[i+2] = v; o[i+3] = 255;
      }
    }
    return out;
  },
  grayImage(g, W, H){
    const out = new ImageData(W, H), o = out.data;
    for(let j=0; j<g.length; j++){ const i = j*4; o[i] = o[i+1] = o[i+2] = g[j]; o[i+3] = 255; }
    return out;
  },
  toCanvas(imgData){
    const c = document.createElement('canvas');
    c.width = imgData.width; c.height = imgData.height;
    c.getContext('2d').putImageData(imgData, 0, 0);
    return c;
  },

  // 取框外一圈像素的顏色
  px(d, W, x, y){ const i = (y*W + x) * 4; return [d[i], d[i+1], d[i+2]]; },

  // 用框四周的顏色補滿框內（水平與垂直內插的平均），可處理漸層背景
  erase(img, box){
    const W = img.width, H = img.height, d = img.data;
    const x0 = Math.max(1, box.x0), y0 = Math.max(1, box.y0), x1 = Math.min(W-2, box.x1), y1 = Math.min(H-2, box.y1);
    const src = new Uint8ClampedArray(d);  // 以抹字前的顏色取樣
    // 每個邊取 4 個像素的中位數，避免取到文字筆畫或細線
    const med = pts=>[0,1,2].map(c=>{ const v = pts.map(p=>p[c]).sort((a,b)=>a-b); return (v[1] + v[2]) / 2; });
    const left = [], right = [], top = [], bottom = [];
    for(let y=y0; y<=y1; y++){
      left[y]  = med([1,2,3,4].map(k=>this.px(src, W, Math.max(0, x0-k), y)));
      right[y] = med([1,2,3,4].map(k=>this.px(src, W, Math.min(W-1, x1+k), y)));
    }
    for(let x=x0; x<=x1; x++){
      top[x]    = med([1,2,3,4].map(k=>this.px(src, W, x, Math.max(0, y0-k))));
      bottom[x] = med([1,2,3,4].map(k=>this.px(src, W, x, Math.min(H-1, y1+k))));
    }
    const bw = x1 - x0 || 1, bh = y1 - y0 || 1;
    for(let y=y0; y<=y1; y++){
      const ty = (y - y0) / bh;
      for(let x=x0; x<=x1; x++){
        const tx = (x - x0) / bw, i = (y*W + x) * 4;
        for(let c=0; c<3; c++){
          const hv = left[y][c] * (1-tx) + right[y][c] * tx;
          const vv = top[x][c] * (1-ty) + bottom[x][c] * ty;
          d[i+c] = (hv + vv) / 2;
        }
      }
    }
  },

  // 估計文字顏色、是否粗體
  style(img, box){
    const W = img.width, d = img.data;
    const ring = [];
    for(let x=box.x0; x<=box.x1; x+=2){ ring.push(this.px(d, W, x, Math.max(0, box.y0-2)), this.px(d, W, x, Math.min(img.height-1, box.y1+2))); }
    const bg = [0,1,2].map(c=>ring.reduce((s,p)=>s+p[c], 0) / ring.length);
    const pix = [];
    for(let y=box.y0; y<=box.y1; y++) for(let x=box.x0; x<=box.x1; x++){
      const p = this.px(d, W, x, y);
      const dist = Math.abs(p[0]-bg[0]) + Math.abs(p[1]-bg[1]) + Math.abs(p[2]-bg[2]);
      pix.push([dist, p]);
    }
    pix.sort((a,b)=>b[0]-a[0]);
    const top = pix.slice(0, Math.max(1, Math.round(pix.length * 0.12)));
    const col = [0,1,2].map(c=>Math.round(top.reduce((s,q)=>s+q[1][c], 0) / top.length));
    const ink = pix.filter(q=>q[0] > 90).length / pix.length;
    return { color: '#' + col.map(v=>v.toString(16).padStart(2,'0')).join(''), bold: ink > 0.3 };
  },

  // 字型大小（像素）：用文字寬度推算（辨識引擎給的高度常偏高），再以高度設上限
  FONT: "'Microsoft JhengHei','PingFang TC','Noto Sans TC','Inter',sans-serif",
  fontSize(text, w, h, bold){
    const ctx = (this._mc = this._mc || document.createElement('canvas').getContext('2d'));
    ctx.font = `${bold ? 700 : 400} 100px ${this.FONT}`;
    const w100 = ctx.measureText(text).width || 100;
    const byWidth = w / w100 * 100;
    const byHeight = /[⺀-鿿]/.test(text) ? h / 0.9 : h / 0.72;
    return Math.max(6, Math.min(byWidth, byHeight));
  },

  /* ---------- 畫面 ---------- */
  mount(el){
    const self = this;
    let W = 0, H = 0, original = null, erased = null, erasedUrl = '', erasedBlob = null, originalUrl = '', fileName = 'image';
    let items = [], selected = null, scale = 1;

    el.innerHTML = `
      <style>
        .ie-stage{position:relative;width:100%;border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-md);background:#fff;user-select:none;}
        .ie-stage img{display:block;width:100%;height:auto;pointer-events:none;}
        .ie-box{position:absolute;white-space:pre;line-height:1.2;outline:1px dashed rgba(91,141,239,0.55);outline-offset:1px;cursor:text;
          font-family:'Microsoft JhengHei','PingFang TC','Noto Sans TC','Inter',sans-serif;min-width:6px;user-select:text;}
        .ie-box:hover{outline-color:rgba(91,141,239,0.9);}
        .ie-box.sel{outline:2px solid #5B8DEF;}
        .ie-stage.compare .ie-box{visibility:hidden;}
        .ie-stage.clean .ie-box{outline-color:transparent;}
        .ie-handle{position:absolute;width:20px;height:20px;border-radius:50%;background:#5B8DEF;color:#fff;font-size:12px;line-height:20px;text-align:center;
          cursor:move;transform:translate(-115%,-115%);box-shadow:var(--shadow-md);display:none;touch-action:none;z-index:5;}
        .ie-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
        .ie-bar input[type=number]{width:84px;padding:8px 10px;}
        .ie-bar input[type=color]{width:42px;height:36px;border:none;background:none;padding:0;cursor:pointer;}
        .ie-sel-tools{display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;}
        .ie-bold.active{background:#5B8DEF;color:#fff;}
        .ie-sel-tools.off{opacity:0.4;pointer-events:none;}
      </style>
      <div class="stack">
        <label class="drop-zone ie-drop">
          <input type="file" class="ie-file" accept="image/png,image/jpeg,image/webp" hidden>
          <span class="drop-title">拖曳圖片到這裡，或點擊選擇圖片（PNG、JPG、WebP；只在瀏覽器內處理，不會上傳）</span>
        </label>
        <div class="ie-msg"></div>
        <div class="ie-work hidden stack">
          <div class="ie-bar">
            <button class="btn sm ie-add">＋ 新增文字</button>
            <span class="ie-sel-tools off">
              <label class="hint" style="margin:0;">字級</label><input type="number" class="mono ie-size" min="4" max="400">
              <input type="color" class="ie-color" title="文字顏色">
              <button class="btn ghost sm ie-bold" title="粗體"><b>B</b></button>
              <button class="btn ghost sm ie-del" style="color:var(--danger);">刪除</button>
            </span>
            <span style="flex:1;"></span>
            <button class="btn ghost sm ie-compare">按住看原圖</button>
            <label class="hint" style="display:inline;margin:0;"><input type="checkbox" class="ie-outline" checked> 顯示框線</label>
          </div>
          <div class="ie-stage"><img class="ie-bg" alt=""></div>
          <div class="btn-row">
            <button class="btn ie-export">匯出 PowerPoint</button>
            <button class="btn ghost sm ie-reset">換一張圖片</button>
            <span class="hint ie-count"></span>
          </div>
          <div class="hint">點文字框可以直接修改文字，拖曳左上角的圓點可以移動。辨識結果可能有錯字或漏字，請逐一確認。</div>
        </div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const stage = $('.ie-stage'), bgImg = $('.ie-bg');
    const handle = document.createElement('div');
    handle.className = 'ie-handle'; handle.textContent = '✥'; handle.title = '拖曳移動';
    stage.appendChild(handle);
    const msg = (t, c)=>{ $('.ie-msg').innerHTML = t ? `<div class="msg ${c||'info'}">${TB.esc(t)}</div>` : ''; };

    /* --- 文字框 --- */
    function place(it){
      const n = it.node;
      n.style.left = it.x * scale + 'px';
      n.style.top = it.y * scale + 'px';
      n.style.fontSize = it.size * scale + 'px';
      n.style.color = it.color;
      n.style.fontWeight = it.bold ? '700' : '400';
    }
    function placeHandle(){
      if(!selected){ handle.style.display = 'none'; return; }
      handle.style.display = 'block';
      handle.style.left = selected.x * scale + 'px';
      handle.style.top = selected.y * scale + 'px';
    }
    function select(it){
      if(selected) selected.node.classList.remove('sel');
      selected = it;
      $('.ie-sel-tools').classList.toggle('off', !it);
      if(it){
        it.node.classList.add('sel');
        $('.ie-size').value = Math.round(it.size);
        $('.ie-color').value = it.color;
        $('.ie-bold').classList.toggle('active', it.bold);
      }
      placeHandle();
    }
    function addItem(it){
      const n = document.createElement('div');
      n.className = 'ie-box';
      n.contentEditable = 'plaintext-only';
      if(n.contentEditable !== 'plaintext-only') n.contentEditable = 'true';
      n.spellcheck = false;
      n.textContent = it.text;
      it.node = n;
      n.addEventListener('focus', ()=>select(it));
      n.addEventListener('input', ()=>{ it.text = n.innerText.replace(/\n$/, ''); });
      stage.appendChild(n);
      items.push(it);
      place(it);
      return it;
    }
    function relayout(){
      if(!W) return;
      scale = stage.clientWidth / W;
      items.forEach(place);
      placeHandle();
    }
    new ResizeObserver(relayout).observe(stage);

    /* --- 拖曳移動 --- */
    let drag = null;
    handle.addEventListener('pointerdown', e=>{
      if(!selected) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      drag = { sx:e.clientX, sy:e.clientY, x:selected.x, y:selected.y };
    });
    handle.addEventListener('pointermove', e=>{
      if(!drag || !selected) return;
      selected.x = drag.x + (e.clientX - drag.sx) / scale;
      selected.y = drag.y + (e.clientY - drag.sy) / scale;
      place(selected); placeHandle();
    });
    handle.addEventListener('pointerup', ()=>{ drag = null; });

    /* --- 工具列 --- */
    $('.ie-size').addEventListener('input', ()=>{ if(selected){ const v = +$('.ie-size').value; if(v > 0){ selected.size = v; place(selected); } } });
    $('.ie-color').addEventListener('input', ()=>{ if(selected){ selected.color = $('.ie-color').value; place(selected); } });
    $('.ie-bold').onclick = ()=>{ if(selected){ selected.bold = !selected.bold; $('.ie-bold').classList.toggle('active', selected.bold); place(selected); } };
    $('.ie-del').onclick = ()=>{
      if(!selected) return;
      selected.node.remove();
      items = items.filter(i=>i !== selected);
      select(null); count();
    };
    $('.ie-add').onclick = ()=>{
      const it = addItem({ text:'新文字', x:W*0.4, y:H*0.45, size:Math.max(16, Math.round(H/30)), color:'#222222', bold:false });
      it.node.focus();
      // 選取「新文字」，直接輸入就會取代
      const r = document.createRange(); r.selectNodeContents(it.node);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      count();
    };
    const cb = $('.ie-compare');
    ['pointerdown'].forEach(t=>cb.addEventListener(t, ()=>{ bgImg.src = originalUrl; stage.classList.add('compare'); }));
    ['pointerup','pointerleave'].forEach(t=>cb.addEventListener(t, ()=>{ bgImg.src = erasedUrl; stage.classList.remove('compare'); }));
    $('.ie-outline').addEventListener('change', e=>stage.classList.toggle('clean', !e.target.checked));
    stage.addEventListener('pointerdown', e=>{ if(e.target === stage) select(null); });
    const count = ()=>{ $('.ie-count').textContent = `共 ${items.length} 個文字框`; };

    /* --- 讀圖、辨識 --- */
    async function load(file){
      if(!file) return;
      if(!/^image\/(png|jpeg|webp)$/.test(file.type)){ msg('請選擇 PNG、JPG 或 WebP 圖片。', 'err'); return; }
      fileName = file.name.replace(/\.[^.]+$/, '') || 'image';
      msg('讀取圖片中…');
      const bmp = await createImageBitmap(file);
      // 背景保留原圖解析度（上限 FULL_MAX 避免記憶體不足）；辨識用另一張縮小版
      const kf = Math.min(1, self.FULL_MAX / Math.max(bmp.width, bmp.height));
      W = Math.round(bmp.width * kf); H = Math.round(bmp.height * kf);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0, W, H);
      original = ctx.getImageData(0, 0, W, H);
      if(originalUrl.startsWith('blob:')) URL.revokeObjectURL(originalUrl);
      originalUrl = URL.createObjectURL(file);   // 對照原圖直接用原始檔，不重新壓縮
      const k = Math.min(1, self.MAX_DIM / Math.max(W, H));
      const OW = Math.round(W * k), OH = Math.round(H * k);
      const oc = document.createElement('canvas'); oc.width = OW; oc.height = OH;
      const octx = oc.getContext('2d'); octx.drawImage(bmp, 0, 0, OW, OH);
      const ocrImg = octx.getImageData(0, 0, OW, OH);

      items.forEach(i=>i.node.remove()); items = []; select(null);
      $('.ie-work').classList.add('hidden');
      msg('載入辨識引擎…（第一次使用需下載約 13 MB，之後會快取）');
      let worker;
      try{ worker = await self.worker(t=>msg(t)); }
      catch(e){ msg('辨識引擎載入失敗，請重新整理後再試。', 'err'); return; }

      const g = self.gray(ocrImg);
      msg('辨識文字中（1/2）…');
      const r1 = await worker.recognize(self.toCanvas(self.grayImage(g, OW, OH)), {}, { blocks:true });
      const found = self.lines(r1.data);
      msg('辨識文字中（2/2）…');
      const r2 = await worker.recognize(self.toCanvas(self.lightMask(g, OW, OH)), {}, { blocks:true });
      self.lines(r2.data).forEach(l=>{ if(!found.some(f=>self.overlap(f, l) > 0.3)) found.push(l); });
      // 辨識座標換回原圖尺寸
      found.forEach(l=>{ for(const key of ['x0','y0','x1','y1']) l[key] = Math.round(l[key] / k); });

      msg('整理版面中…');
      erased = new ImageData(new Uint8ClampedArray(original.data), W, H);
      const boxes = found.map(l=>{
        const pad = Math.max(3, Math.round((l.y1 - l.y0) * 0.22));
        const st = self.style(original, l);
        return { l, pad, st };
      });
      boxes.forEach(b=>self.erase(erased, { x0:b.l.x0-b.pad, y0:b.l.y0-b.pad, x1:b.l.x1+b.pad, y1:b.l.y1+b.pad }));
      // 背景存成 PNG（不失真），畫面顯示用 blob 網址，匯出時再轉成 data URL
      const ec = self.toCanvas(erased);
      erasedBlob = await new Promise(res=>ec.toBlob(res, 'image/png'));
      if(erasedUrl.startsWith('blob:')) URL.revokeObjectURL(erasedUrl);
      erasedUrl = URL.createObjectURL(erasedBlob);
      bgImg.src = erasedUrl;
      await bgImg.decode().catch(()=>{});
      $('.ie-work').classList.remove('hidden');
      scale = stage.clientWidth / W;
      boxes.sort((a,b)=>a.l.y0 - b.l.y0 || a.l.x0 - b.l.x0).forEach(b=>{
        const h = b.l.y1 - b.l.y0, size = self.fontSize(b.l.text, b.l.x1 - b.l.x0, h, b.st.bold);
        addItem({ text:b.l.text, x:b.l.x0, y:(b.l.y0 + b.l.y1) / 2 - size * 0.6, size, color:b.st.color, bold:b.st.bold });
      });
      count();
      msg(found.length ? `辨識完成：找到 ${found.length} 段文字。` : '沒有辨識到文字，可以用「新增文字」自行加入。', found.length ? 'ok' : 'info');
    }

    /* --- 匯出 PowerPoint --- */
    $('.ie-export').onclick = async ()=>{
      const btn = $('.ie-export'), old = btn.textContent;
      btn.textContent = '產生中…'; btn.disabled = true;
      try{
        await TB.loadScript('assets/vendor/pptxgen.bundle.js');
        const pptx = new PptxGenJS();
        const sw = 13.333, sh = +(sw * H / W).toFixed(3);
        pptx.defineLayout({ name:'IMG', width:sw, height:sh });
        pptx.layout = 'IMG';
        const slide = pptx.addSlide();
        const bgData = await new Promise(res=>{ const fr = new FileReader(); fr.onload = ()=>res(fr.result); fr.readAsDataURL(erasedBlob); });
        slide.addImage({ data:bgData, x:0, y:0, w:sw, h:sh });
        const inch = sw / W, pt = inch * 72;
        items.forEach(it=>{
          const t = it.node.innerText.replace(/\n$/, '');
          if(!t.trim()) return;
          const w = it.node.offsetWidth / scale, h = it.node.offsetHeight / scale;
          slide.addText(t, {
            x: it.x * inch, y: it.y * inch, w: Math.min(sw, (w * 1.12 + it.size * 0.3) * inch), h: h * inch,
            fontSize: +(it.size * pt).toFixed(1), fontFace: 'Microsoft JhengHei', color: it.color.replace('#',''),
            bold: it.bold, margin: 0, valign: 'top', fit: 'none', lineSpacingMultiple: 1.0,
          });
        });
        await pptx.writeFile({ fileName: fileName + '.pptx' });
      }catch(e){ msg('匯出失敗，請再試一次。', 'err'); }
      btn.textContent = old; btn.disabled = false;
    };

    $('.ie-reset').onclick = ()=>$('.ie-file').click();
    const drop = $('.ie-drop');
    $('.ie-file').addEventListener('change', e=>{ load(e.target.files[0]); e.target.value=''; });
    ['dragenter','dragover'].forEach(t=>drop.addEventListener(t, e=>{ e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave','drop'].forEach(t=>drop.addEventListener(t, e=>{ e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e=>load(e.dataTransfer.files[0]));
  }
});
