/* 產生單一工具的獨立 HTML 檔：樣式、字型、函式庫、工具程式全部內嵌，離線也能用 */
(function(){
  // 各工具需要的額外檔案（依載入順序）
  const DEPS = {
    'qr':        ['assets/vendor/qrcode.min.js'],
    'hash':      ['assets/vendor/spark-md5.min.js', 'js/lib/xlsx-lite.js'],
    'zh-convert':['assets/vendor/opencc-full.js'],
    'json':      ['js/lib/xlsx-lite.js'],
  };
  const FONTS = ['inter-latin-400-normal','inter-latin-500-normal','inter-latin-600-normal','inter-latin-700-normal',
                 'jetbrains-mono-latin-400-normal','jetbrains-mono-latin-500-normal','jetbrains-mono-latin-600-normal'];

  const text = async p=>{ const r = await fetch(p); if(!r.ok) throw new Error(p); return r.text(); };
  const dataUri = async p=>{
    const r = await fetch(p); if(!r.ok) throw new Error(p);
    const blob = await r.blob();
    return new Promise(res=>{ const fr = new FileReader(); fr.onload = ()=>res(fr.result); fr.readAsDataURL(blob); });
  };
  // 內嵌 <script> 時避免提早結束標籤
  const safe = s=>s.replace(/<\/script/gi, '<\\/script');

  // 獨立檔裡的最小核心：與 core.js 的 TB 介面相同
  const MINI_CORE = `
const TB = {
  tools:{},
  register(id, impl){ this.tools[id] = impl; },
  esc(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  loadScript(){ return Promise.resolve(); },
  async copy(text, btn){
    try{ await navigator.clipboard.writeText(text); }
    catch(e){ const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); }catch(_){} ta.remove(); }
    if(btn){ const old = btn.textContent; btn.textContent = '已複製 ✓'; setTimeout(()=>{ btn.textContent = old; }, 1200); }
  },
};
window.TB = TB;`;

  async function build(meta, catName){
    let css = await text('style.css');
    for(const f of FONTS){
      const uri = await dataUri(`assets/fonts/${f}.woff2`);
      css = css.split(`url('assets/fonts/${f}.woff2')`).join(`url('${uri}')`);
    }
    const deps = await Promise.all((DEPS[meta.id] || []).map(text));
    const tool = await text(`js/tools/${meta.id}.js`);
    const url = `https://toolbox.dotwebsite.cc/#${meta.id}`;
    return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${TB.esc(meta.name)} — TOOLBOX</title>
<style>${css}</style>
</head>
<body>
<div class="blob-field"><div class="blob blob-a"></div><div class="blob blob-b"></div><div class="blob blob-c"></div></div>
<div class="wrap">
  <section class="panel active">
    <div class="panel-head">
      <div>
        <span class="tag">${TB.esc(catName)}</span>
        <h2>${TB.esc(meta.en)}</h2>
      </div>
    </div>
    <div class="panel-body" id="toolBody"></div>
  </section>
  <footer>FROM <a href="${url}" style="color:inherit;">toolbox.dotwebsite.cc</a> — RUNS IN YOUR BROWSER</footer>
</div>
<script>${safe(MINI_CORE)}</script>
${deps.map(d=>`<script>${safe(d)}</script>`).join('\n')}
<script>${safe(tool)}</script>
<script>TB.tools[${JSON.stringify(meta.id)}].mount(document.getElementById('toolBody'));</script>
</body>
</html>`;
  }

  TB.standalone = {
    cache:{},
    async file(meta, catName){
      if(!this.cache[meta.id]){
        const html = await build(meta, catName);
        this.cache[meta.id] = new File([html], `toolbox-${meta.id}.html`, { type:'text/html' });
      }
      return this.cache[meta.id];
    },
    download(file){
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 2000);
    },
  };
})();
