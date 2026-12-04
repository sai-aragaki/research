/* =========================================================
   いま読んでいる章（2026-12-04 依頼 048 の続き。design.md の Navigation「長いページでは、いま読んでいる章を上に出し続ける」）
   記事の </body> の直前に <script src="/now-reading.js"></script> を入れるだけで動く。設定はいらない（ナビの型を見て決める）
   ・ナビ（.gnav でも nav .nav-inner でも）の下に「章 › 節」の 1 行をぶら下げる（2026-12-04 Takumi「型1にそろえて」）
   ・どちらも：章のリンクの帯で、いまの章に印を付け、見える所まで横に送る。章名が乗るナビは地を透かさない
   ・1 行を押すと、いまの節（なければ章）の頭に戻る
   ・<script src="/now-reading.js" data-row="off"> なら 1 行を出さず、帯の印と送りだけ
   色は意味の名前だけで描く（16 進は書かない）。出どころ：保育士サイト scripts/now-reading.html
   ========================================================= */
(function () {
  var me = document.currentScript, rowOff = me && me.getAttribute('data-row') === 'off';
  var nav = document.querySelector('nav.gnav') || document.querySelector('body > nav');
  if (!nav) return;
  var strip = nav.querySelector('.gnav-links, .nav-links');
  // 章と節：本文の h2・h3。図・カード・開け閉めの中の見出しは節に数えない
  var skip = 'nav, header, footer, figure, aside, details, .card, .fig, .chart-card, .reader-bar, #rv-ui';
  var heads = [].slice.call(document.querySelectorAll('h2, h3')).filter(function (h) { return !h.closest(skip); });
  if (heads.filter(function (h) { return h.tagName === 'H2'; }).length < 3) return;   // 章が 2 つ以下の短い記事には出さない

  var css = document.createElement('style');
  css.id = 'now-reading';
  css.textContent = [
    '.nr-row{display:flex;align-items:baseline;gap:6px;width:100%;margin:0;padding:7px 18px 8px;font:inherit;font-size:12.5px;line-height:1.4;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;border:0;border-bottom:1px solid var(--divider-line-c,var(--line,currentColor));background:var(--header-bg-c,rgb(var(--paper-rgb,250,250,250)));color:var(--small-fg,var(--muted,inherit));letter-spacing:normal;text-transform:none}',
    '.nr-row:not(.nr-on){display:none}',
    '.nr-in{display:flex;align-items:baseline;gap:6px;min-width:0;width:100%;max-width:1080px;margin:0 auto}',
    '.nr-c{flex:0 1 auto;min-width:0;max-width:62%;overflow:hidden;text-overflow:ellipsis;font-weight:700;color:var(--part-accent-fg,var(--teal-deep,var(--ink,inherit)))}',
    '.nr-s{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:500;color:var(--h3-fg,var(--ink,inherit))}',
    '.nr-s:empty{display:none}.nr-row:has(.nr-s:empty) .nr-c{max-width:100%}',
    '.nr-s::before{content:"› ";color:var(--small-fg,var(--muted,inherit))}',
    '.nr-hang{position:absolute;left:0;right:0;top:100%;border-top:1px solid var(--divider-line-c,var(--line,currentColor))}',
    'body nav.nr-solid.nr-solid{background:var(--header-bg-c,rgb(var(--paper-rgb,250,250,250)))!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-bottom:1px solid var(--divider-line-c,var(--line,currentColor))!important}',
    'body nav.nr-solid.nr-solid::before,body nav.nr-solid.nr-solid::after{display:none!important}',
    '.nr-strip{scroll-behavior:smooth;min-width:0;max-width:100%;overflow-x:auto}',
    '@media print{.nr-row{display:none!important}}',
    '@media (prefers-reduced-motion:reduce){.nr-strip{scroll-behavior:auto}}'
  ].join('\n');
  document.head.appendChild(css);

  function txt(h) {
    var c = h.cloneNode(true);
    [].forEach.call(c.querySelectorAll('.freq,.rd-flag,sup,.ex,.sn,.num,.lab,[aria-hidden="true"]'), function (x) { x.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  var all = heads.map(function (h) { return { el: h, lv: h.tagName === 'H2' ? 2 : 3, t: txt(h) }; });

  var row = document.createElement('button');
  row.type = 'button';
  row.className = 'nr-row';
  row.setAttribute('aria-label', 'いま読んでいる所。押すとこの節の頭に戻る');
  row.innerHTML = '<span class="nr-in"><span class="nr-c"></span><span class="nr-s"></span></span>';
  var cEl = row.querySelector('.nr-c'), sEl = row.querySelector('.nr-s');
  nav.classList.add('nr-solid');
  if (!rowOff) {
    row.classList.add('nr-hang'); if (getComputedStyle(nav).position === 'static') nav.style.position = 'relative'; nav.appendChild(row);
  }
  var hang = !rowOff;

  // 章のリンク：もとの印付け（IntersectionObserver）と食い違わないよう写し替え、印はここだけで付ける
  var links = [];
  if (strip) {
    strip.classList.add('nr-strip');
    strip.replaceChildren.apply(strip, [].map.call(strip.children, function (a) { return a.cloneNode(true); }));
    links = [].slice.call(strip.querySelectorAll('a[href^="#"]')).map(function (a) {
      return { a: a, t: document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))) };
    }).filter(function (x) { return x.t; });
  }
  // 章のリンクがある記事は、リンク先の節を章にする（節の中に h2 が何本もある記事で、1 行の章名が帯とずれないように）
  //   章名＝リンク先の中の最初の見出し、節名＝その章の中のほかの h2・h3
  if (links.length >= 3) {
    var lv = [];
    links.forEach(function (x, i) {
      var first = /^H[23]$/.test(x.t.tagName) ? x.t : x.t.querySelector('h2, h3');
      lv.push({ el: x.t, lv: 2, t: first ? txt(first) : x.a.textContent.trim(), head: first });
    });
    var subs = all.filter(function (h) { return !lv.some(function (c) { return c.head === h.el; }); }).map(function (h) { return { el: h.el, lv: 3, t: h.t }; });
    all = lv.concat(subs);
    all.sort(function (a, b) { return a.el === b.el ? 0 : (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1); });
    // 章の頭より前（リード文など）にある見出しは数えない
    var firstCh = all.findIndex(function (x) { return x.lv === 2; });
    all = all.slice(firstCh);
  }

  function navBottom() { return nav.getBoundingClientRect().bottom + (hang ? 34 : 0); }
  function line() { return navBottom() + 20; }       // 見出しの上端がこれより上なら「読んでいる」
  function margin() {
    document.documentElement.style.setProperty('--nr-h', (navBottom() + 12) + 'px');
  }
  var mst = document.createElement('style');
  mst.textContent = 'h2[id],h3[id],section[id]{scroll-margin-top:var(--nr-h,80px)!important}';
  document.head.appendChild(mst);

  var cur = { h2: null, h3: null, link: null }, target = null;
  function vis(e) { return e.offsetParent !== null; }
  function upd() {
    var y = line(), h2 = null, h3 = null;
    for (var i = 0; i < all.length; i++) {
      var x = all[i];
      if (!vis(x.el)) continue;
      if (x.el.getBoundingClientRect().top > y) break;
      if (x.lv === 2) { h2 = x; h3 = null; } else if (h2) h3 = x;
    }
    if (h2 !== cur.h2 || h3 !== cur.h3) {
      cur.h2 = h2; cur.h3 = h3;
      cEl.textContent = h2 ? h2.t : ''; sEl.textContent = h3 ? h3.t : '';
      row.classList.toggle('nr-on', !!h2);
      target = (h3 || h2 || {}).el || null;
      margin();
    }
    if (links.length) {
      var ln = null;
      links.forEach(function (x) { if (x.t.getBoundingClientRect().top <= y) ln = x; });
      if (ln !== cur.link) {
        cur.link = ln;
        links.forEach(function (x) {
          var on = x === ln;
          x.a.classList.toggle('on', on);
          if (on) x.a.setAttribute('aria-current', 'location'); else x.a.removeAttribute('aria-current');
        });
        if (ln) {
          var a = ln.a.getBoundingClientRect(), b = strip.getBoundingClientRect();
          var L = Math.max(b.left, 0), R = Math.min(b.right, innerWidth);
          if (a.left < L + 4 || a.right > R - 4) strip.scrollLeft += a.left - L - ((R - L) - a.width) / 2;
        }
      }
    }
  }
  row.addEventListener('click', function () { if (target) target.scrollIntoView({ block: 'start' }); });
  var tick = false;
  document.addEventListener('scroll', function () {
    if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; upd(); }); }
  }, { passive: true });
  window.addEventListener('resize', function () { margin(); upd(); });
  window.addEventListener('load', function () { margin(); upd(); });
  margin(); upd();
})();
