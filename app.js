/* =========================================================
   TOOLBOX 頁面邏輯（QR Code 產生器 + 抽獎轉盤）
   本檔案為此頁面專屬功能邏輯，須與 style.css 搭配使用。
   若要在新工具頁面沿用「Liquid Glass」風格，只需引入 style.css
   並依循相同的 class 命名（.panel、.btn、nav button 等）。
   ========================================================= */

/* ---------- TAB SWITCHING ---------- */
document.querySelectorAll('.tool-tab').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.tool-tab').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tool-'+btn.dataset.tool).classList.add('active');
  });
});

/* ---------- MODULE 01: QR CODE ---------- */
let qrObj = null;
function genQR(){
  const val = document.getElementById('qrInput').value.trim();
  if(!val){ return; }
  const box = document.getElementById('qrCanvasBox');
  box.innerHTML = '';
  qrObj = new QRCode(box, {
    text: val,
    width: 200,
    height: 200,
    colorDark: "#0B1B33",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H
  });
  document.getElementById('qrContentLabel').textContent = val;
  document.getElementById('qrOutput').classList.remove('hidden');
}
document.getElementById('qrGenBtn').addEventListener('click', genQR);
document.getElementById('qrInput').addEventListener('keydown', e=>{ if(e.key==='Enter') genQR(); });

document.getElementById('qrDownloadBtn').addEventListener('click', ()=>{
  const img = document.querySelector('#qrCanvasBox img');
  const canvas = document.querySelector('#qrCanvasBox canvas');
  const src = canvas ? canvas.toDataURL('image/png') : (img ? img.src : null);
  if(!src) return;
  const a = document.createElement('a');
  a.href = src;
  a.download = 'qrcode.png';
  a.click();
});

/* ---------- MODULE 02: LOTTERY WHEEL ---------- */
const colors = ['#F2A93B','#5FB88A','#E15B4F','#6FA8C7','#B98BD9','#F2D24B','#7EC8B0','#E88B6B'];
const DEFAULT_ENTRIES = ['iPhone 大獎','折扣券 20%','再抽一次','謝謝參與','神秘小獎','大獎加碼'];
const STORAGE_KEY = 'toolbox_wheel_state_v1';

let entries = [...DEFAULT_ENTRIES];
let history = []; // [{name, time}]
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
let currentRotation = 0;
let spinning = false;

/* --- 本機暫存：讀取 / 寫入 --- */
function saveState(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      entries, history, currentRotation, savedAt: Date.now()
    }));
  }catch(e){ /* 儲存失敗（例如無痕模式）時靜默略過，不影響操作 */ }
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return false;
    const data = JSON.parse(raw);
    if(Array.isArray(data.entries) && data.entries.length >= 2){
      entries = data.entries;
    }
    if(Array.isArray(data.history)){
      history = data.history;
    }
    if(typeof data.currentRotation === 'number'){
      currentRotation = data.currentRotation;
    }
    return true;
  }catch(e){
    return false;
  }
}

function renderHistory(){
  const list = document.getElementById('historyList');
  if(history.length === 0){
    list.innerHTML = '<div class="history-empty">尚無中獎紀錄</div>';
    return;
  }
  list.innerHTML = history.map(h => `
    <div class="history-row">
      <span class="h-name">🏆 ${h.name}</span>
      <span class="h-time">${h.time}</span>
    </div>
  `).join('');
}

