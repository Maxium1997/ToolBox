/* =========================================================
   離線密碼管理
   ・資料以主密碼加密後存在瀏覽器（localStorage），不連任何伺服器
   ・加密：PBKDF2-SHA256（600,000 次）推導金鑰 → AES-256-GCM
   ・每次修改後自動下載備份檔（.csv），整份加密，只有在本工具輸入主密碼才能解開
   ・閒置 10 分鐘自動上鎖，上鎖後記憶體中的明碼資料會清除
   ========================================================= */
TB.register('vault', {
  KEY: 'toolbox_vault_v1',
  META: 'toolbox_vault_meta_v1',
  ITER: 600000,
  IDLE_MS: 10 * 60 * 1000,
  FIELDS: [
    ['name', '名稱'], ['account', '帳號'], ['pw1', '密碼1'], ['pw2', '密碼2'],
    ['site', '網站'], ['note', '備註'], ['path', '檔案連結路徑'],
  ],
  HEADER: 'TOOLBOX-VAULT',

  /* ---------- 加解密 ---------- */
  b64(u8){ let s = ''; for(let i=0; i<u8.length; i+=0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i+0x8000)); return btoa(s); },
  unb64(s){ return Uint8Array.from(atob(s), c=>c.charCodeAt(0)); },
  async derive(password, salt, iter){
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name:'PBKDF2', hash:'SHA-256', salt, iterations:iter }, base, { name:'AES-GCM', length:256 }, false, ['encrypt', 'decrypt']);
  },
  async encrypt(key, text){
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, new TextEncoder().encode(text)));
    return { iv:this.b64(iv), data:this.b64(data) };
  },
  async decrypt(key, iv, data){
    const out = await crypto.subtle.decrypt({ name:'AES-GCM', iv:this.unb64(iv) }, key, this.unb64(data));
    return new TextDecoder().decode(out);
  },

  /* ---------- CSV ---------- */
  csvCell(v){ v = String(v ?? ''); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; },
  toCSV(entries){
    const rows = [this.FIELDS.map(f=>f[1])].concat(entries.map(e=>this.FIELDS.map(f=>e[f[0]] || '')));
    return '\ufeff' + rows.map(r=>r.map(c=>this.csvCell(c)).join(',')).join('\r\n');
  },
  parseCSV(text){
    text = text.replace(/^\ufeff/, '');
    const rows = []; let row = [], cell = '', q = false;
    for(let i=0; i<text.length; i++){
      const c = text[i];
      if(q){
        if(c === '"'){ if(text[i+1] === '"'){ cell += '"'; i++; } else q = false; }
        else cell += c;
      }else if(c === '"') q = true;
      else if(c === ','){ row.push(cell); cell = ''; }
      else if(c === '\n' || c === '\r'){
        if(c === '\r' && text[i+1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      }else cell += c;
    }
    if(cell !== '' || row.length){ row.push(cell); rows.push(row); }
    return rows;
  },
  fromCSV(text){
    const rows = this.parseCSV(text);
    const head = rows.shift() || [];
    const idx = this.FIELDS.map(f=>head.indexOf(f[1]));
    return rows.filter(r=>r.some(c=>c.trim())).map(r=>{
      const e = { id:this.newId(), updated:Date.now() };
      this.FIELDS.forEach((f, i)=>{ e[f[0]] = idx[i] >= 0 ? (r[idx[i]] || '') : ''; });
      return e;
    });
  },
  newId(){ return this.b64(crypto.getRandomValues(new Uint8Array(9))).replace(/[+/=]/g, ''); },

  // 備份檔格式（純文字 .csv）：
  // 第 1 行：TOOLBOX-VAULT,1,PBKDF2-SHA256,<次數>,AES-256-GCM
  // 第 2 行：<salt>,<iv>,<加密後的 CSV 內容>
  async backupText(key, salt, entries){
    const enc = await this.encrypt(key, this.toCSV(entries));
    return `${this.HEADER},1,PBKDF2-SHA256,${this.ITER},AES-256-GCM\r\n${salt},${enc.iv},${enc.data}\r\n`;
  },
  parseBackup(text){
    const lines = text.trim().split(/\r?\n/);
    const h = (lines[0] || '').split(','), b = (lines[1] || '').split(',');
    if(h[0] !== this.HEADER || h[1] !== '1' || b.length !== 3) return null;
    return { iter:+h[3] || this.ITER, salt:b[0], iv:b[1], data:b[2] };
  },

  /* ---------- 小工具 ---------- */
  stamp(d){ const p = n=>String(n).padStart(2,'0'); return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; },
  fmtTime(ms){ return ms ? new Date(ms).toLocaleString('zh-TW', { hour12:false }) : '尚未備份'; },
  genPassword(len){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*-_=+';
    const out = [], a = new Uint32Array(1), lim = Math.floor(0x100000000 / chars.length) * chars.length;
    while(out.length < len){ crypto.getRandomValues(a); if(a[0] < lim) out.push(chars[a[0] % chars.length]); }
    return out.join('');
  },
  strength(pw){
    let pool = 0;
    if(/[a-z]/.test(pw)) pool += 26; if(/[A-Z]/.test(pw)) pool += 26; if(/\d/.test(pw)) pool += 10; if(/[^A-Za-z0-9]/.test(pw)) pool += 32;
    const bits = pw.length * Math.log2(pool || 1);
    return bits >= 80 ? ['強', 'var(--ok)'] : bits >= 55 ? ['中等', '#C98A1E'] : ['弱', 'var(--danger)'];
  },

  mount(el){
    const self = this;
    let key = null, salt = '', entries = null, meta = {}, editing = null, query = '';
    let idleTimer = null, backupTimer = null;

    const load = k=>{ try{ return JSON.parse(localStorage.getItem(k) || 'null'); }catch(e){ return null; } };
    const store = (k, v)=>{ try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } };
    meta = load(self.META) || { autoBackup:true, lastBackupAt:0 };

    el.innerHTML = `
      <style>
        .v-card{padding:16px 18px;background:rgba(255,255,255,0.55);border:1px solid rgba(255,255,255,0.9);border-radius:var(--radius-md);box-shadow:var(--shadow-lo);}
        .v-grid{display:grid;grid-template-columns:110px minmax(0,1fr) max-content;gap:6px 12px;align-items:center;font-size:13px;}
        .v-grid .k{color:var(--ink-soft);font-size:12px;}
        .v-grid .val{word-break:break-all;}
        .v-name{font-weight:700;font-size:16px;color:var(--ink);margin-bottom:10px;display:flex;justify-content:space-between;gap:10px;align-items:center;}
        .v-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr));gap:14px;}
        .v-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px;}
        .v-form .full{grid-column:1/-1;}
        .v-pw{display:flex;gap:6px;align-items:center;}
        .v-pw input{flex:1;}
        @media (max-width:600px){ .v-form{grid-template-columns:1fr;} .v-grid{grid-template-columns:84px minmax(0,1fr) max-content;} }
        .v-mini{font-size:12px;color:var(--ink-soft);}
        .v-gate{max-width:460px;}
      </style>
      <div class="v-root"></div>`;
    const root = el.querySelector('.v-root');
    const $ = s=>root.querySelector(s);
    const msgBox = (t, c)=>t ? `<div class="msg ${c||'info'}">${TB.esc(t)}</div>` : '';

    /* ---------- 儲存與備份 ---------- */
    async function persist(){
      const enc = await self.encrypt(key, JSON.stringify({ entries }));
      const ok = store(self.KEY, { v:1, iter:self.ITER, salt, iv:enc.iv, data:enc.data, updatedAt:Date.now() });
      if(!ok) alertBar('無法寫入瀏覽器儲存空間（可能是無痕模式或空間不足），請立即手動備份。', 'err');
      if(meta.autoBackup){
        clearTimeout(backupTimer);
        backupTimer = setTimeout(()=>backup(true), 2500);   // 連續修改時只備份一次
      }
    }
    async function backup(auto){
      clearTimeout(backupTimer); backupTimer = null;
      if(!key || !entries) return;
      const text = await self.backupText(key, salt, entries);
      const blob = new Blob([text], { type:'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `密碼備份-${self.stamp(new Date())}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 3000);
      meta.lastBackupAt = Date.now(); store(self.META, meta);
      const s = $('.v-backup-time'); if(s) s.textContent = self.fmtTime(meta.lastBackupAt);
      alertBar(auto ? '已自動下載加密備份檔。' : '已下載加密備份檔。', 'ok', 3000);
    }
    let alertT = null;
    function alertBar(t, c, ms){
      const b = $('.v-alert'); if(!b) return;
      b.innerHTML = msgBox(t, c);
      clearTimeout(alertT); if(ms) alertT = setTimeout(()=>{ b.innerHTML = ''; }, ms);
    }

    /* ---------- 上鎖 ---------- */
    function lock(reason){
      if(backupTimer && key && entries) backup(true);   // 有尚未備份的修改，上鎖前先備份
      key = null; entries = null; editing = null; query = '';
      clearTimeout(idleTimer);
      renderGate(reason);
    }
    function touch(){
      if(!key) return;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(()=>lock('閒置超過 10 分鐘，已自動上鎖。'), self.IDLE_MS);
    }
    ['pointerdown', 'keydown'].forEach(t=>el.addEventListener(t, touch));

    /* ---------- 建立／解鎖／還原 ---------- */
    function renderGate(note){
      const vault = load(self.KEY);
      if(!vault){ renderSetup(note); return; }
      root.innerHTML = `
        <div class="stack v-gate">
          ${msgBox(note, 'info')}
          <div>
            <label>主密碼</label>
            <input type="password" class="v-pass" autocomplete="current-password" placeholder="輸入主密碼解鎖">
          </div>
          <div class="btn-row"><button class="btn v-unlock">解鎖</button></div>
          <div class="v-err"></div>
          <details class="v-mini"><summary style="cursor:pointer;">從備份檔還原（會取代這個瀏覽器裡的資料）</summary>${restoreHTML()}</details>
        </div>`;
      const go = async ()=>{
        const pw = $('.v-pass').value;
        if(!pw) return;
        $('.v-unlock').disabled = true; $('.v-unlock').textContent = '解鎖中…';
        try{
          const k = await self.derive(pw, self.unb64(vault.salt), vault.iter || self.ITER);
          const data = JSON.parse(await self.decrypt(k, vault.iv, vault.data));
          key = k; salt = vault.salt; entries = data.entries || [];
          touch(); renderMain();
        }catch(e){
          $('.v-err').innerHTML = msgBox('主密碼錯誤。', 'err');
          $('.v-unlock').disabled = false; $('.v-unlock').textContent = '解鎖';
          $('.v-pass').select();
        }
      };
      $('.v-unlock').onclick = go;
      $('.v-pass').addEventListener('keydown', e=>{ if(e.key === 'Enter') go(); });
      bindRestore(true);
      setTimeout(()=>$('.v-pass') && $('.v-pass').focus(), 50);
    }

    function renderSetup(note){
      root.innerHTML = `
        <div class="stack v-gate">
          ${msgBox(note, 'info')}
          <div class="msg info">第一次使用，請建立主密碼。資料會用主密碼加密後存在這個瀏覽器，備份檔也用它加密。</div>
          <div>
            <label>主密碼（至少 8 個字元，建議 12 個以上）</label>
            <input type="password" class="v-p1" autocomplete="new-password">
            <div class="v-mini v-str" style="margin-top:4px;"></div>
          </div>
          <div><label>再輸入一次</label><input type="password" class="v-p2" autocomplete="new-password"></div>
          <label class="v-mini" style="display:flex;gap:8px;align-items:flex-start;margin:0;">
            <input type="checkbox" class="v-ack" style="margin-top:3px;"> 我了解：忘記主密碼就無法解開資料與備份檔，沒有任何救回方法。
          </label>
          <div class="btn-row"><button class="btn v-create">建立</button></div>
          <div class="v-err"></div>
          <details class="v-mini"><summary style="cursor:pointer;">已有備份檔？從備份檔還原</summary>${restoreHTML()}</details>
        </div>`;
      $('.v-p1').addEventListener('input', ()=>{
        const v = $('.v-p1').value;
        if(!v){ $('.v-str').textContent = ''; return; }
        const [t, c] = self.strength(v);
        $('.v-str').innerHTML = `強度：<b style="color:${c};">${t}</b>`;
      });
      $('.v-create').onclick = async ()=>{
        const p1 = $('.v-p1').value, p2 = $('.v-p2').value;
        const err = t=>{ $('.v-err').innerHTML = msgBox(t, 'err'); };
        if(p1.length < 8) return err('主密碼至少要 8 個字元。');
        if(p1 !== p2) return err('兩次輸入的主密碼不一樣。');
        if(!$('.v-ack').checked) return err('請先勾選確認。');
        const s = crypto.getRandomValues(new Uint8Array(16));
        key = await self.derive(p1, s, self.ITER); salt = self.b64(s); entries = [];
        const enc = await self.encrypt(key, JSON.stringify({ entries }));
        store(self.KEY, { v:1, iter:self.ITER, salt, iv:enc.iv, data:enc.data, updatedAt:Date.now() });
        touch(); renderMain();
      };
      bindRestore(false);
    }

    function restoreHTML(){
      return `
        <div class="stack" style="margin-top:10px;">
          <label class="drop-zone v-rdrop" style="padding:22px;">
            <input type="file" class="v-rfile" accept=".csv,text/csv,text/plain" hidden>
            <span class="drop-title v-rname">點擊選擇備份檔（.csv）</span>
          </label>
          <input type="password" class="v-rpass" placeholder="備份檔的主密碼" autocomplete="off">
          <div class="btn-row"><button class="btn ghost sm v-rgo">還原</button></div>
          <div class="v-rerr"></div>
          <div>還原後，這個瀏覽器的主密碼會變成備份檔的主密碼。</div>
        </div>`;
    }
    function bindRestore(hasVault){
      let armed = false;
      $('.v-rfile').addEventListener('change', ()=>{
        const f = $('.v-rfile').files[0];
        $('.v-rname').textContent = f ? `已選擇：${f.name}` : '點擊選擇備份檔（.csv）';
      });
      $('.v-rgo').onclick = async ()=>{
        const f = $('.v-rfile').files[0], pw = $('.v-rpass').value;
        const err = (t, c)=>{ $('.v-rerr').innerHTML = msgBox(t, c || 'err'); };
        if(!f || !pw) return err('請選擇備份檔並輸入它的主密碼。');
        const b = self.parseBackup(await f.text());
        if(!b) return err('這不是本工具產生的備份檔。');
        let rows, k;
        try{
          k = await self.derive(pw, self.unb64(b.salt), b.iter);
          rows = self.fromCSV(await self.decrypt(k, b.iv, b.data));
        }catch(e){ return err('主密碼錯誤，或備份檔已損壞。'); }
        if(hasVault && !armed){
          armed = true;
          $('.v-rgo').textContent = `確定取代？備份檔有 ${rows.length} 筆，再按一次`;
          $('.v-rgo').style.color = 'var(--danger)';
          return;
        }
        key = k; salt = b.salt; entries = rows;
        await persist();
        touch(); renderMain(); alertBar(`已從備份檔還原 ${rows.length} 筆資料。`, 'ok', 4000);
      };
    }

    /* ---------- 主畫面 ---------- */
    function renderMain(){
      root.innerHTML = `
        <div class="stack">
          <div class="btn-row">
            <input type="text" class="v-q" placeholder="搜尋名稱、帳號、網站、備註" style="flex:1;min-width:200px;" autocomplete="off">
            <button class="btn v-add">＋ 新增</button>
            <button class="btn ghost v-lock">上鎖</button>
          </div>
          <div class="v-alert"></div>
          <div class="v-editor"></div>
          <div class="v-items"></div>
          <div class="result-box stack" style="gap:10px;">
            <div class="btn-row" style="justify-content:space-between;">
              <span class="v-mini">上次備份：<b class="v-backup-time">${TB.esc(self.fmtTime(meta.lastBackupAt))}</b>　共 <b class="v-total"></b> 筆</span>
              <span class="btn-row">
                <label class="v-mini" style="display:inline;margin:0;"><input type="checkbox" class="v-auto" ${meta.autoBackup ? 'checked' : ''}> 每次修改後自動下載備份</label>
                <button class="btn ghost sm v-now">立即備份</button>
              </span>
            </div>
            <details class="v-mini"><summary style="cursor:pointer;">變更主密碼</summary>
              <div class="stack" style="margin-top:10px;max-width:420px;">
                <input type="password" class="v-old" placeholder="目前的主密碼" autocomplete="current-password">
                <input type="password" class="v-new1" placeholder="新主密碼（至少 8 個字元）" autocomplete="new-password">
                <input type="password" class="v-new2" placeholder="再輸入一次新主密碼" autocomplete="new-password">
                <div class="btn-row"><button class="btn ghost sm v-chg">變更</button></div>
                <div class="v-cerr"></div>
                <div>變更後，舊的備份檔仍要用當時的主密碼才能還原。</div>
              </div>
            </details>
            <div class="v-mini">資料只存在這個瀏覽器，並以主密碼加密。備份檔會存到「下載」資料夾，請另外保存到安全的地方。瀏覽器第一次自動下載時可能會詢問是否允許。</div>
          </div>
        </div>`;
      $('.v-q').addEventListener('input', e=>{ query = e.target.value.trim().toLowerCase(); renderItems(); });
      $('.v-add').onclick = ()=>openEditor(null);
      $('.v-lock').onclick = ()=>lock('已上鎖。');
      $('.v-now').onclick = ()=>backup(false);
      $('.v-auto').addEventListener('change', e=>{ meta.autoBackup = e.target.checked; store(self.META, meta); });
      $('.v-chg').onclick = changeMaster;
      renderItems();
    }

    function renderItems(){
      $('.v-total').textContent = entries.length;
      const list = entries.filter(e=>!query || [e.name, e.account, e.site, e.note, e.path].join(' ').toLowerCase().includes(query))
        .sort((a,b)=>(a.name || '').localeCompare(b.name || '', 'zh-Hant'));
      const box = $('.v-items');
      if(!entries.length){ box.innerHTML = '<div class="v-mini" style="padding:20px 4px;">還沒有資料，按「＋ 新增」開始。</div>'; return; }
      if(!list.length){ box.innerHTML = '<div class="v-mini" style="padding:20px 4px;">找不到符合的資料。</div>'; return; }
      const row = (label, value, kind, id)=>{
        if(!value) return '';
        let shown = TB.esc(value), extra = '';
        if(kind === 'pw'){ shown = `<span class="mono v-mask" data-id="${id}">••••••••</span>`; extra = `<button class="btn ghost sm v-show" data-id="${id}">顯示</button>`; }
        if(kind === 'site' && /^https?:\/\//i.test(value)) shown = `<a href="${TB.esc(value)}" target="_blank" rel="noopener noreferrer">${TB.esc(value)}</a>`;
        const copy = kind === 'note' ? '' : `<button class="btn ghost sm v-copy" data-id="${id}">複製</button>`;
        return `<span class="k">${label}</span><span class="val"${kind==='note' ? ' style="white-space:pre-wrap;"' : ''}>${shown}</span><span class="btn-row" style="gap:4px;flex-wrap:nowrap;">${extra}${copy}</span>`;
      };
      box.innerHTML = `<div class="v-list">${list.map(e=>`
        <div class="v-card" data-eid="${e.id}">
          <div class="v-name"><span>${TB.esc(e.name || '（未命名）')}</span>
            <span class="btn-row" style="gap:4px;"><button class="btn ghost sm v-edit">編輯</button><button class="btn ghost sm v-del" style="color:var(--danger);">刪除</button></span></div>
          <div class="v-grid">
            ${row('帳號', e.account, 'text', 'account')}
            ${row('密碼1', e.pw1, 'pw', 'pw1')}
            ${row('密碼2', e.pw2, 'pw', 'pw2')}
            ${row('網站', e.site, 'site', 'site')}
            ${row('備註', e.note, 'note', 'note')}
            ${row('檔案連結路徑', e.path, 'text', 'path')}
          </div>
        </div>`).join('')}</div>`;
      box.querySelectorAll('.v-card').forEach(card=>{
        const e = entries.find(x=>x.id === card.dataset.eid);
        card.querySelectorAll('.v-copy').forEach(b=>b.onclick = ()=>TB.copy(e[b.dataset.id], b));
        card.querySelectorAll('.v-show').forEach(b=>b.onclick = ()=>{
          const m = card.querySelector(`.v-mask[data-id="${b.dataset.id}"]`);
          const on = b.textContent === '顯示';
          m.textContent = on ? e[b.dataset.id] : '••••••••';
          b.textContent = on ? '隱藏' : '顯示';
        });
        card.querySelector('.v-edit').onclick = ()=>openEditor(e);
        let armed = false;
        card.querySelector('.v-del').onclick = async ev=>{
          const b = ev.currentTarget;
          if(!armed){ armed = true; b.textContent = '確定刪除？'; setTimeout(()=>{ armed = false; b.textContent = '刪除'; }, 4000); return; }
          entries = entries.filter(x=>x !== e);
          await persist(); renderItems(); alertBar(`已刪除「${e.name || '未命名'}」。`, 'ok', 3000);
        };
      });
    }

    function openEditor(e){
      editing = e;
      const v = k=>TB.esc(e ? e[k] || '' : '');
      const pwField = (k, label)=>`
        <div><label>${label}</label>
          <div class="v-pw"><input type="password" class="mono v-f-${k}" value="${v(k)}" autocomplete="off">
            <button class="btn ghost sm v-eye" data-k="${k}" title="顯示或隱藏">顯示</button>
            <button class="btn ghost sm v-gen" data-k="${k}" title="產生 16 字元隨機密碼">產生</button></div></div>`;
      $('.v-editor').innerHTML = `
        <div class="v-card stack">
          <div class="v-name"><span>${e ? '編輯' : '新增'}</span></div>
          <div class="v-form">
            <div><label>名稱</label><input type="text" class="v-f-name" value="${v('name')}" autocomplete="off"></div>
            <div><label>帳號</label><input type="text" class="v-f-account" value="${v('account')}" autocomplete="off"></div>
            ${pwField('pw1', '密碼1')}
            ${pwField('pw2', '密碼2')}
            <div class="full"><label>網站</label><input type="text" class="v-f-site" value="${v('site')}" placeholder="https://" autocomplete="off"></div>
            <div class="full"><label>檔案連結路徑</label><input type="text" class="mono v-f-path" value="${v('path')}" placeholder="例如 D:\\文件\\合約.pdf 或 \\\\server\\share\\資料夾" autocomplete="off"></div>
            <div class="full"><label>備註</label><textarea class="v-f-note" style="min-height:80px;">${v('note')}</textarea></div>
          </div>
          <div class="btn-row"><button class="btn v-save">儲存</button><button class="btn ghost v-cancel">取消</button></div>
          <div class="v-ferr"></div>
        </div>`;
      $('.v-editor').querySelectorAll('.v-eye').forEach(b=>b.onclick = ()=>{
        const i = $(`.v-f-${b.dataset.k}`); const show = i.type === 'password';
        i.type = show ? 'text' : 'password'; b.textContent = show ? '隱藏' : '顯示';
      });
      $('.v-editor').querySelectorAll('.v-gen').forEach(b=>b.onclick = ()=>{
        const i = $(`.v-f-${b.dataset.k}`); i.value = self.genPassword(16); i.type = 'text';
        const eye = $(`.v-eye[data-k="${b.dataset.k}"]`); if(eye) eye.textContent = '隱藏';
      });
      $('.v-cancel').onclick = ()=>{ editing = null; $('.v-editor').innerHTML = ''; };
      $('.v-save').onclick = async ()=>{
        const data = {};
        self.FIELDS.forEach(f=>{ data[f[0]] = $(`.v-f-${f[0]}`).value; });
        if(!data.name.trim()){ $('.v-ferr').innerHTML = msgBox('請輸入名稱。', 'err'); return; }
        if(editing) Object.assign(editing, data, { updated:Date.now() });
        else entries.push({ id:self.newId(), updated:Date.now(), ...data });
        const name = data.name;
        editing = null; $('.v-editor').innerHTML = '';
        await persist(); renderItems(); alertBar(`已儲存「${name}」。`, 'ok', 3000);
      };
      $('.v-f-name').focus();
      $('.v-editor').scrollIntoView({ block:'nearest', behavior:'smooth' });
    }

    async function changeMaster(){
      const err = (t, c)=>{ $('.v-cerr').innerHTML = msgBox(t, c || 'err'); };
      const vault = load(self.KEY);
      const old = $('.v-old').value, n1 = $('.v-new1').value, n2 = $('.v-new2').value;
      try{ await self.decrypt(await self.derive(old, self.unb64(vault.salt), vault.iter || self.ITER), vault.iv, vault.data); }
      catch(e){ return err('目前的主密碼錯誤。'); }
      if(n1.length < 8) return err('新主密碼至少要 8 個字元。');
      if(n1 !== n2) return err('兩次輸入的新主密碼不一樣。');
      const s = crypto.getRandomValues(new Uint8Array(16));
      key = await self.derive(n1, s, self.ITER); salt = self.b64(s);
      await persist();
      ['.v-old', '.v-new1', '.v-new2'].forEach(q=>{ $(q).value = ''; });
      err('已變更主密碼，並重新加密資料。', 'ok');
    }

    renderGate();
  }
});
