/* =========================================================
   TOOLBOX 核心：工具目錄、首頁卡片牆、hash 路由、工具載入
   ---------------------------------------------------------
   新增工具的步驟：
   1. 在下方 CATALOG 加一筆（id 需與檔名相同）
   2. 建立 js/tools/<id>.js，內容呼叫 TB.register('<id>', { mount(el){...} })
   工具檔只有在使用者打開該工具時才會載入。
   mode: 'local'  = 只在瀏覽器執行（預設）
         'server' = 需要連線到後端（頁面會明確標示）
   ========================================================= */

const CATEGORIES = [
  { id:'text',   name:'文字與編碼',   en:'Text & Encoding' },
  { id:'gov',    name:'公務與台灣在地', en:'Local & Office' },
  { id:'convert',name:'時間與換算',   en:'Time & Convert' },
  { id:'image',  name:'圖片與文件',   en:'Image & Docs' },
  { id:'secure', name:'密碼與安全',   en:'Passwords & Security' },
  { id:'gen',    name:'產生器',       en:'Generators' },
  { id:'fun',    name:'活動與展示',   en:'Events & Preview' },
];

const CATALOG = [
  { id:'url-codec', en:'URL Encode / Decode',  cat:'text', name:'URL 編碼 / 解碼', desc:'網址中的中文、特殊符號轉換（%E4%B8%AD ↔ 中）', kw:'url encode decode 網址 編碼 解碼 percent uri 批次 多行' },
  { id:'base64', en:'Base64 Encode / Decode',     cat:'text', name:'Base64 編碼 / 解碼', desc:'文字與 Base64 互轉，支援中文（UTF-8）', kw:'base64 編碼 解碼 encode decode' },
  { id:'json', en:'JSON Formatter',       cat:'text', name:'JSON 格式化', desc:'美化、壓縮、檢查格式，轉成 Excel', kw:'json format 格式化 美化 壓縮 驗證 minify beautify excel xlsx 轉換' },
  { id:'wordcount', en:'Word Counter',  cat:'text', name:'字數統計', desc:'中文字、英文單字、標點、行數分開計算', kw:'字數 統計 計算 word count 字元' },
  { id:'hash', en:'Hash Calculator', cat:'text', name:'Hash 計算', desc:'MD5、SHA-1、SHA-256，文字或檔案', kw:'hash md5 sha1 sha256 sha-256 雜湊 檢查碼 checksum 檔案' },
  { id:'diff', en:'Text Diff', cat:'text', name:'文字比對', desc:'比較兩段文字的差異', kw:'diff 比對 比較 差異 文字 版本 修改' },
  { id:'zh-convert', en:'Simplified / Traditional Chinese', cat:'text', name:'簡繁轉換', desc:'簡體與繁體中文互轉，可轉臺灣用語', kw:'簡體 繁體 簡繁 轉換 opencc 中文' },
  { id:'amount-zh', en:'Amount in Chinese Numerals',  cat:'gov',  name:'金額轉國字大寫', desc:'1234 → 新臺幣壹仟貳佰參拾肆元整', kw:'金額 國字 大寫 小寫 中文 數字 壹貳參 支票 公文 會計 千分位' },
  { id:'vat', en:'Business Tax Calculator',        cat:'gov',  name:'營業稅計算', desc:'含稅、未稅互算，自動算出稅額', kw:'營業稅 稅金 含稅 未稅 5% vat tax 發票' },
  { id:'ubn', en:'Company ID Validator',        cat:'gov',  name:'統一編號驗證', desc:'檢查統編檢查碼是否正確（新制規則）', kw:'統編 統一編號 驗證 公司 檢查碼 ubn' },
  { id:'roc-year', en:'ROC / AD Year Converter',   cat:'convert', name:'民國 / 西元換算', desc:'年份與日期互轉，含民國前', kw:'民國 西元 年 換算 日期 roc' },
  { id:'timestamp', en:'Unix Timestamp Converter', cat:'convert', name:'Timestamp 轉換', desc:'Unix 時間戳記與日期互轉', kw:'timestamp unix epoch 時間戳記 時間 日期 秒 毫秒' },
  { id:'date-calc', en:'Date Calculator', cat:'convert', name:'日期計算', desc:'兩個日期相差幾天、某天加減天數', kw:'日期 計算 相差 天數 加減 期限 日數 date' },
  { id:'unit', en:'Unit Converter', cat:'convert', name:'單位換算', desc:'坪、平方公尺、長度、重量、溫度、容量', kw:'單位 換算 坪 平方公尺 公頃 甲 長度 重量 台斤 溫度 容量 unit' },
  { id:'color', en:'Color Converter', cat:'convert', name:'顏色碼轉換', desc:'HEX、RGB、HSL 互轉', kw:'顏色 色碼 hex rgb hsl color 色彩' },
  { id:'img-editable', en:'Image to Editable Slide', cat:'image', name:'圖片轉可編輯簡報', desc:'辨識圖片中的文字，變成可編輯文字框並匯出 PowerPoint', kw:'圖片 照片 截圖 ocr 文字辨識 可編輯 簡報 powerpoint pptx 投影片 轉換', noStandalone:true },
  { id:'qr', en:'QR Code Generator',         cat:'gen',  name:'QR Code 產生器', desc:'網址或文字轉 QR Code，可下載 PNG', kw:'qr qrcode 條碼 二維碼 網址' },
  { id:'vault', en:'Offline Password Vault', cat:'secure', name:'離線密碼管理', desc:'以主密碼加密保存帳號密碼，自動下載加密備份', kw:'密碼 管理 保管 帳號 password manager vault 加密 備份 離線' },
  { id:'uuid', en:'UUID Generator', cat:'gen', name:'UUID 產生器', desc:'一次產生多筆 UUID', kw:'uuid guid 產生 隨機 識別碼' },
  { id:'password', en:'Password Generator', cat:'gen', name:'隨機密碼產生器', desc:'自訂長度與字元種類', kw:'密碼 password 產生 隨機 強度' },
  { id:'wheel', en:'Prize Wheel',      cat:'fun',  name:'抽獎轉盤', desc:'自訂獎項、抽中自動移除、保留中獎紀錄', kw:'抽獎 轉盤 輪盤 隨機 wheel 尾牙' },
  { id:'live', en:'HTML Live Preview',       cat:'fun',  name:'HTML 即時展示', desc:'拖入 .html 檔，用桌機／平板／手機尺寸預覽', kw:'html 預覽 preview 展示 網頁 rwd' },
];

