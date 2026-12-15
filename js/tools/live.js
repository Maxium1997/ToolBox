/* HTML 即時展示：檔案只在瀏覽器內讀取，不會上傳 */
TB.register('live', {
  mount(el){
    el.innerHTML = `
      <label class="drop-zone">
        <input type="file" class="l-file" accept=".html,.htm,text/html" hidden>
        <span class="drop-title">拖曳 .html 檔到這裡，或點擊選擇檔案（檔案只在你的瀏覽器內開啟）</span>
      </label>
      <div class="live-bar hidden">
        <span class="live-name"></span>
        <div class="live-sizes">
          <button class="size-btn active" data-w="100%">自適應</button>
          <button class="size-btn" data-w="1280px">桌機</button>
          <button class="size-btn" data-w="768px">平板</button>
          <button class="size-btn" data-w="390px">手機</button>
        </div>
        <div class="live-actions">
          <button class="btn ghost l-reload">重新載入</button>
          <button class="btn ghost l-full">全螢幕</button>
          <button class="btn ghost l-clear">清除</button>
        </div>
      </div>
      <div class="live-stage hidden">
        <iframe sandbox="allow-scripts allow-forms allow-modals allow-popups" referrerpolicy="no-referrer"></iframe>
      </div>`;
    const $ = s=>el.querySelector(s);
    const drop = $('.drop-zone'), file = $('.l-file'), frame = $('iframe');
    const bar = $('.live-bar'), stage = $('.live-stage');
    let html = '';

    function show(name, content){
      html = content;
      frame.srcdoc = content;
      $('.live-name').textContent = name;
      bar.classList.remove('hidden'); stage.classList.remove('hidden');
    }
    function read(f){
      if(!f) return;
      if(!/\.html?$/i.test(f.name) && f.type !== 'text/html'){ drop.querySelector('.drop-title').textContent = '只能預覽 .html 檔，請重新選擇'; return; }
      f.text().then(c=>show(f.name, c));
    }
    file.addEventListener('change', e=>{ read(e.target.files[0]); e.target.value=''; });
    ['dragenter','dragover'].forEach(t=>drop.addEventListener(t, e=>{ e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave','drop'].forEach(t=>drop.addEventListener(t, e=>{ e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e=>read(e.dataTransfer.files[0]));

    el.querySelectorAll('.size-btn').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        el.querySelectorAll('.size-btn').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        frame.style.width = btn.dataset.w;
      });
    });
    $('.l-reload').addEventListener('click', ()=>{ frame.srcdoc=''; requestAnimationFrame(()=>{ frame.srcdoc = html; }); });
    $('.l-full').addEventListener('click', ()=>{
      if(stage.requestFullscreen) stage.requestFullscreen();
      else if(stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
    });
    $('.l-clear').addEventListener('click', ()=>{
      html=''; frame.srcdoc='';
      bar.classList.add('hidden'); stage.classList.add('hidden');
    });
  }
});
