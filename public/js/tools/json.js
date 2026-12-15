/* JSON 格式化 / 壓縮 / 驗證 */
TB.register('json', {
  // 從瀏覽器的錯誤訊息推算錯誤位置（各瀏覽器訊息格式不同）
  errorPos(text, err){
    const m = String(err.message);
    let line, col;
    const lc = m.match(/line (\d+) column (\d+)/i);
    const pos = m.match(/position (\d+)/i);
    if(lc){ line = +lc[1]; col = +lc[2]; }
    else if(pos){
      const p = +pos[1];
      const before = text.slice(0, p).split('\n');
      line = before.length; col = before[before.length-1].length + 1;
    }
    return line ? { line, col } : null;
  },
  // 攤平巢狀物件：{a:{b:1}} → {'a.b':1}；陣列轉成文字
  flatten(obj, prefix, out){
    out = out || {};
    for(const [k, v] of Object.entries(obj)){
      const key = prefix ? prefix + '.' + k : k;
      if(v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) this.flatten(v, key, out);
      else if(Array.isArray(v)) out[key] = v.every(x=>x===null || typeof x !== 'object') ? v.join(', ') : JSON.stringify(v);
      else if(v && typeof v === 'object') out[key] = '';
      else out[key] = v;
    }
    return out;
  },
  // JSON → 二維陣列（第一列為欄位名稱）；回傳 { rows, source }
  toRows(data){
    let list = data, source = '';
    if(data && typeof data === 'object' && !Array.isArray(data)){
      const arrKeys = Object.keys(data).filter(k=>Array.isArray(data[k]) && data[k].length && data[k].every(x=>x && typeof x === 'object' && !Array.isArray(x)));
      if(arrKeys.length === 1){ list = data[arrKeys[0]]; source = arrKeys[0]; }
      else list = [data];
    }
    if(!Array.isArray(list)) list = [list];
    const objs = list.map(x=>(x && typeof x === 'object' && !Array.isArray(x)) ? this.flatten(x) : { value: Array.isArray(x) ? JSON.stringify(x) : x });
    const headers = [];
    objs.forEach(o=>Object.keys(o).forEach(k=>{ if(!headers.includes(k)) headers.push(k); }));
    return { rows: [headers, ...objs.map(o=>headers.map(h=>o[h] === undefined ? '' : o[h]))], source };
  },
  format(text, indent){
    const obj = JSON.parse(text);
    return indent === 0 ? JSON.stringify(obj) : JSON.stringify(obj, null, indent === 'tab' ? '\t' : indent);
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <div>
          <label>輸入 JSON</label>
          <textarea class="mono j-in" style="min-height:200px;" placeholder='{"name":"範例","items":[1,2,3]}'></textarea>
        </div>
        <div class="btn-row">
          <button class="btn j-fmt">美化</button>
          <button class="btn ghost j-min">壓縮成一行</button>
          <button class="btn ghost j-chk">只檢查格式</button>
          <button class="btn ghost j-xlsx">轉成 Excel</button>
          <select class="j-indent" style="width:auto;padding-top:9px;padding-bottom:9px;">
            <option value="2">縮排 2 格</option>
            <option value="4">縮排 4 格</option>
            <option value="tab">縮排 Tab</option>
          </select>
        </div>
        <div class="j-msg"></div>
        <div>
          <label>結果</label>
          <textarea class="mono j-out" style="min-height:200px;" readonly></textarea>
        </div>
        <div class="btn-row">
          <button class="btn ghost sm j-copy">複製結果</button>
          <button class="btn ghost sm j-clear">清除</button>
        </div>
        <div class="j-excel hidden stack">
          <div class="result-box scroll-x j-preview"></div>
          <div class="btn-row"><button class="btn j-dl">下載 Excel（.xlsx）</button><span class="hint j-info"></span></div>
        </div>
      </div>`;
    const $ = s=>el.querySelector(s);
    const msg = (t, c)=>{ $('.j-msg').innerHTML = t ? `<div class="msg ${c}">${TB.esc(t)}</div>` : ''; };
    function run(indent, outputResult){
      const text = $('.j-in').value;
      if(!text.trim()){ msg('請先輸入 JSON。', 'info'); return; }
      try{
        const out = self.format(text, indent);
        if(outputResult) $('.j-out').value = out;
        msg(outputResult ? '格式正確。' : '格式正確，沒有錯誤。', 'ok');
      }catch(e){
        const p = self.errorPos(text, e);
        msg(p ? `格式錯誤：第 ${p.line} 行、第 ${p.col} 個字元附近。常見原因：多了逗號、少了引號、用了單引號。` : '格式錯誤：無法解析這段 JSON。', 'err');
      }
    }
    const ind = ()=>{ const v = $('.j-indent').value; return v==='tab' ? 'tab' : +v; };
    $('.j-fmt').onclick = ()=>run(ind(), true);
    $('.j-min').onclick = ()=>run(0, true);
    $('.j-chk').onclick = ()=>run(2, false);
    $('.j-copy').onclick = e=>TB.copy($('.j-out').value, e.target);
    $('.j-clear').onclick = ()=>{ $('.j-in').value=''; $('.j-out').value=''; msg(''); $('.j-excel').classList.add('hidden'); };

    let excelRows = null;
    $('.j-xlsx').onclick = async ()=>{
      const text = $('.j-in').value;
      if(!text.trim()){ msg('請先輸入 JSON。', 'info'); return; }
      let data;
      try{ data = JSON.parse(text); }
      catch(e){ const p = self.errorPos(text, e); msg(p ? `格式錯誤：第 ${p.line} 行、第 ${p.col} 個字元附近。` : '格式錯誤，無法轉換。', 'err'); return; }
      await TB.loadScript('js/lib/xlsx-lite.js');
      const r = self.toRows(data);
      excelRows = r.rows;
      const head = r.rows[0], body = r.rows.slice(1);
      $('.j-preview').innerHTML = `<table class="data-table"><tr>${head.map(h=>`<th>${TB.esc(h)}</th>`).join('')}</tr>${
        body.slice(0, 20).map(row=>`<tr>${row.map(v=>`<td>${TB.esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
      $('.j-info').textContent = `共 ${body.length} 列、${head.length} 欄` + (body.length > 20 ? '（預覽前 20 列）' : '') + (r.source ? `，取自「${r.source}」` : '');
      $('.j-excel').classList.remove('hidden');
      msg('');
    };
    $('.j-dl').onclick = ()=>{
      if(!excelRows) return;
      const url = URL.createObjectURL(TB.xlsx(excelRows, 'JSON'));
      const a = document.createElement('a');
      a.href = url; a.download = 'json.xlsx'; a.click();
      setTimeout(()=>URL.revokeObjectURL(url), 1000);
    };
  }
});
