/* 字數統計 */
TB.register('wordcount', {
  count(text){
    const chars = [...text];
    const han = (text.match(/\p{Script=Han}/gu) || []).length;
    const enWords = (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length;
    const nums = (text.match(/\d+(?:[.,]\d+)*/g) || []).length;
    const punct = (text.match(/\p{P}/gu) || []).length;
    const noSpace = chars.filter(c=>!/\s/.test(c)).length;
    const lines = text === '' ? 0 : text.split(/\r\n|\r|\n/).length;
    const nonEmptyLines = text.split(/\r\n|\r|\n/).filter(l=>l.trim()).length;
    return { words: han + enWords + nums, han, enWords, nums, punct, total: chars.length, noSpace, lines, nonEmptyLines };
  },
  mount(el){
    const self = this;
    el.innerHTML = `
      <div class="stack">
        <textarea class="w-in" style="min-height:220px;" placeholder="在這裡貼上或輸入文字，下方會即時統計"></textarea>
        <div class="stat-grid w-stats"></div>
        <div class="hint">「字數」＝中文字＋英文單字＋數字（每組連續數字算 1），與 Word 的中文字數算法相近。標點與空白不計入字數。</div>
        <div class="btn-row"><button class="btn ghost sm w-clear">清除</button></div>
      </div>`;
    const $ = s=>el.querySelector(s);
    function update(){
      const r = self.count($('.w-in').value);
      const items = [
        ['字數', r.words, true], ['中文字', r.han], ['英文單字', r.enWords], ['數字', r.nums],
        ['標點符號', r.punct], ['總字元（含空白）', r.total], ['字元（不含空白）', r.noSpace],
        ['行數', r.lines], ['非空白行', r.nonEmptyLines],
      ];
      $('.w-stats').innerHTML = items.map(([k,v,main])=>`<div class="stat${main?' main':''}"><b>${v.toLocaleString()}</b><span>${k}</span></div>`).join('');
    }
    $('.w-in').addEventListener('input', update);
    $('.w-clear').onclick = ()=>{ $('.w-in').value=''; update(); };
    update();
  }
});
