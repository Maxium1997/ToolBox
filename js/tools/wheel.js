/* =========================================================
   抽獎轉盤
   儲存原則：
   - 預設只存在記憶體，關閉或重新整理頁面就消失
   - 使用者第一次修改或抽獎時，詢問是否儲存在「這個瀏覽器」（localStorage）
   - 選「不儲存」會立即刪除這個瀏覽器裡已存的轉盤
   - 不會傳到任何伺服器
   ========================================================= */
TB.register('wheel', {
  mount(el){
    const colors = ['#F2A93B','#5FB88A','#E15B4F','#6FA8C7','#B98BD9','#F2D24B','#7EC8B0','#E88B6B'];
    const DEFAULT_ENTRIES = ['iPhone 大獎','折扣券 20%','再抽一次','謝謝參與','神秘小獎','大獎加碼'];
    const STORAGE_KEY = 'toolbox_wheel_saved_v2';
    const LEGACY_KEY = 'toolbox_wheel_state_v1'; // 舊版會自動儲存，改版後一併處理

    let entries = [...DEFAULT_ENTRIES];
    let history = [];
    let currentRotation = 0;
    let spinning = false;
    let saveEnabled = false;   // 使用者同意儲存後才寫入
    let asked = false;         // 本次是否已問過

    el.innerHTML = `
      <div class="restore-banner w-restore" style="display:none;"></div>
      <div class="wheel-layout">
        <div class="wheel-stage">
          <div class="wheel-pointer"></div>
          <canvas id="wheelCanvas" width="320" height="320"></canvas>
        </div>
        <div class="wheel-controls">
          <label>獎項清單（可新增 / 刪除 / 編輯）</label>
          <div class="entry-list w-entries"></div>
          <div class="row" style="margin-top:10px;">
            <button class="btn ghost w-add">+ 新增獎項</button>
            <button class="btn w-spin">開始抽獎</button>
          </div>
          <div class="winner-box w-winner">
            <span class="tag">RESULT</span>
            <div>中獎項目：<span class="name w-winner-name"></span></div>
          </div>
          <div class="history-box">
            <span class="tag">中獎紀錄</span>
            <div class="history-list w-history"></div>
            <div class="row" style="margin-top:12px;">
              <button class="btn ghost w-reset">清除紀錄並重設轉盤</button>
            </div>
          </div>
        </div>
      </div>
      <div class="save-box w-save" style="display:none;"></div>`;

    const $ = s=>el.querySelector(s);
    const canvas = $('#wheelCanvas');
    const ctx = canvas.getContext('2d');
    const spinBtn = $('.w-spin');

    /* ---------- 本機儲存 ---------- */
    function readSaved(){
      try{
        const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
        if(!raw) return null;
        const d = JSON.parse(raw);
        if(!Array.isArray(d.entries)) return null;
        return d;
      }catch(e){ return null; }
    }
    function writeSaved(){
      if(!saveEnabled) return;
      try{
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries, history, currentRotation, savedAt:Date.now() }));
      }catch(e){ /* 無痕模式等情況無法儲存時略過 */ }
    }
    function deleteSaved(){
      try{ localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LEGACY_KEY); }catch(e){}
    }

    function renderSaveBox(){
      const box = $('.w-save');
      if(!asked){ box.style.display = 'none'; return; }
      box.style.display = 'block';
      if(saveEnabled){
        box.innerHTML = `
          <div>● <b>已儲存在這個瀏覽器</b>，之後的修改與中獎紀錄會自動更新，下次開啟可直接沿用。資料只在這台電腦，不會上傳。</div>
          <div>⚠ 使用同一台電腦、同一個瀏覽器的人都看得到，請勿存放機敏資訊。</div>
          <div class="btn-row"><button class="btn ghost sm w-stop">停止儲存並刪除</button></div>`;
        box.querySelector('.w-stop').onclick = ()=>{ saveEnabled = false; deleteSaved(); renderSaveBox(); };
      }else{
        box.innerHTML = `
          <div><b>目前不儲存</b>：關閉或重新整理頁面後，這次的轉盤內容就會消失。</div>
          <div class="btn-row"><button class="btn ghost sm w-enable">改為儲存在這個瀏覽器</button></div>`;
        box.querySelector('.w-enable').onclick = ()=>askSave(true);
      }
    }

    // 第一次修改或抽獎時詢問
    function askSave(force){
      if(asked && !force) return;
      asked = true;
      const box = $('.w-save');
      box.style.display = 'block';
      box.innerHTML = `
        <div><b>要把這次的轉盤內容儲存在這個瀏覽器嗎？</b>下次開啟時可以直接沿用。</div>
        <div>⚠ <b>請勿輸入機敏資訊</b>（例如姓名、電話、身分證字號）。儲存後，使用同一台電腦、同一個瀏覽器的其他人也能看到這些內容。</div>
        <div>資料只存在這台電腦的瀏覽器裡，不會上傳到任何伺服器。</div>
        <div class="btn-row">
          <button class="btn sm w-yes">儲存在這個瀏覽器</button>
          <button class="btn ghost sm w-no">不儲存</button>
        </div>`;
      box.querySelector('.w-yes').onclick = ()=>{ saveEnabled = true; writeSaved(); renderSaveBox(); };
      box.querySelector('.w-no').onclick = ()=>{ saveEnabled = false; deleteSaved(); renderSaveBox(); };
    }

    function changed(){
      if(saveEnabled) writeSaved(); else askSave(false);
    }

    /* ---------- 畫面 ---------- */
    function renderHistory(){
      const list = $('.w-history');
      if(history.length === 0){ list.innerHTML = '<div class="history-empty">尚無中獎紀錄</div>'; return; }
      list.innerHTML = history.map(h=>`
        <div class="history-row">
          <span class="h-name">🏆 ${TB.esc(h.name)}</span>
          <span class="h-time">${TB.esc(h.time)}</span>
        </div>`).join('');
    }

    function renderEntryList(){
      const list = $('.w-entries');
      list.innerHTML = '';
      entries.forEach((val, i)=>{
        const row = document.createElement('div');
        row.className = 'entry-row';
        row.innerHTML = `
          <span class="swatch" style="background:${colors[i % colors.length]}"></span>
          <input type="text" value="${TB.esc(val)}" data-idx="${i}" maxlength="40">
          <button class="rm" data-idx="${i}" title="刪除">✕</button>`;
        list.appendChild(row);
      });
      list.querySelectorAll('input').forEach(inp=>{
        inp.addEventListener('input', e=>{
          entries[+e.target.dataset.idx] = e.target.value;
          drawWheel(); changed();
        });
      });
      list.querySelectorAll('.rm').forEach(btn=>{
        btn.addEventListener('click', e=>{
          if(entries.length <= 2) return;
          entries.splice(+e.target.dataset.idx, 1);
          renderEntryList(); drawWheel(); changed();
        });
      });
    }

    function drawWheel(){
      const n = entries.length;
      const r = canvas.width/2;
      const anglePer = (2*Math.PI)/Math.max(n,1);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.save();
      ctx.translate(r,r);
      for(let i=0;i<n;i++){
        const start = i*anglePer, end = start+anglePer;
        ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,r-4,start,end); ctx.closePath();
        ctx.fillStyle = colors[i % colors.length]; ctx.fill();
        ctx.strokeStyle = '#0B1B33'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save();
        ctx.rotate(start+anglePer/2);
        ctx.textAlign = 'right'; ctx.fillStyle = '#0B1B33';
        ctx.font = '600 13px "Inter", sans-serif';
        ctx.fillText(entries[i].slice(0,12), r-16, 5);
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0,0,20,0,2*Math.PI); ctx.fillStyle = '#0B1B33'; ctx.fill();
      ctx.restore();
    }

    function updateSpinBtn(){
      spinBtn.disabled = entries.length < 2;
      spinBtn.textContent = entries.length < 2 ? '獎項已抽完' : '開始抽獎';
    }

    function setRotationInstant(deg){
      canvas.style.transition = 'none';
      canvas.style.transform = `rotate(${deg}deg)`;
      requestAnimationFrame(()=>{ canvas.style.transition = ''; });
    }

    /* ---------- 操作 ---------- */
    $('.w-add').addEventListener('click', ()=>{
      entries.push('新獎項');
      renderEntryList(); drawWheel(); updateSpinBtn(); changed();
    });

    spinBtn.addEventListener('click', ()=>{
      if(spinning || entries.length < 2) return;
      spinning = true;
      $('.w-winner').classList.remove('show');
      spinBtn.disabled = true;
      const n = entries.length;
      const anglePer = 360/n;
      const winnerIdx = Math.floor(Math.random()*n);
      // 指針在正上方；讓得獎扇形的中心轉到指針位置
      const targetCenter = winnerIdx*anglePer + anglePer/2;
      const finalRotation = currentRotation + 5*360 + (360 - (targetCenter % 360)) + (Math.random()*anglePer*0.6 - anglePer*0.3);
      canvas.style.transform = `rotate(${finalRotation}deg)`;
      currentRotation = finalRotation;

      setTimeout(()=>{
        spinning = false;
        const winnerName = entries[winnerIdx];
        $('.w-winner-name').textContent = winnerName;
        $('.w-winner').classList.add('show');
        history.unshift({ name:winnerName, time:new Date().toLocaleString('zh-TW', { hour12:false }) });
        renderHistory();
        entries.splice(winnerIdx, 1);   // 抽中的獎項從轉盤移除
        renderEntryList(); drawWheel(); updateSpinBtn();
        changed();
      }, 3300);
    });

    // 重設需按兩次確認（不使用瀏覽器 confirm 對話框）
    let resetArmed = null;
    $('.w-reset').addEventListener('click', e=>{
      const btn = e.currentTarget;
      if(!resetArmed){
        btn.textContent = '確定清除？再按一次（無法復原）';
        btn.style.color = 'var(--danger)';
        resetArmed = setTimeout(()=>{ resetArmed = null; btn.textContent = '清除紀錄並重設轉盤'; btn.style.color = ''; }, 4000);
        return;
      }
      clearTimeout(resetArmed); resetArmed = null;
      btn.textContent = '清除紀錄並重設轉盤'; btn.style.color = '';
      entries = [...DEFAULT_ENTRIES]; history = []; currentRotation = 0;
      setRotationInstant(0);
      $('.w-winner').classList.remove('show');
      renderEntryList(); renderHistory(); drawWheel(); updateSpinBtn();
      if(saveEnabled) writeSaved();
    });

    /* ---------- 開啟時：若有上次儲存的轉盤，詢問是否沿用 ---------- */
    const saved = readSaved();
    if(saved){
      const banner = $('.w-restore');
      const when = saved.savedAt ? new Date(saved.savedAt).toLocaleString('zh-TW', { hour12:false }) : '先前';
      banner.style.display = 'flex';
      banner.innerHTML = `
        <span>● 這個瀏覽器有一組上次儲存的轉盤（${saved.entries.length} 個獎項、${(saved.history||[]).length} 筆中獎紀錄，儲存於 ${TB.esc(when)}）。要沿用嗎？</span>
        <span class="btn-row">
          <button class="btn sm w-use">沿用</button>
          <button class="btn ghost sm w-discard">刪除，開新轉盤</button>
        </span>`;
      banner.querySelector('.w-use').onclick = ()=>{
        entries = saved.entries.map(String);
        history = Array.isArray(saved.history) ? saved.history : [];
        currentRotation = typeof saved.currentRotation === 'number' ? saved.currentRotation : 0;
        setRotationInstant(currentRotation);
        saveEnabled = true; asked = true;
        try{ localStorage.removeItem(LEGACY_KEY); }catch(e){}
        writeSaved();
        banner.style.display = 'none';
        renderEntryList(); renderHistory(); drawWheel(); updateSpinBtn(); renderSaveBox();
      };
      banner.querySelector('.w-discard').onclick = ()=>{
        deleteSaved();
        banner.style.display = 'none';
      };
    }

    renderEntryList(); renderHistory(); drawWheel(); updateSpinBtn();
  }
});
