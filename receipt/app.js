(function () {
  'use strict';

  var STORE_KEY = 'ooc-receipt:v1';
  var P = window.ReceiptParser;

  // 모드별 OOC: today(오늘 하루) / year(1년)
  var MODES = {
    today: {
      ooc:
        '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, 오늘 하루를 {{char}}의 시점에서 감열지 영수증 한 장으로 정리해 줘. ' +
        '{{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지해 줘. ' +
        '품목은 오늘 있었던 사건이나 그때 느낀 감정으로 3~6줄, 가격은 그 순간이 {{char}}에게 얼마나 컸는지를 원 단위로 매겨 줘. ' +
        '아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
        '가게: {{char}}의 하루\n' +
        '날짜: (작중 날짜)\n' +
        '품목: 사건 또는 감정 | 수량 | 가격\n' +
        '품목: …\n' +
        '합계: (가격의 합)\n' +
        '메모: ({{char}}의 말투로 한 줄)\n' +
        '쿠폰: ({{char}}의 다음 약속 한 줄)\n\n' +
        '예시 한 줄 → 품목: {{user}} 생각하다 멍때림 | 2회 | 3,000원)',
      store: '{{char}}의 하루',
      lines: '3~6개',
      example: '비 오는 길 같이 걷기 | 1번 | 12,000원',
      stamp: '설렘',
      label: '오늘 하루'
    },
    year: {
      ooc:
        '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화와 설정을 바탕으로, {{user}} 곁에서 보낸 1년을 {{char}}의 시점에서 감열지 영수증 한 장으로 정리해 줘. ' +
        '{{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지해 줘. ' +
        '품목은 1년 동안 있었던 사건이나 계절마다 쌓인 감정으로 4~6줄, 수량은 횟수나 기간, 가격은 그 기억이 {{char}}에게 얼마나 소중한지를 원 단위로 매겨 줘. ' +
        '대화에 없는 일은 설정에 맞게 상상해도 좋아. 아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
        '가게: {{char}}의 1년\n' +
        '날짜: (1년의 기간)\n' +
        '품목: 사건 또는 감정 | 수량 | 가격\n' +
        '품목: …\n' +
        '합계: (가격의 합)\n' +
        '메모: (1년을 돌아보는 {{char}}의 말투로 한 줄)\n' +
        '쿠폰: ({{char}}의 다음 약속 한 줄)\n\n' +
        '예시 한 줄 → 품목: {{user}} 때문에 웃은 날 | 213일 | 50,000원)',
      store: '{{char}}의 1년',
      lines: '4~6개',
      example: '첫눈 같이 맞은 날 | 1번 | 30,000원',
      stamp: '1년',
      label: '1년'
    }
  };
  var mode = 'today';
  var paper = 'thermal';
  var ARCHIVE_KEY = 'ooc-receipt:archive:v1';
  var ARCHIVE_MAX = 60;

  // PNG용 종이 색 (style.css의 종이 테마와 같은 값)
  var PAPERS = {
    thermal: { paper: '#fffdf6', ink: '#3d3633', soft: 'rgba(61,54,51,.5)', rule: 'rgba(61,54,51,.55)', accent: '#d0604a', stamp: '#d9475a' },
    pink: { paper: '#ffe8ec', ink: '#5b3940', soft: 'rgba(91,57,64,.5)', rule: 'rgba(91,57,64,.5)', accent: '#c24866', stamp: '#c93a5a' },
    kraft: { paper: '#e8d2ac', ink: '#3e2d1c', soft: 'rgba(62,45,28,.55)', rule: 'rgba(62,45,28,.5)', accent: '#8c4322', stamp: '#a3302a' },
    night: { paper: '#2b2731', ink: '#f2e7dc', soft: 'rgba(242,231,220,.55)', rule: 'rgba(242,231,220,.45)', accent: '#f4a89a', stamp: '#ff8fa3' }
  };

  function retryTemplate(m) {
    return '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 방금 답은 형식이 달라서 읽지 못했어. ' +
      '{{char}}의 말투와 설정은 유지하되, 지문이나 대사 없이 아래 라벨로 시작하는 줄만 써 줘. 품목 줄은 ' + m.lines + '. 형식 외의 말은 하지 마.\n\n' +
      '가게: ' + m.store + '\n' +
      '날짜: \n' +
      '품목: 사건 또는 감정 | 수량 | 가격\n' +
      '합계: \n' +
      '메모: \n' +
      '쿠폰: \n\n' +
      '예시 한 줄 → 품목: ' + m.example + ')';
  }

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    introClip: $('introClip'), oocText: $('oocText'), oocCount: $('oocCount'),
    copyOoc: $('copyOoc'), reply: $('reply'), printBtn: $('printBtn'), clearBtn: $('clearBtn'),
    notice: $('notice'), noticeTitle: $('noticeTitle'), noticeList: $('noticeList'),
    retryText: $('retryText'), copyRetry: $('copyRetry'), receiptWrap: $('receiptWrap'),
    rStore: $('rStore'), rDate: $('rDate'), rNo: $('rNo'), rItems: $('rItems'),
    rTotal: $('rTotal'), rMemo: $('rMemo'), rBarcode: $('rBarcode'), rCode: $('rCode'),
    modeBtns: Array.prototype.slice.call(document.querySelectorAll('[data-mode]')),
    afterActions: $('afterActions'), againBtn: $('againBtn'), toast: $('toast'),
    stage: $('stage'), paperBtns: Array.prototype.slice.call(document.querySelectorAll('[data-paper]')),
    rStamp: $('rStamp'), rStampTop: $('rStampTop'), rCoupon: $('rCoupon'), rCouponText: $('rCouponText'),
    archiveList: $('archiveList'), archiveCount: $('archiveCount'), archiveEmpty: $('archiveEmpty'),
    archiveTools: $('archiveTools'), archiveClear: $('archiveClear'),
    saveBtn: $('saveBtn'), pngModal: $('pngModal'), pngImg: $('pngImg'), pngLink: $('pngLink'), pngClose: $('pngClose')
  };

  /* ---------- 이름 치환 + 조사 ---------- */
  function hasBatchim(word) {
    var ch = word.charAt(word.length - 1);
    var code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28 !== 0;
    if (/[013678]/.test(ch)) return true;          // 영 일 삼 육 칠 팔
    if (/[lmnr]/i.test(ch)) return true;            // 영문 대략
    return false;
  }
  var JOSA = { '이가': ['이', '가'], '은는': ['은', '는'], '을를': ['을', '를'], '과와': ['과', '와'], '이랑': ['이랑', '랑'], '아야': ['아', '야'] };

  function fill(template, names) {
    var out = template;
    ['char', 'user'].forEach(function (key) {
      var v = names[key];
      if (!v) return; // 비어 있으면 {{char}}(이)가 그대로 둔다
      var re = new RegExp('\\{\\{' + key + '\\}\\}\\((이|은|을|과|아)\\)(가|는|를|와|랑|야)', 'g');
      out = out.replace(re, function (_, a, b) {
        var pair = JOSA[a + b];
        return v + (pair ? (hasBatchim(v) ? pair[0] : pair[1]) : '');
      });
      out = out.split('{{' + key + '}}').join(v);
    });
    return out;
  }

  function cleanName(s) { return String(s || '').replace(/[\r\n\t]/g, ' ').replace(/[{}]/g, '').trim().slice(0, 20); }
  // 이름 입력칸은 없앴다: {{char}}·{{user}}는 플랫폼이 바꿔 준다
  function names() { return { char: '', user: '' }; }

  function renderOoc() {
    var m = MODES[mode];
    var text = fill(m.ooc, names());
    el.oocText.textContent = text;
    el.oocCount.textContent = text.length + '자';
    el.copyOoc.textContent = (mode === 'year' ? '1년' : '오늘 하루') + ' OOC 복사하기';
    el.retryText.textContent = fill(retryTemplate(m), names());
    el.modeBtns.forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }

  /* ---------- 저장 ---------- */
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        reply: el.reply.value, mode: mode, paper: paper
      }));
    } catch (e) { /* 저장 불가 환경은 무시 */ }
  }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (d && typeof d === 'object') {
        el.reply.value = typeof d.reply === 'string' ? d.reply : '';
        if (d.mode === 'year' || d.mode === 'today') mode = d.mode;
        if (typeof d.paper === 'string' && PAPERS[d.paper]) paper = d.paper;
      }
    } catch (e) { /* 깨진 값은 무시 */ }
  }

  /* ---------- 복사 ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.className = 'sr-only';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  var toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 1800);
  }
  function copyFrom(node) {
    copyText(node.textContent).then(function (ok) {
      toast(ok ? '복사했어요. 채팅창에 붙여넣으세요' : '복사가 막혔어요. 글을 길게 눌러 직접 복사해 주세요');
    });
  }

  /* ---------- 영수증 그리기 (모두 textContent) ---------- */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var s = seed || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000) / 1000; };
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  // 바코드 막대 목록 (200 x 48 좌표계) — 화면 SVG와 PNG가 같은 무늬를 쓴다
  function barList(seed) {
    var r = rng(seed), x = 4, out = [];
    while (x < 196) {
      var w = 0.8 + Math.floor(r() * 4) * 0.8;
      if (x + w > 196) break;
      out.push([x, w]);
      x += w + 0.8 + Math.floor(r() * 3) * 0.8;
    }
    return out;
  }
  function codeDigits(seed) {
    return String(seed).padStart(10, '0').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ');
  }
  function drawBarcode(seed, target) {
    var svg = target || el.rBarcode;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    barList(seed).forEach(function (b) {
      var rect = document.createElementNS(SVGNS, 'rect');
      rect.setAttribute('x', b[0].toFixed(2));
      rect.setAttribute('y', '0');
      rect.setAttribute('width', b[1].toFixed(2));
      rect.setAttribute('height', '48');
      svg.appendChild(rect);
    });
    if (target) return;
    el.rCode.textContent = codeDigits(seed);
  }

  function setText(node, value, fallback) {
    node.textContent = value || fallback;
    node.classList.toggle('empty', !value);
  }

  function span(text, empty) {
    var s = document.createElement('span');
    s.textContent = text;
    if (empty) s.className = 'empty';
    return s;
  }

  var lastReceipt = null;

  /* ---------- PNG로 저장: 캔버스에 영수증을 직접 그린다 (외부 라이브러리 없음) ---------- */
  var MONO = '"D2Coding", "Nanum Gothic Coding", ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  function font(px, bold) { return (bold ? '800 ' : '400 ') + px + 'px ' + MONO; }

  function wrap(ctx, text, maxW) {
    var lines = [], line = '';
    var words = String(text).split(/(\s+)/);
    words.forEach(function (w) {
      if (ctx.measureText(line + w).width <= maxW) { line += w; return; }
      if (line.trim()) { lines.push(line.trim()); line = ''; }
      w = w.replace(/^\s+/, '');
      // 한 단어가 너무 길면 글자 단위로 자른다
      while (ctx.measureText(w).width > maxW) {
        var k = 1;
        while (k < w.length && ctx.measureText(w.slice(0, k + 1)).width <= maxW) k++;
        lines.push(w.slice(0, k));
        w = w.slice(k);
      }
      line = w;
    });
    if (line.trim()) lines.push(line.trim());
    return lines.length ? lines : [''];
  }

  function renderReceiptPng(rec) {
    var W = 440, PAD = 22, M = 14, SCALE = 2;    // M: 종이 바깥 여백
    var PW = W - M * 2, IN = PW - PAD * 2;
    var pal = PAPERS[paper] || PAPERS.thermal;
    var INK = pal.ink, SOFT = pal.soft, ACC = pal.accent, PAPER = pal.paper;
    var d = rec.data;
    var stampAt = 0;
    var c = document.createElement('canvas');
    var ctx = c.getContext('2d');

    function layout(draw) {
      var y = M + 26;
      var x0 = M + PAD, x1 = M + PW - PAD;
      function text(t, x, yy, f, color, align) {
        if (!draw) return;
        ctx.font = f; ctx.fillStyle = color || INK; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(t, x, yy);
      }
      function rule(dbl) {
        y += 10;
        if (draw) {
          ctx.strokeStyle = pal.rule; ctx.lineWidth = dbl ? 1 : 1.5;
          ctx.setLineDash(dbl ? [] : [4, 3]);
          ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
          if (dbl) { ctx.beginPath(); ctx.moveTo(x0, y + 3); ctx.lineTo(x1, y + 3); ctx.stroke(); }
          ctx.setLineDash([]);
        }
        y += dbl ? 13 : 10;
      }
      var cx = M + PW / 2;
      ctx.font = font(12); text('✦  ✦  ✦', cx, y, font(12), ACC, 'center'); y += 26;
      ctx.font = font(19, true);
      wrap(ctx, d.store || '기록 없음', IN).forEach(function (l) { text(l, cx, y, font(19, true), d.store ? INK : SOFT, 'center'); y += 26; });
      ctx.font = font(13);
      wrap(ctx, d.date || '날짜 기록 없음', IN).forEach(function (l) { text(l, cx, y, font(13), d.date ? INK : SOFT, 'center'); y += 19; });
      y += 8;
      text('손님 1명', x0, y, font(12.5)); text('No.' + String(rec.seed % 10000).padStart(4, '0'), x1, y, font(12.5), INK, 'right');
      y += 4; rule();
      y += 10;
      var priceW = 84, qtyW = 72, gap = 8, nameW = IN - priceW - qtyW - gap * 2;
      text('품목', x0, y, font(12), SOFT); text('수량', x1 - priceW - gap, y, font(12), SOFT, 'right'); text('금액', x1, y, font(12), SOFT, 'right');
      y += 10;
      var items = d.items.length ? d.items : [{ name: '품목 기록 없음', qty: '', price: '', none: true }];
      items.forEach(function (it) {
        y += 20;
        ctx.font = font(13);
        var nl = wrap(ctx, it.name, nameW);
        nl.forEach(function (l, i) { text(l, x0, y + i * 20, font(13), it.none ? SOFT : INK); });
        if (!it.none) {
          ctx.font = font(12.5);
          var q = it.qty || '—';
          var ql = wrap(ctx, q, qtyW);
          ql.forEach(function (l, i) { text(l, x1 - priceW - gap, y + i * 18, font(12.5), it.qty ? INK : SOFT, 'right'); });
          ctx.font = font(13);
          var p = it.price ? P.formatPrice(it.price) : '기록 없음';
          var pl = wrap(ctx, p, priceW);
          pl.forEach(function (l, i) { text(l, x1, y + i * 20, font(13), it.price ? INK : SOFT, 'right'); });
          y += Math.max((nl.length - 1) * 20, (ql.length - 1) * 18, (pl.length - 1) * 20);
        }
        y += 6;
      });
      rule();
      y += 20;
      var tot = d.total ? P.formatPrice(d.total) : (d.computedTotal !== null ? P.formatWon(d.computedTotal) : '기록 없음');
      var auto = !d.total && d.computedTotal !== null;
      stampAt = y;
      text('합계', x0, y, font(17, true));
      if (auto) {
        text('(자동 계산)', x1, y, font(10.5), SOFT, 'right');
        ctx.font = font(10.5);
        text(tot, x1 - ctx.measureText('(자동 계산)').width - 6, y, font(17, true), INK, 'right');
      } else {
        text(tot, x1, y, font(17, true), (d.total || d.computedTotal !== null) ? INK : SOFT, 'right');
      }
      y += 4; rule(true);
      y += 6;
      text('M E M O', x0, y, font(12), SOFT); y += 22;
      ctx.font = font(13.5);
      wrap(ctx, d.memo ? '“' + d.memo + '”' : '기록 없음', IN - 78).forEach(function (l) { text(l, x0, y, font(13.5), d.memo ? INK : SOFT); y += 21; });
      y = Math.max(y, stampAt + 104);
      if (d.coupon) {
        y += 4;
        ctx.font = font(14, true);
        var cl = wrap(ctx, d.coupon, IN - 24);
        var boxH = 14 + 16 + cl.length * 20 + 8;
        if (draw) {
          ctx.strokeStyle = pal.rule; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
          ctx.strokeRect(x0, y, IN, boxH);
          ctx.setLineDash([]);
        }
        text('✂ 다음 방문 쿠폰', cx, y + 22, font(11.5), SOFT, 'center');
        cl.forEach(function (l, i) { text(l, cx, y + 44 + i * 20, font(14, true), INK, 'center'); });
        y += boxH + 6;
      }
      y += 14;
      if (draw) {
        ctx.fillStyle = INK;
        var bw = IN / 200;
        barList(rec.seed).forEach(function (b) { ctx.fillRect(x0 + b[0] * bw, y, b[1] * bw, 52); });
      }
      y += 52 + 18;
      text(codeDigits(rec.seed).split('').join(' '), cx, y, font(12), INK, 'center');
      y += 26;
      text('오늘도 고마웠어요 · 또 들러 주세요', cx, y, font(12), SOFT, 'center');
      return y + 22;
    }

    var paperBottom = layout(false);
    var H = paperBottom + 12 + M;
    c.width = W * SCALE; c.height = H * SCALE;
    ctx.scale(SCALE, SCALE);

    // 바탕: 체크 식탁보
    ctx.fillStyle = '#fdf3ea'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(244,170,150,.22)';
    for (var gx = 0; gx < W; gx += 56) ctx.fillRect(gx, 0, 28, H);
    for (var gy = 0; gy < H; gy += 56) ctx.fillRect(0, gy, W, 28);

    // 종이 + 지그재그 아래쪽
    ctx.save();
    ctx.shadowColor = 'rgba(110,60,40,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(M, M); ctx.lineTo(M + PW, M); ctx.lineTo(M + PW, paperBottom);
    var tooth = 14, n = Math.ceil(PW / tooth), tw = PW / n;
    for (var i = n; i > 0; i--) {
      ctx.lineTo(M + (i - 0.5) * tw, paperBottom + 11);
      ctx.lineTo(M + (i - 1) * tw, paperBottom);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();

    layout(true);

    // 도장: 합계 오른쪽 아래에 비스듬히
    var sx = M + PW - PAD - 46, sy = stampAt + 56, R = 43;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-14 * Math.PI / 180);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = pal.stamp; ctx.fillStyle = pal.stamp;
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, R - 6, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var SANS = '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
    ctx.font = '800 17px ' + SANS; ctx.fillText(stampTop(rec.mode), 0, -8);
    ctx.font = '800 12px ' + SANS; ctx.fillText('결제 완료', 0, 12);
    ctx.restore();
    return c;
  }

  function fileName() {
    var t = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    return 'today-receipt-' + t.getFullYear() + pad(t.getMonth() + 1) + pad(t.getDate()) + '-' + pad(t.getHours()) + pad(t.getMinutes()) + '.png';
  }

  var pngBlobUrl = null, pngBlob = null, pngName = '';
  var platformDownloads = null; // 미리보기(claude.ai) 안에서만 쓰는 저장 통로, 일반 웹에선 null

  function dataUrlToBytes(url) {
    var bin = atob(url.split(',')[1]);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function onPngLinkClick(e) {
    if (!platformDownloads) return; // 일반 브라우저: <a download>가 그대로 동작
    e.preventDefault();
    var data = pngBlob || dataUrlToBytes(el.pngImg.src);
    platformDownloads.save({ filename: pngName, data: data }).then(function () {
      toast('저장했어요');
    }, function (err) {
      var code = err && err.code;
      if (code === 'declined') return;
      if (code === 'rate_limited') { toast('잠시 뒤 다시 눌러 주세요'); return; }
      toast('여기서는 파일 저장이 안 돼요. 이미지를 길게 눌러 저장해 주세요');
    });
  }
  function savePng() {
    if (!lastReceipt) return;
    var canvas;
    try { canvas = renderReceiptPng(lastReceipt); } catch (e) { toast('이미지를 만들지 못했어요'); return; }
    var url = canvas.toDataURL('image/png');
    el.pngImg.src = url;
    el.pngLink.href = url;
    pngName = fileName();
    pngBlob = null;
    el.pngLink.setAttribute('download', pngName);
    // 파일 이름이 지켜지도록 가능하면 blob 주소로 바꾼다
    if (canvas.toBlob && window.URL && URL.createObjectURL) {
      canvas.toBlob(function (blob) {
        if (!blob) return;
        if (pngBlobUrl) URL.revokeObjectURL(pngBlobUrl);
        pngBlob = blob;
        pngBlobUrl = URL.createObjectURL(blob);
        el.pngLink.href = pngBlobUrl;
      }, 'image/png');
    }
    el.pngModal.hidden = false;
    el.pngClose.focus();
  }
  function closePng() {
    el.pngModal.hidden = true;
    el.pngImg.removeAttribute('src');
    el.saveBtn.focus();
  }

  function stampTop(m) { return (MODES[m] || MODES.today).stamp; }

  function drawReceipt(data, seed, recMode) {
    setText(el.rStore, data.store, '기록 없음');
    setText(el.rDate, data.date, '날짜 기록 없음');
    el.rNo.textContent = 'No.' + String(seed % 10000).padStart(4, '0');

    while (el.rItems.firstChild) el.rItems.removeChild(el.rItems.firstChild);
    if (data.items.length) {
      data.items.forEach(function (it) {
        var li = document.createElement('li');
        li.className = 'r-item';
        li.appendChild(span(it.name));
        li.appendChild(span(it.qty || '—', !it.qty));
        li.appendChild(span(it.price ? P.formatPrice(it.price) : '기록 없음', !it.price));
        el.rItems.appendChild(li);
      });
    } else {
      var li = document.createElement('li');
      li.className = 'r-item';
      li.appendChild(span('품목 기록 없음', true));
      el.rItems.appendChild(li);
    }

    while (el.rTotal.firstChild) el.rTotal.removeChild(el.rTotal.firstChild);
    if (data.total) {
      el.rTotal.textContent = P.formatPrice(data.total);
      el.rTotal.classList.remove('empty');
    } else if (data.computedTotal !== null) {
      el.rTotal.textContent = P.formatWon(data.computedTotal);
      var sm = document.createElement('small');
      sm.textContent = '(자동 계산)';
      el.rTotal.appendChild(sm);
      el.rTotal.classList.remove('empty');
    } else {
      setText(el.rTotal, '', '기록 없음');
    }

    setText(el.rMemo, data.memo ? '“' + data.memo + '”' : '', '기록 없음');
    el.rStampTop.textContent = stampTop(recMode);
    el.rCouponText.textContent = data.coupon || '';
    el.rCoupon.hidden = !data.coupon;
    lastReceipt = { data: data, seed: seed, mode: recMode };
    drawBarcode(seed);
  }

  var FIELD_NAMES = { store: '가게', date: '날짜', items: '품목', total: '합계', memo: '메모' };
  var PROBLEM_TEXT = {
    'empty': ['붙여넣은 내용이 비어 있어요.', '캐릭터의 답을 길게 눌러 전체 복사한 뒤 붙여넣어 주세요.'],
    'pasted-ooc': ['OOC 문구를 그대로 붙여넣은 것 같아요.', '이 칸에는 OOC를 보낸 뒤 캐릭터가 보낸 답을 붙여넣어야 해요.'],
    'roleplay': ['캐릭터가 롤플레이로 답한 것 같아요.', '"가게:", "품목:" 같은 형식 줄이 보이지 않아요. 아래 OOC를 다시 보내 보세요.'],
    'no-labels': ['형식 줄을 찾지 못했어요.', '"가게:", "품목: 사건 | 수량 | 가격" 같은 줄이 있어야 읽을 수 있어요. 아래 OOC를 다시 보내 보세요.']
  };

  function showNotice(title, lines) {
    el.noticeTitle.textContent = title;
    while (el.noticeList.firstChild) el.noticeList.removeChild(el.noticeList.firstChild);
    lines.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      el.noticeList.appendChild(li);
    });
    el.notice.hidden = false;
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isWide() {
    return window.matchMedia && window.matchMedia('(min-width: 900px)').matches;
  }
  function showIntro() {
    el.receiptWrap.hidden = true;
    el.afterActions.hidden = true;
    el.introClip.hidden = false;
  }

  function printReceipt() {
    var raw = el.reply.value;
    save();
    var data = P.parse(raw);
    el.notice.hidden = true;

    if (!data.found) {
      var p = PROBLEM_TEXT[data.problems[0]] || PROBLEM_TEXT['no-labels'];
      showNotice(p[0], [p[1], '다시 보내기 전, 캐릭터의 이전 답을 지우거나 재생성해도 좋아요.']);
      showIntro();
      if (!isWide()) el.notice.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      return;
    }

    if (data.missing.length) {
      var miss = data.missing.map(function (k) { return FIELD_NAMES[k]; }).join(', ');
      showNotice('일부만 읽었어요.', [miss + ' 항목을 찾지 못해 "기록 없음"으로 표시했어요.', '더 채우고 싶다면 아래 OOC를 다시 보내 보세요.']);
    }

    var seed = hash(raw);
    drawReceipt(data, seed, mode);
    var rec = addToArchive({ data: data, seed: seed, mode: mode });
    currentId = rec ? rec.id : null;
    renderArchive();
    showReceipt(true);
  }

  function showReceipt(animate) {
    el.introClip.hidden = true;
    el.receiptWrap.hidden = false;
    el.afterActions.hidden = false;
    el.receiptWrap.classList.remove('printing');
    if (animate && !reducedMotion()) {
      void el.receiptWrap.offsetWidth; // 애니메이션 재시작
      el.receiptWrap.classList.add('printing');
    }
    // PC에서는 영수증이 왼쪽에 고정돼 있어 스크롤하지 않는다
    if (!isWide()) el.receiptWrap.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------- 보관함 (이 브라우저 localStorage) ---------- */
  var currentId = null;
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 300) : ''; }
  function cleanRecord(r) {
    if (!r || typeof r !== 'object' || !r.data || typeof r.data !== 'object') return null;
    var d = r.data;
    var items = Array.isArray(d.items) ? d.items.slice(0, 12).map(function (it) {
      return { name: str(it && it.name), qty: str(it && it.qty, 40), price: str(it && it.price, 60) };
    }).filter(function (it) { return it.name; }) : [];
    var ct = typeof d.computedTotal === 'number' && isFinite(d.computedTotal) ? d.computedTotal : null;
    return {
      id: str(r.id, 40) || String(Date.now()),
      at: typeof r.at === 'number' ? r.at : Date.now(),
      mode: MODES[r.mode] ? r.mode : 'today',
      seed: typeof r.seed === 'number' ? r.seed >>> 0 : 1,
      data: {
        store: str(d.store), date: str(d.date), items: items, total: str(d.total, 60),
        memo: str(d.memo, 500), coupon: str(d.coupon), computedTotal: ct
      }
    };
  }
  function loadArchive() {
    try {
      var list = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || '[]');
      return Array.isArray(list) ? list.map(cleanRecord).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function saveArchive(list) {
    while (true) {
      try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(list)); return true; }
      catch (e) {
        if (!list.length) return false;
        list.pop(); // 저장 공간이 모자라면 오래된 것부터 뺀다
      }
    }
  }
  function addToArchive(r) {
    var rec = cleanRecord({ id: r.seed.toString(36) + '-' + Date.now().toString(36), at: Date.now(), mode: r.mode, seed: r.seed, data: r.data });
    if (!rec) return null;
    var list = loadArchive().filter(function (x) { return !(x.seed === rec.seed && x.mode === rec.mode); }); // 같은 답은 한 장만
    list.unshift(rec);
    if (list.length > ARCHIVE_MAX) list.length = ARCHIVE_MAX;
    saveArchive(list);
    return rec;
  }
  function removeFromArchive(id) {
    saveArchive(loadArchive().filter(function (x) { return x.id !== id; }));
  }
  function totalText(d) {
    if (d.total) return P.formatPrice(d.total);
    if (d.computedTotal !== null) return P.formatWon(d.computedTotal);
    return '합계 없음';
  }
  function whenText(ms) {
    var t = new Date(ms), pad = function (n) { return String(n).padStart(2, '0'); };
    return t.getFullYear() + '.' + pad(t.getMonth() + 1) + '.' + pad(t.getDate()) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
  }
  function twoTap(btn, label, armedLabel, action) {
    var timer = null;
    function reset() { clearTimeout(timer); timer = null; btn.textContent = label; btn.classList.remove('armed'); }
    btn.textContent = label;
    btn.addEventListener('click', function () {
      if (!timer) { btn.textContent = armedLabel; btn.classList.add('armed'); timer = setTimeout(reset, 3000); return; }
      reset();
      action();
    });
  }
  function renderArchive() {
    var list = loadArchive();
    while (el.archiveList.firstChild) el.archiveList.removeChild(el.archiveList.firstChild);
    list.forEach(function (r) {
      var li = document.createElement('li');
      var open = document.createElement('button');
      open.type = 'button';
      open.className = 'archive-open' + (r.id === currentId ? ' current' : '');
      var b = document.createElement('b');
      b.textContent = r.data.store || '이름 없는 영수증';
      var sm = document.createElement('small');
      sm.textContent = MODES[r.mode].label + ' · ' + totalText(r.data) + ' · ' + whenText(r.at);
      open.appendChild(b);
      open.appendChild(sm);
      open.setAttribute('aria-label', (r.data.store || '이름 없는 영수증') + ', ' + sm.textContent + ' 영수증 보기');
      open.addEventListener('click', function () {
        currentId = r.id;
        el.notice.hidden = true;
        drawReceipt(r.data, r.seed, r.mode);
        renderArchive();
        showReceipt(false);
      });
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'archive-del';
      del.setAttribute('aria-label', '이 영수증 삭제');
      twoTap(del, '삭제', '정말?', function () {
        removeFromArchive(r.id);
        if (r.id === currentId) { currentId = null; showIntro(); }
        renderArchive();
        toast('보관함에서 지웠어요');
      });
      li.appendChild(open);
      li.appendChild(del);
      el.archiveList.appendChild(li);
    });
    el.archiveCount.textContent = list.length ? list.length + '장' : '';
    el.archiveEmpty.hidden = list.length > 0;
    el.archiveTools.hidden = list.length === 0;
  }

  /* ---------- 종이 테마 ---------- */
  function applyPaper() {
    el.stage.setAttribute('data-paper', paper);
    el.paperBtns.forEach(function (b) {
      var on = b.getAttribute('data-paper') === paper;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }

  var clearArmed = null;
  function clearAll() {
    // confirm()이 막힌 환경도 있어 버튼을 두 번 누르는 방식으로 확인한다
    if (!clearArmed) {
      el.clearBtn.textContent = '한 번 더 누르면 지워요';
      el.clearBtn.classList.add('armed');
      clearArmed = setTimeout(disarmClear, 3000);
      return;
    }
    disarmClear();
    el.reply.value = '';
    save(); // 답만 지우고 모드·종이 선택은 남긴다
    el.notice.hidden = true;
    showIntro();
    renderOoc();
    toast('지웠어요');
  }

  function disarmClear() {
    clearTimeout(clearArmed);
    clearArmed = null;
    el.clearBtn.textContent = '붙여넣은 답 지우기';
    el.clearBtn.classList.remove('armed');
  }

  /* ---------- 연결 ---------- */
  load();
  renderOoc();
  applyPaper();
  renderArchive();
  twoTap(el.archiveClear, '보관함 비우기', '한 번 더 누르면 모두 지워요', function () {
    saveArchive([]);
    try { localStorage.removeItem(ARCHIVE_KEY); } catch (e) { /* 무시 */ }
    if (currentId) { currentId = null; showIntro(); }
    renderArchive();
    toast('보관함을 비웠어요');
  });
  el.paperBtns.forEach(function (b, i) {
    function pick(p) { paper = p; applyPaper(); save(); }
    b.addEventListener('click', function () { pick(b.getAttribute('data-paper')); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var next = el.paperBtns[(i + (e.key === 'ArrowRight' ? 1 : el.paperBtns.length - 1)) % el.paperBtns.length];
      pick(next.getAttribute('data-paper'));
      next.focus();
    });
  });
  (function intro() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var dt = document.getElementById('introDate');
    if (dt) dt.textContent = d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    var bc = document.getElementById('introBarcode');
    if (bc) drawBarcode(hash('오늘의 영수증'), bc);
  })();
  el.reply.addEventListener('input', save);
  el.copyOoc.addEventListener('click', function () { copyFrom(el.oocText); });
  el.copyRetry.addEventListener('click', function () { copyFrom(el.retryText); });
  el.printBtn.addEventListener('click', printReceipt);
  el.clearBtn.addEventListener('click', clearAll);
  el.saveBtn.addEventListener('click', savePng);
  el.pngClose.addEventListener('click', closePng);
  function setMode(m) { if (MODES[m] && m !== mode) { mode = m; renderOoc(); save(); } }
  el.modeBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var next = el.modeBtns[(i + (e.key === 'ArrowRight' ? 1 : el.modeBtns.length - 1)) % el.modeBtns.length];
      setMode(next.getAttribute('data-mode'));
      next.focus();
    });
  });
  el.pngLink.addEventListener('click', onPngLinkClick);
  if (window.claude && typeof window.claude.use === 'function') {
    try {
      window.claude.use('downloads').then(function (ns) { platformDownloads = ns || null; }, function () {});
    } catch (e) { /* 일반 웹 환경 */ }
  }
  el.pngModal.addEventListener('click', function (e) { if (e.target === el.pngModal) closePng(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !el.pngModal.hidden) closePng(); });
  el.againBtn.addEventListener('click', function () {
    currentId = null;
    renderArchive();
    el.reply.value = '';
    save();
    el.notice.hidden = true;
    showIntro();
    el.reply.focus();
  });
})();