function renderEntryList(){
  const list = document.getElementById('entryList');
  list.innerHTML = '';
  entries.forEach((val, i)=>{
    const row = document.createElement('div');
    row.className = 'entry-row';
    row.innerHTML = `
      <span class="swatch" style="background:${colors[i % colors.length]}"></span>
      <input type="text" value="${val.replace(/"/g,'&quot;')}" data-idx="${i}">
      <button class="rm" data-idx="${i}">✕</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll('input').forEach(inp=>{
    inp.addEventListener('input', e=>{
      entries[+e.target.dataset.idx] = e.target.value;
      drawWheel();
      saveState();
    });
  });
  list.querySelectorAll('.rm').forEach(btn=>{
    btn.addEventListener('click', e=>{
      if(entries.length <= 2) return;
      entries.splice(+e.target.dataset.idx, 1);
      renderEntryList();
      drawWheel();
      saveState();
    });
  });
}

function drawWheel(){
  const n = entries.length;
  const r = canvas.width/2;
  const anglePer = (2*Math.PI)/n;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(r,r);
  for(let i=0;i<n;i++){
    const start = i*anglePer;
    const end = start+anglePer;
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.arc(0,0,r-4,start,end);
    ctx.closePath();
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
    ctx.strokeStyle = '#0B1B33';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.rotate(start+anglePer/2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0B1B33';
    ctx.font = '600 13px "Inter", sans-serif';
    ctx.fillText(entries[i].slice(0,12), r-16, 5);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0,0,20,0,2*Math.PI);
  ctx.fillStyle = '#0B1B33';
  ctx.fill();
  ctx.restore();
}

document.getElementById('addEntryBtn').addEventListener('click', ()=>{
  entries.push('新獎項');
  renderEntryList();
  drawWheel();
  saveState();
});

document.getElementById('spinBtn').addEventListener('click', ()=>{
  if(spinning || entries.length < 2) return;
  spinning = true;
  document.getElementById('winnerBox').classList.remove('show');
  document.getElementById('spinBtn').disabled = true;

  const n = entries.length;
  const anglePer = 360/n;
  const winnerIdx = Math.floor(Math.random()*n);
  // pointer is at top (0deg). Segment i center angle = i*anglePer + anglePer/2 (from 0deg clockwise)
  // We need the wheel to rotate so that winner segment center lands at top.
  const targetCenter = winnerIdx*anglePer + anglePer/2;
  const spins = 5*360;
  const finalRotation = currentRotation + spins + (360 - (targetCenter % 360)) + (Math.random()*anglePer*0.6 - anglePer*0.3);

  canvas.style.transform = `rotate(${finalRotation}deg)`;
  currentRotation = finalRotation;

  setTimeout(()=>{
    spinning = false;
    const winnerName = entries[winnerIdx];

    // 顯示本輪結果
    document.getElementById('winnerName').textContent = winnerName;
    document.getElementById('winnerBox').classList.add('show');

    // 記錄到中獎紀錄
    history.unshift({
      name: winnerName,
      time: new Date().toLocaleString('zh-TW', { hour12:false })
    });
    renderHistory();

    // 從轉盤移除該選項
    entries.splice(winnerIdx, 1);
    renderEntryList();
    drawWheel();

    // 若剩不到 2 個選項，暫停抽獎
    document.getElementById('spinBtn').disabled = entries.length < 2;
    if(entries.length < 2){
      document.getElementById('spinBtn').textContent = '獎項已抽完';
    }

    saveState();
  }, 3300);
});

document.getElementById('resetWheelBtn').addEventListener('click', ()=>{
  if(!confirm('確定要清除中獎紀錄並把轉盤重設為預設獎項嗎？此動作無法復原。')) return;
  entries = [...DEFAULT_ENTRIES];
  history = [];
  currentRotation = 0;
  canvas.style.transition = 'none';
  canvas.style.transform = 'rotate(0deg)';
  requestAnimationFrame(()=>{ canvas.style.transition = ''; });
  document.getElementById('winnerBox').classList.remove('show');
  document.getElementById('spinBtn').disabled = false;
  document.getElementById('spinBtn').textContent = '開始抽獎';
  renderEntryList();
  renderHistory();
  drawWheel();
  saveState();
});

document.getElementById('dismissRestoreBtn').addEventListener('click', ()=>{
  document.getElementById('restoreBanner').style.display = 'none';
});

/* --- 初始化：優先還原本機暫存的轉盤狀態 --- */
const restored = loadState();
if(restored){
  document.getElementById('restoreBanner').style.display = 'flex';
  canvas.style.transition = 'none';
  canvas.style.transform = `rotate(${currentRotation}deg)`;
  requestAnimationFrame(()=>{ canvas.style.transition = ''; });
}
document.getElementById('spinBtn').disabled = entries.length < 2;
if(entries.length < 2){
  document.getElementById('spinBtn').textContent = '獎項已抽完';
}
renderEntryList();
renderHistory();
drawWheel();

/* ---------- MODULE 03: LIVE PREVIEW ---------- */
const liveDrop = document.getElementById('liveDrop');
const liveFile = document.getElementById('liveFile');
const liveFrame = document.getElementById('liveFrame');
const liveStage = document.getElementById('liveStage');
const liveBar = document.getElementById('liveBar');
let liveHTML = '';

function showLive(name, html){
  liveHTML = html;
  liveFrame.srcdoc = html;
  document.getElementById('liveName').textContent = name;
  liveBar.classList.remove('hidden');
  liveStage.classList.remove('hidden');
}

function readLive(file){
  if(!file) return;
  if(!/\.html?$/i.test(file.name) && file.type !== 'text/html'){
    alert('請選擇 .html 檔');
    return;
  }
  file.text().then(html => showLive(file.name, html));
}

liveFile.addEventListener('change', e=>{ readLive(e.target.files[0]); e.target.value = ''; });
['dragenter','dragover'].forEach(t=>liveDrop.addEventListener(t, e=>{ e.preventDefault(); liveDrop.classList.add('over'); }));
['dragleave','drop'].forEach(t=>liveDrop.addEventListener(t, e=>{ e.preventDefault(); liveDrop.classList.remove('over'); }));
liveDrop.addEventListener('drop', e=>readLive(e.dataTransfer.files[0]));

document.querySelectorAll('#liveSizes .size-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('#liveSizes .size-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    liveFrame.style.width = btn.dataset.w;
  });
});

document.getElementById('liveReload').addEventListener('click', ()=>{
  liveFrame.srcdoc = '';
  requestAnimationFrame(()=>{ liveFrame.srcdoc = liveHTML; });
});

document.getElementById('liveFull').addEventListener('click', ()=>{
  if(liveStage.requestFullscreen) liveStage.requestFullscreen();
  else if(liveStage.webkitRequestFullscreen) liveStage.webkitRequestFullscreen();
});

document.getElementById('liveClear').addEventListener('click', ()=>{
  liveHTML = '';
  liveFrame.srcdoc = '';
  liveBar.classList.add('hidden');
  liveStage.classList.add('hidden');
});
