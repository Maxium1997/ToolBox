/* 文字比對：以行為單位比對（Myers 演算法），修改的行再逐字標出差異 */
TB.register('diff', {
  // 回傳 [{op:'eq'|'del'|'ins', v}]
  myers(a, b, eq){
    eq = eq || ((x,y)=>x===y);
    const n = a.length, m = b.length, max = n + m, off = max;
    const v = new Int32Array(2*max + 2), trace = [];
    const limit = Math.min(max, 6000);  // 差異過多時停止，避免占用過多記憶體
    for(let d=0; d<=limit; d++){
      trace.push(v.slice(off-d-1 < 0 ? 0 : off-d-1, off+d+2));
      for(let k=-d; k<=d; k+=2){
        let x = (k === -d || (k !== d && v[off+k-1] < v[off+k+1])) ? v[off+k+1] : v[off+k-1] + 1;
        let y = x - k;
        while(x < n && y < m && eq(a[x], b[y])){ x++; y++; }
        v[off+k] = x;
        if(x >= n && y >= m) return this.backtrack(trace, a, b, d, off);
      }
    }
    throw new Error('too-different');
  },
  backtrack(trace, a, b, d, off){
    const out = [];
    let x = a.length, y = b.length;
    for(; d >= 0; d--){
      const t = trace[d], k = x - y, base = Math.max(0, off-d-1) - off;  // t[i] 對應 v[off + base + i]
      const g = kk=>t[kk - base];
      const prevK = (k === -d || (k !== d && g(k-1) < g(k+1))) ? k+1 : k-1;
      const px = g(prevK), py = px - prevK;
      while(x > px && y > py){ out.push({ op:'eq', v:a[x-1], b:b[y-1] }); x--; y--; }
      if(d > 0){
        if(x === px) out.push({ op:'ins', v:b[y-1] }); else out.push({ op:'del', v:a[x-1] });
        x = px; y = py;
      }
    }
    return out.reverse();
  },
  // 將連續的刪除＋新增配對成「修改」
  lines(oldText, newText, opts){
    opts = opts || {};
    const A = oldText.split(/\r\n|\r|\n/), B = newText.split(/\r\n|\r|\n/);
    const norm = s=>opts.trim ? s.trim().replace(/\s+/g,' ') : s;
    const ops = this.myers(A, B, (x,y)=>norm(x)===norm(y));
    const rows = [];
    let la = 0, lb = 0;
    for(let i=0; i<ops.length; ){
      if(ops[i].op === 'eq'){ la++; lb++; rows.push({ t:'eq', a:ops[i].v, b:ops[i].b, na:la, nb:lb }); i++; continue; }
      const dels = [], ins = [];
      while(i < ops.length && ops[i].op !== 'eq'){ (ops[i].op==='del' ? dels : ins).push(ops[i].v); i++; }
      const pair = Math.min(dels.length, ins.length);
      for(let j=0; j<Math.max(dels.length, ins.length); j++){
        if(j < pair){ la++; lb++; rows.push({ t:'mod', a:dels[j], b:ins[j], na:la, nb:lb }); }
        else if(j < dels.length){ la++; rows.push({ t:'del', a:dels[j], na:la }); }
        else { lb++; rows.push({ t:'ins', b:ins[j], nb:lb }); }
      }
    }
    return rows;
  },
  // 單行逐字差異 → { a:html, b:html }
  chars(a, b){
    const A = [...a], B = [...b];
    if(A.length * B.length > 4e6) return { a:TB.esc(a), b:TB.esc(b) };
    let ops;
    try{ ops = this.myers(A, B); }catch(e){ return { a:TB.esc(a), b:TB.esc(b) }; }
    let ha = '', hb = '';
    for(const o of ops){
      const c = TB.esc(o.v);
      if(o.op==='eq'){ ha += TB.esc(o.v); hb += TB.esc(o.b); }
      else if(o.op==='del') ha += `<mark class="d-del">${c}</mark>`;
      else hb += `<mark class="d-ins">${c}</mark>`;
    }
    return { a:ha, b:hb };
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <style>
        .d-table{border-collapse:collapse;width:100%;font-family:'JetBrains Mono',monospace;font-size:12.5px;table-layout:fixed;}
        .d-table td{padding:3px 8px;vertical-align:top;white-space:pre-wrap;word-break:break-all;}
        .d-table td.n{width:44px;color:var(--ink-faint);text-align:right;user-select:none;}
        .d-table tr.del td.a, .d-table tr.mod td.a{background:rgba(225,104,92,0.1);}
        .d-table tr.ins td.b, .d-table tr.mod td.b{background:rgba(63,174,127,0.12);}
        mark.d-del{background:rgba(225,104,92,0.35);color:inherit;border-radius:2px;}
        mark.d-ins{background:rgba(63,174,127,0.4);color:inherit;border-radius:2px;}
        .d-sum{font-size:13px;}
      </style>
      <div class="stack">
        <div class="two-col">
          <div><label>原始文字</label><textarea class="mono d-a" style="min-height:200px;" placeholder="修改前"></textarea></div>
          <div><label>修改後文字</label><textarea class="mono d-b" style="min-height:200px;" placeholder="修改後"></textarea></div>
        </div>
        <div class="btn-row">
          <button class="btn d-run">比對</button>
          <label class="hint" style="display:inline;margin:0 0 0 6px;"><input type="checkbox" class="d-trim"> 忽略空白差異</label>
          <label class="hint" style="display:inline;margin:0 0 0 6px;"><input type="checkbox" class="d-only" checked> 只顯示有差異的行</label>
        </div>
        <div class="d-out"></div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function run(){
      let rows;
      try{ rows = self.lines($('.d-a').value, $('.d-b').value, { trim:$('.d-trim').checked }); }
      catch(e){ $('.d-out').innerHTML = '<div class="msg err">兩段文字差異太多，無法逐行比對。</div>'; return; }
      const cnt = { mod:0, del:0, ins:0 };
      rows.forEach(r=>{ if(r.t!=='eq') cnt[r.t]++; });
      const only = $('.d-only').checked;
      const show = only ? rows.filter((r,i)=>r.t!=='eq' || [rows[i-1],rows[i+1]].some(x=>x && x.t!=='eq')) : rows;
      if(!cnt.mod && !cnt.del && !cnt.ins){ $('.d-out').innerHTML = '<div class="msg ok">兩段文字相同，沒有差異。</div>'; return; }
      let prev = -1;
      const body = show.map(r=>{
        const idx = rows.indexOf(r);
        const gap = only && prev >= 0 && idx > prev + 1 ? '<tr><td class="n">⋯</td><td></td><td class="n">⋯</td><td></td></tr>' : '';
        prev = idx;
        let a = r.a !== undefined ? TB.esc(r.a) : '', b = r.b !== undefined ? TB.esc(r.b) : '';
        if(r.t === 'mod'){ const c = self.chars(r.a, r.b); a = c.a; b = c.b; }
        return gap + `<tr class="${r.t}"><td class="n">${r.na||''}</td><td class="a">${a}</td><td class="n">${r.nb||''}</td><td class="b">${b}</td></tr>`;
      }).join('');
      $('.d-out').innerHTML = `
        <div class="d-sum" style="margin-bottom:10px;">修改 <b>${cnt.mod}</b> 行　刪除 <b style="color:var(--danger)">${cnt.del}</b> 行　新增 <b style="color:var(--ok)">${cnt.ins}</b> 行</div>
        <div class="result-box scroll-x" style="padding:8px;"><table class="d-table">${body}</table></div>`;
    }
    $('.d-run').onclick = run;
    $('.d-only').addEventListener('change', ()=>{ if($('.d-out').innerHTML) run(); });
    $('.d-trim').addEventListener('change', ()=>{ if($('.d-out').innerHTML) run(); });
  }
});