/* ---------- 共用小工具 ---------- */
const TB = {
  tools:{},
  register(id, impl){ this.tools[id] = impl; },
  esc(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  // 載入 assets/vendor 內的函式庫（只載一次）
  _scripts:{},
  loadScript(src){
    if(!this._scripts[src]){
      this._scripts[src] = new Promise((resolve, reject)=>{
        const s = document.createElement('script');
        s.src = src; s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return this._scripts[src];
  },
  // 複製文字到剪貼簿，並在按鈕上顯示結果
  async copy(text, btn){
    try{
      await navigator.clipboard.writeText(text);
    }catch(e){
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try{ document.execCommand('copy'); }catch(_){}
      ta.remove();
    }
    if(btn){
      const old = btn.textContent;
      btn.textContent = '已複製 ✓';
      setTimeout(()=>{ btn.textContent = old; }, 1200);
    }
  },
};
window.TB = TB;

/* ---------- 首頁卡片牆 ---------- */
function renderCatalog(){
  const box = document.getElementById('catalog');
  box.innerHTML = CATEGORIES.map(cat=>{
    const items = CATALOG.filter(t=>t.cat===cat.id);
    if(!items.length) return '';
    return `
      <div class="cat-group" data-cat="${cat.id}">
        <div class="cat-head"><span class="tag">${cat.name}</span><h3>${cat.en}</h3></div>
        <div class="card-grid">
          ${items.map(t=>`
            <a class="tool-card" href="#${t.id}" data-id="${t.id}">
              <span class="card-name">${TB.esc(t.name)}</span>
              ${t.mode==='server' ? '<span class="badge server">需連線</span>' : ''}
            </a>`).join('')}
        </div>
      </div>`;
  }).join('');
}

function filterCatalog(q){
  q = q.trim().toLowerCase();
  let shown = 0;
  document.querySelectorAll('.tool-card').forEach(card=>{
    const t = CATALOG.find(x=>x.id===card.dataset.id);
    const hay = (t.name+' '+t.en+' '+t.desc+' '+t.kw).toLowerCase();
    const ok = !q || q.split(/\s+/).every(w=>hay.includes(w));
    card.classList.toggle('hidden', !ok);
    if(ok) shown++;
  });
  document.querySelectorAll('.cat-group').forEach(g=>{
    g.classList.toggle('hidden', !g.querySelector('.tool-card:not(.hidden)'));
  });
  document.getElementById('noResult').classList.toggle('hidden', shown>0);
}

/* ---------- 工具載入與路由 ---------- */
const loading = {};
function loadTool(id){
  if(TB.tools[id]) return Promise.resolve();
  if(!loading[id]){
    loading[id] = new Promise((resolve, reject)=>{
      const s = document.createElement('script');
      s.src = `js/tools/${id}.js`;
      s.onload = resolve;
      s.onerror = ()=>{ delete loading[id]; reject(new Error('load failed')); };
      document.head.appendChild(s);
    });
  }
  return loading[id];
}

async function openTool(id){
  const meta = CATALOG.find(t=>t.id===id);
  if(!meta){ showHome(); return; }
  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('toolView').classList.remove('hidden');
  document.querySelector('.wrap').classList.add('tool-mode');
  document.title = `${meta.name} — TOOLBOX`;
  window.scrollTo(0,0);

  const panels = document.getElementById('toolPanels');
  panels.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  let panel = document.getElementById('panel-'+id);
  if(!panel){
    const cat = CATEGORIES.find(c=>c.id===meta.cat);
    panel = document.createElement('section');
    panel.className = 'panel';
    panel.id = 'panel-'+id;
    panel.innerHTML = `
      <div class="panel-head">
        <div>
          <span class="tag">${cat.name}</span>
          <div class="title-row">
            <h2>${TB.esc(meta.en)}</h2>
            <span class="tool-actions">
              ${meta.noStandalone ? '' : `<button class="icon-btn act-dl" title="下載 HTML 檔" aria-label="下載 HTML 檔">${ICONS.download}</button>`}
              <span class="share-wrap">
                <button class="icon-btn act-share" title="分享" aria-label="分享" aria-expanded="false">${ICONS.share}</button>
                <span class="share-menu hidden" role="menu">
                  <button role="menuitem" class="act-share-url">分享工具網址</button>
                  ${meta.noStandalone ? '' : '<button role="menuitem" class="act-share-file">分享 HTML 檔</button>'}
                </span>
              </span>
              <span class="act-msg"></span>
            </span>
          </div>
        </div>
        ${meta.mode==='server' ? '<span class="badge server">需連線：檔案會傳到伺服器處理</span>' : ''}
      </div>
      <div class="panel-body"><div class="loading">載入中…</div></div>`;
    panels.appendChild(panel);
    bindActions(panel, meta, cat);
    try{
      await loadTool(id);
      const body = panel.querySelector('.panel-body');
      body.innerHTML = '';
      TB.tools[id].mount(body);
    }catch(e){
      panel.querySelector('.panel-body').innerHTML = '<div class="loading">工具載入失敗，請重新整理頁面。</div>';
    }
  }
  panel.classList.add('active');
}

/* ---------- 下載與分享 ---------- */
const ICONS = {
  download:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
  share:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/></svg>',
};

function bindActions(panel, meta, cat){
  const $ = s=>panel.querySelector(s);
  const menu = $('.share-menu'), shareBtn = $('.act-share');
  const say = (t, ms)=>{ $('.act-msg').textContent = t; if(ms) setTimeout(()=>{ if($('.act-msg').textContent === t) $('.act-msg').textContent = ''; }, ms); };
  const getFile = async ()=>{
    await TB.loadScript('js/lib/standalone.js');
    return TB.standalone.file(meta, cat.name);
  };
  const closeMenu = ()=>{ menu.classList.add('hidden'); shareBtn.setAttribute('aria-expanded','false'); };

  if($('.act-dl')) $('.act-dl').onclick = async ()=>{
    say('準備檔案中…');
    try{ const f = await getFile(); TB.standalone.download(f); say('已下載', 2000); }
    catch(e){ say('下載失敗，請再試一次', 3000); }
  };
  shareBtn.onclick = e=>{
    e.stopPropagation();
    const open = menu.classList.toggle('hidden') === false;
    shareBtn.setAttribute('aria-expanded', String(open));
    // 先在背景準備檔案：瀏覽器要求分享檔案必須緊接在點擊後發生
    if(open && !meta.noStandalone) getFile().catch(()=>{});
  };
  document.addEventListener('click', e=>{ if(!panel.querySelector('.share-wrap').contains(e.target)) closeMenu(); });

  $('.act-share-url').onclick = async ()=>{
    closeMenu();
    const url = `https://toolbox.dotwebsite.cc/#${meta.id}`;
    if(navigator.share){
      try{ await navigator.share({ title:`${meta.name} — TOOLBOX`, url }); return; }
      catch(e){ if(e.name === 'AbortError') return; }
    }
    await TB.copy(url); say('網址已複製', 2000);
  };
  if($('.act-share-file')) $('.act-share-file').onclick = async ()=>{
    closeMenu();
    say('準備檔案中…');
    let file;
    try{ file = await getFile(); }catch(e){ say('檔案產生失敗，請再試一次', 3000); return; }
    if(navigator.canShare && navigator.canShare({ files:[file] })){
      say('');
      try{ await navigator.share({ files:[file], title:`${meta.name} — TOOLBOX` }); }
      catch(e){ if(e.name !== 'AbortError') say('分享失敗', 3000); }
      return;
    }
    // 不支援直接分享檔案（多數電腦瀏覽器）：改為下載
    TB.standalone.download(file);
    say('此瀏覽器無法直接分享檔案，已改為下載', 4000);
  };
}

function showHome(){
  document.querySelector('.wrap').classList.remove('tool-mode');
  document.getElementById('toolView').classList.add('hidden');
  document.getElementById('homeView').classList.remove('hidden');
  document.title = 'TOOLBOX // toolbox.dotwebsite.cc';
}

function route(){
  const id = decodeURIComponent(location.hash.replace(/^#/, ''));
  if(id) openTool(id); else showHome();
}

renderCatalog();
document.getElementById('toolSearch').addEventListener('input', e=>filterCatalog(e.target.value));
document.getElementById('toolSearch').addEventListener('keydown', e=>{
  if(e.key==='Enter'){
    const first = document.querySelector('.tool-card:not(.hidden)');
    if(first) location.hash = first.dataset.id;
  }
});
window.addEventListener('hashchange', route);
route();
