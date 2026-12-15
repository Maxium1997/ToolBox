/* UUID 產生器（v4，使用瀏覽器的安全亂數） */
TB.register('uuid', {
  v4(){
    if(crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map(x=>x.toString(16).padStart(2,'0')).join('');
    return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
  },
  make(n, upper, noDash){
    return Array.from({ length:n }, ()=>{
      let u = this.v4();
      if(noDash) u = u.replace(/-/g,'');
      return upper ? u.toUpperCase() : u;
    });
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div class="row">
          <div style="flex:0 0 160px;min-width:140px;"><label>數量（1–1000）</label><input type="number" class="mono id-n" value="5" min="1" max="1000"></div>
          <div style="flex:0 0 auto;"><button class="btn id-gen">產生</button></div>
        </div>
        <div class="btn-row hint" style="gap:16px;">
          <label style="display:inline;margin:0;"><input type="checkbox" class="id-up"> 大寫</label>
          <label style="display:inline;margin:0;"><input type="checkbox" class="id-nodash"> 不含連字號</label>
        </div>
        <textarea class="mono id-out" style="min-height:200px;" readonly></textarea>
        <div class="btn-row"><button class="btn ghost sm id-copy">全部複製</button></div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function gen(){
      const n = Math.max(1, Math.min(1000, parseInt($('.id-n').value, 10) || 1));
      $('.id-n').value = n;
      $('.id-out').value = self.make(n, $('.id-up').checked, $('.id-nodash').checked).join('\n');
    }
    $('.id-gen').onclick = gen;
    $('.id-up').addEventListener('change', gen);
    $('.id-nodash').addEventListener('change', gen);
    $('.id-copy').onclick = e=>TB.copy($('.id-out').value, e.target);
    gen();
  }
});
