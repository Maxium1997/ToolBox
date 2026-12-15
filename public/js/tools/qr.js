/* QR Code 產生器 */
TB.register('qr', {
  mount(el){
    el.innerHTML = `
      <div class="row">
        <div>
          <label>輸入網址或文字</label>
          <input type="text" class="qr-input" placeholder="https://example.com" value="https://dotwebsite.cc">
        </div>
        <div style="flex:0 0 auto;">
          <button class="btn qr-gen">產生 QR CODE</button>
        </div>
      </div>
      <div class="qr-output hidden" style="margin-top:24px;display:flex;align-items:center;gap:24px;flex-wrap:wrap;border-top:1px solid rgba(255,255,255,0.6);padding-top:24px;">
        <div class="qr-box" style="background:#fff;padding:14px;line-height:0;border-radius:var(--radius-md);box-shadow:var(--shadow-md);"></div>
        <div class="qr-meta">
          <div><b>內容：</b><span class="qr-label"></span></div>
          <div style="margin-top:10px;"><button class="btn ghost qr-dl">下載 PNG</button></div>
        </div>
      </div>`;
    const input = el.querySelector('.qr-input');
    const box = el.querySelector('.qr-box');
    const out = el.querySelector('.qr-output');
    const ready = TB.loadScript('assets/vendor/qrcode.min.js');

    async function gen(){
      const val = input.value.trim();
      if(!val) return;
      await ready;
      box.innerHTML = '';
      new QRCode(box, { text:val, width:200, height:200, colorDark:'#0B1B33', colorLight:'#ffffff', correctLevel:QRCode.CorrectLevel.H });
      el.querySelector('.qr-label').textContent = val;
      out.classList.remove('hidden');
    }
    el.querySelector('.qr-gen').addEventListener('click', gen);
    input.addEventListener('keydown', e=>{ if(e.key==='Enter') gen(); });
    el.querySelector('.qr-dl').addEventListener('click', ()=>{
      const canvas = box.querySelector('canvas');
      const img = box.querySelector('img');
      const src = canvas ? canvas.toDataURL('image/png') : (img ? img.src : null);
      if(!src) return;
      const a = document.createElement('a');
      a.href = src; a.download = 'qrcode.png'; a.click();
    });
  }
});
