/* سلة الطلب — نفس السلوك في المواقع الثلاثة */
(function () {
  'use strict';
  var body = document.body;
  var KEY = body.getAttribute('data-cart-key');
  if (!KEY) return;

  var SITE = body.getAttribute('data-site-name') || document.title;
  var IG = body.getAttribute('data-ig') || '';
  var MENU = body.getAttribute('data-menu') || 'ul.items > li';
  var BRANCHES = [];
  try { BRANCHES = JSON.parse(body.getAttribute('data-branches') || '[]'); } catch (e) { BRANCHES = []; }

  var STORE = 'cart:' + KEY;
  var BKEY = 'cart-branch:' + KEY;
  var ARD = '٠١٢٣٤٥٦٧٨٩';

  function toAr(v) { return String(v).replace(/\d/g, function (d) { return ARD[+d]; }); }
  function num(t) {
    if (t == null) return null;
    var s = String(t).replace(/[٠-٩]/g, function (d) { return String(ARD.indexOf(d)); }).replace(/[^\d.]/g, '');
    if (!s) return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }
  function money(n) { return toAr(n % 1 === 0 ? n : n.toFixed(2)) + ' ر.س'; }

  var lines = [];
  try { lines = JSON.parse(localStorage.getItem(STORE) || '[]') || []; } catch (e) { lines = []; }
  if (!Array.isArray(lines)) lines = [];
  lines = lines.filter(function (l) { return l && l.name && l.qty > 0; });
  var branch = localStorage.getItem(BKEY) || (BRANCHES[0] || '');

  function save() { try { localStorage.setItem(STORE, JSON.stringify(lines)); } catch (e) {} }
  function get(name) { for (var i = 0; i < lines.length; i++) if (lines[i].name === name) return lines[i]; return null; }
  function qtyTotal() { return lines.reduce(function (a, l) { return a + l.qty; }, 0); }
  function sumPriced() { return lines.reduce(function (a, l) { return a + (l.price == null ? 0 : l.price * l.qty); }, 0); }
  function qtyUnpriced() { return lines.filter(function (l) { return l.price == null; }).reduce(function (a, l) { return a + l.qty; }, 0); }
  function anyPriced() { return lines.some(function (l) { return l.price != null; }); }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  /* ---------- أزرار الإضافة على كل صنف ---------- */
  function initMenu() {
    var items = document.querySelectorAll(MENU);
    Array.prototype.forEach.call(items, function (li) {
      if (li.querySelector('.cart-add')) return;
      var nameEl = li.querySelector('span');
      if (!nameEl) return;
      var clone = nameEl.cloneNode(true);
      Array.prototype.forEach.call(clone.querySelectorAll('em'), function (e) { e.remove(); });
      var name = clone.textContent.replace(/\s+/g, ' ').trim();
      if (!name) return;
      var pEl = li.querySelector('.pr, b');
      var price = pEl ? num(pEl.textContent) : null;
      var btn = el('button', 'cart-add', '+');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'أضف ' + name + ' إلى السلة');
      btn.setAttribute('data-name', name);
      btn.setAttribute('data-price', price == null ? '' : String(price));
      li.classList.add('cart-li');
      li.appendChild(btn);
    });
  }

  /* ---------- الواجهة ---------- */
  var bar, badge, barTotal, openBtn, sheet, panel, linesWrap, sumWrap, branchSel, copyBtn, preview, preBox, toast, toastT;

  function build() {
    bar = el('div', 'cart-bar');
    var bin = el('div', 'cart-bar-in');
    openBtn = el('button', 'cart-open');
    openBtn.type = 'button';
    openBtn.setAttribute('aria-haspopup', 'dialog');
    var icon = el('span', '', 'السلة');
    badge = el('span', 'cart-badge', '٠');
    barTotal = el('span', 'cart-total', '');
    openBtn.appendChild(icon); openBtn.appendChild(badge); openBtn.appendChild(barTotal);
    bin.appendChild(openBtn); bar.appendChild(bin);
    document.body.appendChild(bar);

    sheet = el('div', 'cart-sheet');
    sheet.hidden = true;
    var back = el('div', 'cart-backdrop');
    panel = el('div', 'cart-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'سلة الطلب');

    var head = el('div', 'cart-head');
    head.appendChild(el('h3', '', 'سلة الطلب'));
    var close = el('button', 'cart-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'إغلاق السلة');
    head.appendChild(close);
    panel.appendChild(head);

    var bodyWrap = el('div', 'cart-body');
    var branchRow = el('div', 'cart-branch');
    var lab = el('label', '', 'الفرع');
    lab.setAttribute('for', 'cartBranch');
    branchSel = el('select');
    branchSel.id = 'cartBranch';
    BRANCHES.forEach(function (b) {
      var o = el('option', '', b);
      o.value = b;
      if (b === branch) o.selected = true;
      branchSel.appendChild(o);
    });
    branchRow.appendChild(lab); branchRow.appendChild(branchSel);
    if (BRANCHES.length) bodyWrap.appendChild(branchRow);
    linesWrap = el('div', 'cart-lines');
    sumWrap = el('div', 'cart-sum');
    bodyWrap.appendChild(linesWrap); bodyWrap.appendChild(sumWrap);
    panel.appendChild(bodyWrap);

    var acts = el('div', 'cart-actions');
    var showBtn = el('button', 'cart-btn primary', 'اعرض الملخص');
    showBtn.type = 'button';
    acts.appendChild(showBtn);

    preview = el('div', 'cart-preview');
    preview.hidden = true;
    preview.appendChild(el('p', 'cart-preview-title', 'دي الرسالة اللي كانت هتتبعت للمطعم لو كان ده الموقع الرسمي — معاينة بس، مفيش أي رسالة بتتبعت من هنا.'));
    preBox = el('pre', 'cart-preview-text', '');
    preview.appendChild(preBox);
    copyBtn = el('button', 'cart-btn ghost', 'انسخ الملخص');
    copyBtn.type = 'button';
    preview.appendChild(copyBtn);
    acts.appendChild(preview);

    showBtn.addEventListener('click', function () {
      preview.hidden = !preview.hidden;
      if (!preview.hidden) { preBox.textContent = orderText(); showBtn.textContent = 'اخفي الملخص'; }
      else { showBtn.textContent = 'اعرض الملخص'; }
    });

    var note = el('p', 'cart-note', 'معاينة تصميم: مفيش أي رسالة بتتبعت من الموقع، ومفيش طلب بيوصل للمطعم. للتواصل معاهم استخدم لينك واتساب أو إنستقرام اللي في الصفحة.');
    acts.appendChild(note);
    panel.appendChild(acts);

    sheet.appendChild(back); sheet.appendChild(panel);
    document.body.appendChild(sheet);

    toast = el('div', 'cart-toast');
    toast.appendChild(el('span'));
    document.body.appendChild(toast);

    document.body.classList.add('has-cart');

    openBtn.addEventListener('click', openSheet);
    close.addEventListener('click', closeSheet);
    back.addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
    branchSel.addEventListener('change', function () {
      branch = branchSel.value;
      try { localStorage.setItem(BKEY, branch); } catch (e) {}
    });
    copyBtn.addEventListener('click', function () {
      var t = orderText();
      function done() {
        copyBtn.textContent = 'تم النسخ ✓';
        setTimeout(function () { copyBtn.textContent = 'انسخ الملخص'; }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(done, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = t;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { alert(t); }
        document.body.removeChild(ta);
      }
    });

    document.addEventListener('click', function (e) {
      var add = e.target.closest ? e.target.closest('.cart-add') : null;
      if (add) {
        addToCart(add.getAttribute('data-name'), add.getAttribute('data-price'));
        add.classList.add('is-added');
        setTimeout(function () { add.classList.remove('is-added'); }, 500);
        return;
      }
      var q = e.target.closest ? e.target.closest('[data-act]') : null;
      if (q) {
        var nm = q.getAttribute('data-name');
        var line = get(nm);
        if (!line) return;
        var act = q.getAttribute('data-act');
        if (act === 'inc') line.qty++;
        if (act === 'dec') line.qty--;
        if (act === 'rm' || line.qty <= 0) lines = lines.filter(function (l) { return l !== line; });
        save(); render();
      }
    });
  }

  function addToCart(name, priceAttr) {
    var line = get(name);
    var price = priceAttr === '' || priceAttr == null ? null : parseFloat(priceAttr);
    if (line) { line.qty++; if (line.price == null && price != null) line.price = price; }
    else lines.push({ name: name, price: price, qty: 1 });
    save(); render(); showToast('أُضيف: ' + name);
  }

  function showToast(msg) {
    toast.firstChild.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toast.classList.remove('show'); }, 1700);
  }

  function openSheet() {
    sheet.hidden = false;
    requestAnimationFrame(function () { sheet.classList.add('open'); });
    document.documentElement.style.overflow = 'hidden';
  }
  function closeSheet() {
    sheet.classList.remove('open');
    document.documentElement.style.overflow = '';
    setTimeout(function () { if (!sheet.classList.contains('open')) sheet.hidden = true; }, 280);
  }

  function orderText() {
    var out = ['طلب من ' + SITE];
    if (branch) out.push('الفرع: ' + branch);
    out.push('');
    if (!lines.length) out.push('(السلة فاضية)');
    lines.forEach(function (l) {
      out.push('• ' + toAr(l.qty) + ' × ' + l.name + ' — ' +
        (l.price == null ? 'السعر من الفرع' : money(l.price * l.qty)));
    });
    out.push('');
    if (anyPriced()) out.push('المجموع (الأصناف المسعّرة): ' + money(sumPriced()));
    if (qtyUnpriced()) out.push('أصناف بسعر الفرع: ' + toAr(qtyUnpriced()) + ' (يحددها الفرع)');
    if (!anyPriced()) out.push('المجموع: يحدده الفرع');
    out.push('—');
    out.push('طلب من معاينة تصميم، والأسعار من قائمة التوصيل وقد تختلف عن سعر الفرع.');
    return out.join('\n');
  }

  function render() {
    var n = qtyTotal();
    badge.textContent = toAr(n);
    openBtn.setAttribute('data-empty', n ? '0' : '1');
    openBtn.setAttribute('aria-label', n ? 'افتح السلة، ' + toAr(n) + ' صنف' : 'السلة فاضية');
    barTotal.textContent = n ? (anyPriced() ? money(sumPriced()) : 'السعر من الفرع') : 'فاضية';

    linesWrap.innerHTML = '';
    if (!lines.length) {
      linesWrap.appendChild(el('div', 'cart-empty', 'السلة فاضية. اضغط + عند أي صنف في المنيو ويظهر هنا.'));
    }
    lines.forEach(function (l) {
      var row = el('div', 'cart-line');
      var top = el('div', 'cl-top');
      top.appendChild(el('span', 'cl-name', l.name));
      var rm = el('button', 'cl-rm', '×');
      rm.type = 'button';
      rm.setAttribute('data-act', 'rm');
      rm.setAttribute('data-name', l.name);
      rm.setAttribute('aria-label', 'احذف ' + l.name);
      top.appendChild(rm);
      row.appendChild(top);

      var bottom = el('div', 'cl-bottom');
      var q = el('div', 'qty');
      var dec = el('button', '', '−'); dec.type = 'button';
      dec.setAttribute('data-act', 'dec'); dec.setAttribute('data-name', l.name);
      dec.setAttribute('aria-label', 'قلل ' + l.name);
      var inc = el('button', '', '+'); inc.type = 'button';
      inc.setAttribute('data-act', 'inc'); inc.setAttribute('data-name', l.name);
      inc.setAttribute('aria-label', 'زد ' + l.name);
      q.appendChild(dec); q.appendChild(el('span', '', toAr(l.qty))); q.appendChild(inc);
      bottom.appendChild(q);
      bottom.appendChild(el('span', 'cl-unit', l.price == null ? 'السعر من الفرع' : money(l.price) + ' للحبة'));
      if (l.price != null) bottom.appendChild(el('span', 'cl-sum', money(l.price * l.qty)));
      row.appendChild(bottom);
      linesWrap.appendChild(row);
    });

    sumWrap.innerHTML = '';
    if (lines.length) {
      if (anyPriced()) {
        var r1 = el('div', 'row');
        r1.appendChild(el('span', '', 'المجموع (الأصناف المسعّرة)'));
        var b1 = el('b', '', money(sumPriced()));
        r1.appendChild(b1);
        sumWrap.appendChild(r1);
      }
      if (qtyUnpriced()) {
        var r2 = el('div', 'row');
        r2.appendChild(el('span', '', 'أصناف بسعر الفرع'));
        r2.appendChild(el('span', '', toAr(qtyUnpriced()) + ' صنف'));
        sumWrap.appendChild(r2);
        sumWrap.appendChild(el('p', 'hint', 'الأصناف اللي ما لها سعر منشور تنسجل بدون رقم، والفرع يحدد سعرها.'));
      }
      if (!anyPriced()) sumWrap.appendChild(el('p', 'hint', 'المجموع يحدده الفرع.'));
    }
    if (branchSel) branchSel.value = branch;
  }

  function start() { initMenu(); build(); render(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* demo-notice */
(function(){
  var MSG='\u062f\u0647 \u0646\u0645\u0648\u0630\u062c \u0639\u0631\u0636 \u062a\u062c\u0631\u064a\u0628\u064a\u060c \u0648\u0627\u0644\u0637\u0644\u0628 \u0645\u0634 \u0647\u064a\u0648\u0635\u0644 \u0644\u0644\u0645\u0637\u0639\u0645.';
  var TXT='\u0646\u0645\u0648\u0630\u062c \u0639\u0631\u0636 \u062a\u062c\u0631\u064a\u0628\u064a\u060c \u0627\u0644\u0637\u0644\u0628 \u0645\u0634 \u0647\u064a\u0648\u0635\u0644 \u0644\u0644\u0645\u0637\u0639\u0645.';
  var noticeShown = false;
  function showNotice(){
    if (noticeShown) return;
    noticeShown = true;
    var d = document.createElement('div');
    d.setAttribute('role','status');
    d.textContent = TXT;
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));z-index:200;max-width:320px;width:calc(100% - 32px);background:#111;color:#fff;font:600 12.5px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;padding:10px 14px;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.28);opacity:0;transform:translateX(-50%) translateY(8px);transition:opacity .25s ease,transform .25s ease;pointer-events:none';
    document.body.appendChild(d);
    requestAnimationFrame(function(){ d.style.opacity = '1'; d.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(function(){
      d.style.opacity = '0'; d.style.transform = 'translateX(-50%) translateY(8px)';
      setTimeout(function(){ if (d.parentNode) d.parentNode.removeChild(d); }, 350);
    }, 4200);
  }
  document.addEventListener('click', function(e){
    var t = e.target;
    var a = t.closest ? t.closest('a[href*="wa.me"],a[href*="instagram.com"],a[href*="ig.me"]') : null;
    if (a) { showNotice(); return; }
    var b = t.closest ? t.closest('.cart-btn,button.cart-copy,.cart-copy,button.cart-send') : null;
    if (b && /انسخ|واتساب|إنستقرام/.test(b.textContent)) { showNotice(); }
  }, true);
  function addNote(){
    var sheets = document.querySelectorAll('.cart-sheet,.cart-panel,#cartSheet');
    for (var i=0;i<sheets.length;i++){
      var s = sheets[i];
      if (s.querySelector('.demo-note')) continue;
      var p = document.createElement('p');
      p.className = 'demo-note';
      p.textContent = TXT;
      p.style.cssText = 'margin:10px 0 0;padding:9px 12px;border-radius:10px;background:rgba(0,0,0,.06);font-size:11.5px;line-height:1.6;text-align:center;font-weight:600';
      s.appendChild(p);
    }
  }
  function shift(){
    var bar = document.querySelector('.demo-bar');
    if (!bar) return;
    var h = bar.offsetHeight;
    document.documentElement.style.setProperty('--demo-h', h + 'px');
    var all = document.body.querySelectorAll('header,.head,.topbar,.bar,nav');
    for (var i=0;i<all.length;i++){
      var e = all[i], cs = getComputedStyle(e);
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        e.style.top = h + 'px';
      }
    }
    var skip = document.querySelectorAll('.skip,a[href^="#top"]');
    for (var j=0;j<skip.length;j++){ if (skip[j].textContent.trim().length<3) skip[j].style.display='none'; }
  }
  document.addEventListener('DOMContentLoaded', function(){ shift(); setTimeout(shift, 300); setTimeout(shift, 1200); });
  setInterval(addNote, 400);
})();
