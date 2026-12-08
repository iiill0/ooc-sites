/* OOC 결과 카드 공통 엔진
 * - 관대한 답장 파서 (라벨: 값 형식)
 * - 화면(DOM)과 PNG(캔버스)를 같은 "블록" 목록으로 그린다
 * - 복사, 이 브라우저(localStorage) 저장, 보관함, 종이 테마, PNG 저장
 * 붙여넣은 글은 항상 textContent / 캔버스 fillText로만 쓰고 HTML로 해석하지 않는다.
 */
(function () {
  'use strict';

  var OOC = window.OOC = {};

  /* =====================================================================
   * 1. 파서
   * ===================================================================== */
  var OPEN = '\\[【［「『<〈《(（';
  var CLOSE = '\\]】］」』>〉》)）';
  var RE_COLON = new RegExp('^[' + OPEN + ']?\\s*([^:=' + CLOSE + ']{1,16}?)\\s*[' + CLOSE + ']?\\s*[:=]\\s*(.*)$');
  var RE_BRACKET = new RegExp('^[' + OPEN + ']\\s*([^' + CLOSE + ']{1,16}?)\\s*[' + CLOSE + ']\\s*(.*)$');
  var RE_DASH = /^([^:=|]{1,16}?)\s*[-–—]+\s+(.+)$/;
  var RE_SPACE_PIPE1 = /^(\S{1,8})\s+(.+\|.+)$/;
  var RE_SPACE_PIPE2 = /^(\S{1,8}\s\S{1,8})\s+(.+\|.+)$/;
  var RE_BARE = /^([^:=|]{1,16}?)\s*[-–—:=]*$/;
  var RE_NUMBERED = /^([A-Za-z가-힣]{1,3}\d{1,2})[.)]?\s+(.+)$/;

  function normalizeChars(s) {
    return String(s)
      .replace(/　/g, ' ')
      .replace(/[：﹕꞉]/g, ':')
      .replace(/[｜¦│┃]/g, '|')
      .replace(/／/g, '/')
      .replace(/＝/g, '=')
      .replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xFEE0); })
      .replace(/[Ａ-Ｚａ-ｚ]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xFEE0); })
      .replace(/，/g, ',')
      .replace(/￦/g, '₩')
      .replace(/[​-‍﻿]/g, '');
  }

  function stripDecor(line) {
    var prev;
    do {
      prev = line;
      line = line.replace(/^\s*(?:[>#*\-–—•·▶▷►◆◇■□★☆♡♥❤✦✧+=]+|\d{1,2}[.)]|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]+)\s*/u, '');
    } while (line !== prev);
    return line.replace(/\s+$/, '');
  }

  function normLabel(s) {
    return String(s).replace(/\s+/g, '').replace(/[.)\]]+$/, '').toLowerCase();
  }

  function guideValues(template) {
    // 형식 안내 줄의 값("(작중 날짜)", "곡 제목 | 한 줄 코멘트")을 모아 둔다: AI가 그대로 베끼면 버린다
    var out = { '…': 1, '...': 1, '-': 1, '—': 1 };
    String(template).split('\n').forEach(function (l) {
      var m = l.match(/^[^:(]{1,16}:\s*(.+)$/);
      if (!m) return;
      var v = m[1].trim();
      if (/\{\{/.test(v)) return;
      out[v.replace(/\s+/g, ' ')] = 1;
      var inner = v.match(/^\((.+)\)$/);
      if (inner) out[inner[1].replace(/\s+/g, ' ')] = 1;
      out[v.replace(/\s*\(.*?\)\s*/g, '').trim()] = 1;
    });
    delete out[''];
    return out;
  }

  function makeParser(site) {
    var byLabel = {};
    site.fields.forEach(function (f) {
      f.labels.forEach(function (l) { byLabel[normLabel(l)] = f; });
    });
    function fieldOf(name) {
      var n = normLabel(name);
      if (byLabel[n]) return byLabel[n];
      for (var i = 0; i < site.fields.length; i++) {
        var re = site.fields[i].labelRe;
        if (re && re.test(n)) return site.fields[i];
      }
      return null;
    }
    function matchLabel(line) {
      var m = line.match(RE_COLON), f;
      if (m && (f = fieldOf(m[1]))) return { f: f, value: m[2] };
      m = line.match(RE_BRACKET);
      if (m && (f = fieldOf(m[1]))) return { f: f, value: m[2].replace(/^[:=\-–—]\s*/, '') };
      m = line.match(RE_DASH);
      if (m && (f = fieldOf(m[1]))) return { f: f, value: m[2] };
      m = line.match(RE_SPACE_PIPE1);
      if (m && (f = fieldOf(m[1]))) return { f: f, value: m[2] };
      m = line.match(RE_SPACE_PIPE2);
      if (m && (f = fieldOf(m[1]))) return { f: f, value: m[2] };
      m = line.match(RE_NUMBERED);
      if (m && (f = fieldOf(m[1])) && f.type === 'list') return { f: f, value: m[2] };
      m = line.match(RE_BARE);
      if (m && (f = fieldOf(m[1]))) return { f: f, value: '' };
      // 콜론 없이 쓰는 머리말 ("P.S. …", "To. …")
      for (var i = 0; i < site.fields.length; i++) {
        var pr = site.fields[i].prefixRe;
        if (pr && (m = line.match(pr))) return { f: site.fields[i], value: m[1] || '' };
      }
      return null;
    }
    function catchAllField() {
      for (var i = 0; i < site.fields.length; i++) if (site.fields[i].catchAll) return site.fields[i];
      return null;
    }

    return function parse(text, template, variantId) {
      var guides = guideValues(template || '');
      function clean(v) {
        v = String(v || '').trim();
        v = v.replace(/^["“”'‘’「『]+|["“”'‘’」』]+$/g, '').trim();
        var key = v.replace(/\s+/g, ' ');
        if (guides[key]) return '';
        var inner = key.match(/^\((.+)\)$/);
        if (inner && guides[inner[1]]) return '';
        return v;
      }
      function cols(v, n) {
        v = v.replace(/^\s*\|+\s*|\s*\|+\s*$/g, '');
        var parts = /\|/.test(v) ? v.split(/\s*\|\s*/) : v.split(/\s+\/\s+/);
        parts = parts.map(function (p) { return clean(p); });
        if (n <= 1) return [parts.join(' ').trim()];
        if (parts.length > n) parts = parts.slice(0, n - 1).concat([parts.slice(n - 1).join(' · ')]);
        while (parts.length < n) parts.push('');
        return parts;
      }

      var values = {};
      site.fields.forEach(function (f) { values[f.key] = (f.type === 'list') ? [] : (f.type === 'row' ? null : ''); });
      var result = { values: values, found: 0, missing: [], problems: [] };
      var src = normalizeChars(text || '');
      if (!src.trim()) { result.problems.push('empty'); return result; }

      var lines = src.replace(/\r\n?/g, '\n').split('\n');
      var pending = null, longKey = null, longQuoted = false, curQuoted = false, catchAll = catchAllField();
      var longField = null;
      var freeField = null, freeBuf = [], listKey = null;
      site.fields.forEach(function (f) { if (f.freeText) freeField = f; });

      function put(f, raw) {
        var v = clean(raw);
        if (f.type === 'list') {
          if (!v) return;
          var row = cols(v, f.cols || 1);
          if (row.join('').trim() && values[f.key].length < (f.max || 12)) values[f.key].push(row);
        } else if (f.type === 'row') {
          if (!v) return;
          if (!values[f.key]) values[f.key] = cols(v, f.cols || 1);
        } else if (!values[f.key] && v) {
          values[f.key] = v.slice(0, f.limit || 600);
          if (f.type === 'long') { longKey = f.key; longField = f; longQuoted = curQuoted; }
        }
      }

      for (var i = 0; i < lines.length; i++) {
        var raw = lines[i].replace(/\*\*|__|~~|`/g, '');
        if (!raw.trim()) {
          // 빈 줄: 여러 줄 값은 여기서 끝 (엽서 본문처럼 문단을 허용하는 칸은 예외)
          if (longKey && !(longField && longField.allowBlank)) longKey = null;
          listKey = null;
          continue;
        }
        curQuoted = /^\s*>/.test(raw);
        if (/^\s*\(?\s*OOC\b/i.test(raw)) continue;
        var noActions = stripDecor(raw.replace(/\*[^*\n]*\*/g, ' ').replace(/\s{2,}/g, ' ').trim());
        var noStars = stripDecor(raw.replace(/\*/g, '').trim());
        var lab = matchLabel(noActions) || matchLabel(noStars);
        if (lab) {
          pending = null; longKey = null; listKey = null;
          if (!clean(lab.value)) { if (lab.f.type === 'list') listKey = lab.f; else pending = lab.f; continue; }
          put(lab.f, lab.value);
          continue;
        }
        var line = noActions;
        if (!line) continue;
        if (/^[|\s:\-–—=]+$/.test(line)) continue; // 마크다운 표 구분선
        if (/\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:\-–—|]+$/.test(lines[i + 1]) && /-/.test(lines[i + 1])) continue; // 마크다운 표 머리줄
        if (pending) { put(pending, line); pending = null; continue; }
        if (listKey) { put(listKey, line); continue; }
        if (longKey && longQuoted && !curQuoted) longKey = null; // > 인용 블록이 끝나면 멈춘다
        if (longKey) {
          var add = clean(line);
          if (add && values[longKey].length < 1200) values[longKey] += '\n' + add;
          continue;
        }
        if (catchAll && /\|/.test(line) && line.length < 120 && !/^["“'‘]/.test(line)) { put(catchAll, line); continue; }
        // 머리말 없이 쓴 문장: 본문 칸이 비어 있으면 그쪽으로 모은다 (엽서 본문 등)
        if (freeField && freeBuf.length < 20) freeBuf.push(clean(line.replace(/^["“'‘](.*)["”'’]$/, '$1')));
      }
      var anyLabeled = site.fields.some(function (f) { var v = values[f.key]; return Array.isArray(v) ? v.length > 0 : !!v; });
      if (freeField && anyLabeled && !values[freeField.key] && freeBuf.join('').trim()) {
        values[freeField.key] = freeBuf.filter(Boolean).join('\n').slice(0, 1200);
      }

      site.fields.forEach(function (f) {
        var v = values[f.key];
        var has = f.type === 'list' ? v.length > 0 : !!(v && (Array.isArray(v) ? v.join('') : v));
        var req = f.required === true || (Array.isArray(f.required) && f.required.indexOf(variantId) >= 0);
        if (has) result.found++;
        else if (req) result.missing.push(f.name || f.key);
      });
      if (!result.found) {
        if (/형식 외의 말은 하지 마/.test(src)) result.problems.push('pasted-ooc');
        else if (/["“”]/.test(src) || /\*[^*]+\*/.test(src)) result.problems.push('roleplay');
        else result.problems.push('no-labels');
      }
      return result;
    };
  }
  OOC.makeParser = makeParser;

  /* =====================================================================
   * 2. 작은 도구
   * ===================================================================== */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var s = seed || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000) / 1000; };
  }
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
  // 값: 문자열이거나 {text, empty:true}
  function T(v) { return v && typeof v === 'object' ? v.text : (v == null ? '' : String(v)); }
  function E(v) { return !!(v && typeof v === 'object' && v.empty); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function vEl(tag, cls, v) {
    var e = el(tag, cls, T(v));
    if (E(v)) e.classList.add('empty');
    return e;
  }
  OOC.hash = hash;

  /* =====================================================================
   * 3. 날씨 아이콘 (화면 캔버스와 PNG가 같은 그림을 쓴다)
   * ===================================================================== */
  function weatherKind(s) {
    s = String(s || '');
    if (/천둥|번개|뇌우|벼락/.test(s)) return 'storm';
    if (/무지개/.test(s)) return 'rainbow';
    if (/눈|진눈|우박/.test(s) && !/눈물|눈치|눈빛|눈이 마주/.test(s)) return 'snow';
    if (/비|소나기|장마|이슬|빗|폭우|호우|눈물/.test(s)) return 'rain';
    if (/안개|흐릿|뿌연|황사/.test(s)) return 'fog';
    if (/바람|태풍|돌풍|강풍/.test(s)) return 'wind';
    if (/흐림|흐린|구름 많|먹구름|구름/.test(s)) return /조금|약간|가끔|한때/.test(s) ? 'partly' : 'cloud';
    if (/맑|해|화창|쨍|햇/.test(s)) return 'sun';
    return 'partly';
  }
  OOC.weatherKind = weatherKind;

  function drawIcon(ctx, kind, cx, cy, s, P) {
    var sun = '#f2a531', cloudFill = P.iconCloud || '#ffffff', cloudLine = P.soft, drop = P.accent;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function sunAt(x, y, r) {
      ctx.strokeStyle = sun; ctx.lineWidth = s * 0.05;
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35);
        ctx.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); ctx.stroke();
      }
      ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    function cloudAt(x, y, w) {
      ctx.fillStyle = cloudFill; ctx.strokeStyle = cloudLine; ctx.lineWidth = s * 0.035;
      ctx.beginPath();
      ctx.arc(x - w * 0.28, y + w * 0.05, w * 0.22, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(x - w * 0.05, y - w * 0.12, w * 0.28, Math.PI * 1.05, Math.PI * 1.95);
      ctx.arc(x + w * 0.27, y + w * 0.02, w * 0.24, Math.PI * 1.4, Math.PI * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (kind === 'sun') sunAt(cx, cy, s * 0.2);
    else if (kind === 'partly') { sunAt(cx + s * 0.12, cy - s * 0.1, s * 0.15); cloudAt(cx - s * 0.04, cy + s * 0.08, s * 0.62); }
    else if (kind === 'cloud') { cloudAt(cx, cy, s * 0.75); }
    else if (kind === 'rain' || kind === 'storm' || kind === 'snow') {
      cloudAt(cx, cy - s * 0.1, s * 0.72);
      if (kind === 'rain') {
        ctx.strokeStyle = drop; ctx.lineWidth = s * 0.055;
        [-0.2, 0, 0.2].forEach(function (dx, i) {
          ctx.beginPath(); ctx.moveTo(cx + dx * s, cy + s * 0.2 + (i % 2) * s * 0.04);
          ctx.lineTo(cx + dx * s - s * 0.05, cy + s * 0.34 + (i % 2) * s * 0.04); ctx.stroke();
        });
      } else if (kind === 'snow') {
        ctx.fillStyle = drop;
        [-0.2, 0, 0.2].forEach(function (dx, i) { ctx.beginPath(); ctx.arc(cx + dx * s, cy + s * 0.27 + (i % 2) * s * 0.06, s * 0.04, 0, Math.PI * 2); ctx.fill(); });
      } else {
        ctx.fillStyle = '#f2a531';
        ctx.beginPath(); ctx.moveTo(cx + s * 0.02, cy + s * 0.12); ctx.lineTo(cx - s * 0.1, cy + s * 0.3);
        ctx.lineTo(cx, cy + s * 0.3); ctx.lineTo(cx - s * 0.06, cy + s * 0.45); ctx.lineTo(cx + s * 0.12, cy + s * 0.24);
        ctx.lineTo(cx + s * 0.02, cy + s * 0.24); ctx.closePath(); ctx.fill();
      }
    } else if (kind === 'fog') {
      ctx.strokeStyle = cloudLine; ctx.lineWidth = s * 0.06;
      [-0.18, 0, 0.18].forEach(function (dy, i) {
        ctx.beginPath(); ctx.moveTo(cx - s * 0.3 + i * s * 0.05, cy + dy * s); ctx.lineTo(cx + s * 0.3 - (2 - i) * s * 0.05, cy + dy * s); ctx.stroke();
      });
    } else if (kind === 'wind') {
      ctx.strokeStyle = drop; ctx.lineWidth = s * 0.055;
      [[-0.15, 0.3], [0, 0.38], [0.15, 0.24]].forEach(function (d) {
        ctx.beginPath(); ctx.moveTo(cx - s * 0.32, cy + d[0] * s); ctx.lineTo(cx + s * (d[1] - 0.12), cy + d[0] * s);
        ctx.arc(cx + s * (d[1] - 0.12), cy + d[0] * s - s * 0.07, s * 0.07, Math.PI / 2, -Math.PI / 2, true); ctx.stroke();
      });
    } else if (kind === 'rainbow') {
      ['#e8645a', '#f2a531', '#f5d547', '#6cc070', '#5a9be8', '#8e6ad8'].forEach(function (c, i) {
        ctx.strokeStyle = c; ctx.lineWidth = s * 0.045;
        ctx.beginPath(); ctx.arc(cx, cy + s * 0.2, s * (0.38 - i * 0.045), Math.PI, 0); ctx.stroke();
      });
    }
    ctx.restore();
  }
  function iconCanvas(kind, size, P) {
    var c = el('canvas', 'b-icon');
    var d = 2;
    c.width = size * d; c.height = size * d;
    c.setAttribute('aria-hidden', 'true');
    var ctx = c.getContext('2d');
    ctx.scale(d, d);
    drawIcon(ctx, kind, size / 2, size / 2, size, P);
    return c;
  }

  /* =====================================================================
   * 4. 블록 → 화면(DOM)
   * ===================================================================== */
  function renderDom(blocks, host, P) {
    while (host.firstChild) host.removeChild(host.firstChild);
    blocks.forEach(function (b) {
      if (!b) return;
      var n;
      switch (b.t) {
        case 'band':
          n = el('div', 'b-band');
          var bl = el('div', 'b-band-l');
          bl.appendChild(vEl('p', 'b-band-title', b.text));
          if (b.sub) bl.appendChild(vEl('p', 'b-band-sub', b.sub));
          n.appendChild(bl);
          if (b.right) n.appendChild(el('p', 'b-band-r', b.right));
          break;
        case 'kicker': n = el('p', 'b-kicker', b.text); break;
        case 'title': n = vEl('h3', 'b-title', b.text); if (b.size) n.classList.add('s' + b.size); break;
        case 'sub': n = vEl('p', 'b-sub', b.text); break;
        case 'text':
          n = el('div', 'b-text' + (b.box ? ' box' : '') + (b.align === 'center' ? ' center' : b.align === 'right' ? ' right' : '') + (b.bold ? ' bold' : '') + (b.serif ? ' serif' : '') + (b.size >= 16 ? ' xl' : b.size >= 15 ? ' lg' : ''));
          if (b.label) n.appendChild(el('p', 'b-label', b.label));
          var tv = b.quote && !E(b.text) && T(b.text) ? { text: '“' + T(b.text) + '”' } : b.text;
          n.appendChild(vEl('p', 'b-body', tv));
          break;
        case 'kv':
          n = el('div', 'b-kv' + (b.grid ? ' grid' : ''));
          n.classList.add('c' + (b.cols || 2));
          b.rows.forEach(function (r) {
            var c = el('div', 'b-kv-cell' + (r.wide ? ' wide' : ''));
            c.appendChild(el('p', 'b-label', r.k));
            c.appendChild(vEl('p', 'b-val', r.v));
            n.appendChild(c);
          });
          break;
        case 'big':
          n = el('div', 'b-big');
          b.items.forEach(function (it) {
            var c = el('div', 'b-big-cell');
            c.appendChild(el('p', 'b-label', it.k));
            c.appendChild(vEl('p', 'b-big-val', it.v));
            n.appendChild(c);
          });
          break;
        case 'table':
          n = el('table', 'b-table' + (b.grid ? ' grid' : ''));
          if (b.head) {
            var th = el('thead'), tr0 = el('tr');
            b.head.forEach(function (h, i) { var c = el('th', 'a-' + ((b.align || [])[i] || 'l'), h); tr0.appendChild(c); });
            th.appendChild(tr0); n.appendChild(th);
          }
          var tb = el('tbody');
          b.rows.forEach(function (row) {
            var tr = el('tr');
            row.forEach(function (cell, i) {
              var td = vEl('td', 'a-' + ((b.align || [])[i] || 'l'), cell);
              if (i === 0 && b.firstBold) td.classList.add('bold');
              tr.appendChild(td);
            });
            tb.appendChild(tr);
          });
          n.appendChild(tb);
          break;
        case 'tracks':
          n = el('div', 'b-tracks');
          n.appendChild(el('p', 'b-side', b.side));
          var ol = el('ol');
          b.items.forEach(function (it, i) {
            var li = el('li');
            li.appendChild(el('span', 'b-tno', b.prefix + (i + 1)));
            var box = el('div');
            box.appendChild(vEl('p', 'b-ttl', it[0]));
            if (T(it[1])) box.appendChild(vEl('p', 'b-tcm', it[1]));
            li.appendChild(box);
            ol.appendChild(li);
          });
          n.appendChild(ol);
          break;
        case 'route':
          n = el('div', 'b-route');
          var f = el('div', 'b-stn'); f.appendChild(el('p', 'b-label', b.fromLabel || '출발')); f.appendChild(vEl('p', 'b-stn-name', b.from)); if (b.fromSub) f.appendChild(vEl('p', 'b-stn-sub', b.fromSub));
          var a = el('div', 'b-arrow'); a.setAttribute('aria-hidden', 'true');
          var t2 = el('div', 'b-stn r'); t2.appendChild(el('p', 'b-label', b.toLabel || '도착')); t2.appendChild(vEl('p', 'b-stn-name', b.to)); if (b.toSub) t2.appendChild(vEl('p', 'b-stn-sub', b.toSub));
          n.appendChild(f); n.appendChild(a); n.appendChild(t2);
          break;
        case 'board':
          n = el('div', 'b-board');
          var bh = el('p', 'b-board-head'); bh.appendChild(el('span', '', b.title || 'DEPARTURES')); bh.appendChild(el('span', '', b.sub || '')); n.appendChild(bh);
          var bg = el('div', 'b-board-grid');
          b.head.forEach(function (h) { bg.appendChild(el('span', 'b-board-k', h)); });
          b.row.forEach(function (v) { bg.appendChild(vEl('span', 'b-board-v', v)); });
          n.appendChild(bg);
          if (b.status) { var bs = el('p', 'b-board-status'); bs.appendChild(el('i', '')); bs.appendChild(el('span', '', b.status)); n.appendChild(bs); }
          break;
        case 'stops':
          n = el('div', 'b-stops-wrap');
          if (b.label) n.appendChild(el('p', 'b-label', b.label));
          var ol = el('ol', 'b-stops');
          if (b.padRight) ol.style.paddingRight = b.padRight + 'px';
          b.items.forEach(function (it) {
            var li = el('li', 'b-stop ' + (it.kind || 'via'));
            var nm = vEl('span', 'b-stop-name', it.name);
            li.appendChild(nm);
            if (it.tag) li.appendChild(el('span', 'b-stop-tag', it.tag));
            if (T(it.sub)) li.appendChild(vEl('span', 'b-stop-sub', it.sub));
            ol.appendChild(li);
          });
          n.appendChild(ol);
          break;
        case 'slots':
          n = el('div', 'b-slots');
          b.items.forEach(function (it) {
            var c = el('div', 'b-slot');
            c.appendChild(el('p', 'b-slot-label', it.label));
            c.appendChild(iconCanvas(it.kind, 44, P));
            c.appendChild(vEl('p', 'b-slot-main', it.main));
            c.appendChild(vEl('p', 'b-slot-temp', it.temp));
            if (T(it.note)) c.appendChild(vEl('p', 'b-slot-note', it.note));
            n.appendChild(c);
          });
          break;
        case 'chips':
          n = el('div', 'b-chips');
          if (b.label) n.appendChild(el('p', 'b-label', b.label));
          var wrapc = el('div', 'b-chip-row');
          if (!b.items.length) wrapc.appendChild(vEl('span', 'b-chip', { text: '기록 없음', empty: true }));
          b.items.forEach(function (c) { wrapc.appendChild(el('span', 'b-chip', c)); });
          n.appendChild(wrapc);
          break;
        case 'lines':
          n = el('div', 'b-lines');
          if (b.label) n.appendChild(el('p', 'b-label', b.label));
          n.appendChild(vEl('p', 'b-lines-body', b.text));
          break;
        case 'postage':
          n = el('div', 'b-postage');
          n.appendChild(el('p', 'b-postage-kicker', b.kicker || 'POST CARD'));
          var mark = el('div', 'b-postmark'); mark.appendChild(vEl('span', '', b.mark));
          var st = el('div', 'b-stampbox'); st.appendChild(vEl('span', '', b.word));
          n.appendChild(mark); n.appendChild(st);
          break;
        case 'idrow':
          n = el('div', 'b-idrow');
          var ph = el('div', 'b-photo'); ph.appendChild(el('span', 'b-photo-in', b.photo || '')); ph.appendChild(el('span', 'b-photo-cap', '사진'));
          var kv = el('div', 'b-idkv');
          b.rows.forEach(function (r) {
            var rr = el('div', 'b-idkv-row');
            rr.appendChild(el('span', 'b-label', r.k));
            rr.appendChild(vEl('span', 'b-val', r.v));
            kv.appendChild(rr);
          });
          n.appendChild(ph); n.appendChild(kv);
          break;
        case 'alert':
          n = el('div', 'b-alert');
          n.appendChild(el('p', 'b-alert-label', b.label));
          n.appendChild(vEl('p', 'b-alert-text', b.text));
          break;
        case 'rule': n = el('div', 'b-rule ' + (b.style || 'dash')); n.setAttribute('aria-hidden', 'true'); break;
        case 'stamp':
          n = el('div', 'b-stamp-anchor');
          var s = el('div', 'b-stamp ' + (b.shape || 'circle') + ' ' + (b.side || 'right'));
          s.setAttribute('aria-hidden', 'true');
          s.appendChild(el('span', 's-top', b.top));
          if (b.bottom) s.appendChild(el('span', 's-bot', b.bottom));
          if (b.dy) s.classList.add('dy' + b.dy);
          n.appendChild(s);
          break;
        case 'barcode':
          n = el('div', 'b-barcode');
          var svgNS = 'http://www.w3.org/2000/svg';
          var svg = document.createElementNS(svgNS, 'svg');
          svg.setAttribute('viewBox', '0 0 200 48');
          svg.setAttribute('preserveAspectRatio', 'none');
          svg.setAttribute('aria-hidden', 'true');
          barList(b.seed).forEach(function (bb) {
            var r = document.createElementNS(svgNS, 'rect');
            r.setAttribute('x', bb[0].toFixed(2)); r.setAttribute('y', '0');
            r.setAttribute('width', bb[1].toFixed(2)); r.setAttribute('height', '48');
            svg.appendChild(r);
          });
          n.appendChild(svg);
          n.appendChild(el('p', 'b-code', codeDigits(b.seed)));
          break;
        case 'note': n = el('p', 'b-note', b.text); break;
        case 'space': n = el('div', 'b-space'); if (b.h) n.style.height = b.h + 'px'; break;
        default: return;
      }
      host.appendChild(n);
    });
  }

  /* =====================================================================
   * 5. 블록 → PNG(캔버스)
   * ===================================================================== */
  function wrapText(ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var line = '';
      para.split(/(\s+)/).forEach(function (w) {
        if (ctx.measureText(line + w).width <= maxW) { line += w; return; }
        if (line.trim()) { out.push(line.trim()); line = ''; }
        w = w.replace(/^\s+/, '');
        while (ctx.measureText(w).width > maxW && w.length > 1) {
          var k = 1;
          while (k < w.length && ctx.measureText(w.slice(0, k + 1)).width <= maxW) k++;
          out.push(w.slice(0, k));
          w = w.slice(k);
        }
        line = w;
      });
      out.push(line.trim());
    });
    while (out.length > 1 && out[out.length - 1] === '') out.pop();
    return out.length ? out : [''];
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function alpha(hex, a) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    var n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function layoutCanvas(ctx, blocks, box, draw, P, F, marks) {
    var X = box.x, W = box.w, y = box.y;
    function font(px, weight, fam) { return (weight || 400) + ' ' + px + 'px ' + (fam || F.body); }
    function txt(t, x, yy, f, color, align) {
      if (!draw) return;
      ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(t, x, yy);
    }
    function para(v, x, w, size, weight, fam, lh, align, colorOverride) {
      var f = font(size, weight, fam);
      ctx.font = f;
      var lines = wrapText(ctx, T(v), w);
      var col = colorOverride || (E(v) ? P.soft : P.ink);
      var ax = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
      lines.forEach(function (l, i) { txt(l, ax, y + size + i * lh, f, col, align); });
      return lines.length * lh;
    }
    function hline(x1, x2, yy, style, color) {
      if (!draw) return;
      ctx.save();
      ctx.strokeStyle = color || P.line; ctx.lineWidth = style === 'double' ? 1 : 1.4;
      ctx.setLineDash(style === 'dash' ? [5, 4] : style === 'dot' ? [1.5, 4] : []);
      ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke();
      if (style === 'double') { ctx.beginPath(); ctx.moveTo(x1, yy + 3.5); ctx.lineTo(x2, yy + 3.5); ctx.stroke(); }
      ctx.restore();
    }
    function label(t, x, yy, align) { txt(t, align === 'right' ? x : x, yy + 11, font(11, 600), P.soft, align); return 16; }

    function measure(b) {
      return layoutCanvas(ctx, [b], { x: X, w: W, y: y, paperX: box.paperX, paperW: box.paperW, paperY: box.paperY }, false, P, F, { notches: [], stamps: [] }) - y;
    }
    function paintBg(b) {
      if (!draw) return;
      var hh;
      if (b.t === 'text' && b.box) {
        hh = measure(b) - 6;
        ctx.save(); ctx.fillStyle = alpha(P.accent, 0.09); rrect(ctx, X, y, W, hh, 10); ctx.fill(); ctx.restore();
      } else if (b.t === 'alert') {
        hh = measure(b) - 12;
        ctx.save(); ctx.fillStyle = alpha(P.accent, 0.12); rrect(ctx, X, y, W, hh, 8); ctx.fill();
        ctx.fillStyle = P.accent; ctx.fillRect(X, y, 4, hh); ctx.restore();
      } else if (b.t === 'slots') {
        hh = measure(b) - 14;
        var n = b.items.length, g = 8, sw = (W - g * (n - 1)) / n;
        ctx.save(); ctx.fillStyle = alpha(P.accent, 0.09);
        for (var k = 0; k < n; k++) { rrect(ctx, X + k * (sw + g), y, sw, hh, 12); ctx.fill(); }
        ctx.restore();
      }
    }

    blocks.forEach(function (b) {
      if (!b) return;
      var h = 0, i;
      paintBg(b);
      switch (b.t) {
        case 'band': {
          var bh = b.sub ? 70 : 56;
          var top = box.paperY;
          if (draw) { ctx.fillStyle = P.band || P.accent; ctx.fillRect(box.paperX, top, box.paperW, bh); }
          var bandInk = P.bandInk || '#ffffff';
          txt(T(b.text), X, top + 30, font(19, 800, F.title), bandInk, 'left');
          if (b.sub) txt(T(b.sub), X, top + 52, font(12.5, 500), alpha(bandInk.length === 7 ? bandInk : '#ffffff', 0.85), 'left');
          if (b.right) txt(b.right, X + W, top + (b.sub ? 44 : 38), font(26, 800, F.title), bandInk, 'right');
          y = top + bh + 18;
          return;
        }
        case 'kicker':
          ctx.font = font(11.5, 700, F.mono);
          txt(b.text, X + W / 2, y + 12, font(11.5, 700, F.mono), P.accent, 'center');
          h = 22; break;
        case 'title': {
          var sz = b.size || 23;
          h = para(b.text, X, W, sz, 800, F.title, sz * 1.28, 'center') + 4; break;
        }
        case 'sub': h = para(b.text, X, W, 13, 400, F.body, 19, 'center', P.soft) + 2; break;
        case 'text': {
          var pad = b.box ? 12 : 0;
          var y0 = y;
          y += pad;
          if (b.label) { label(b.label, X + pad, y); y += 18; }
          var tv = b.quote && !E(b.text) && T(b.text) ? { text: '“' + T(b.text) + '”' } : b.text;
          var hh = para(tv, X + pad, W - pad * 2, b.size || 14, b.bold ? 700 : 400, b.serif ? F.title : F.body, (b.size || 14) * 1.6, b.align || 'left');
          y += hh + pad;
          h = 0; y += 6; void y0; break;
        }
        case 'kv': {
          var c = b.cols || 2, gap = b.grid ? 0 : 14;
          var cw = (W - gap * (c - 1)) / c;
          var rows = [], cur = [];
          b.rows.forEach(function (r) {
            if (r.wide) { if (cur.length) rows.push(cur); rows.push([r]); cur = []; }
            else { cur.push(r); if (cur.length === c) { rows.push(cur); cur = []; } }
          });
          if (cur.length) rows.push(cur);
          rows.forEach(function (row) {
            var y0 = y, maxH = 0;
            row.forEach(function (r, ci) {
              var w = r.wide ? W : cw, x = X + ci * (cw + gap);
              var ip = b.grid ? 8 : 0;
              var yy = y;
              y = y0 + ip;
              label(r.k, x + ip, y);
              y += 17;
              var hh = para(r.v, x + ip, w - ip * 2, 14.5, 700, F.body, 20, 'left');
              var ch = 17 + hh + ip * 2;
              if (b.grid && draw) { ctx.save(); ctx.strokeStyle = P.line; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y0 + 0.5, w - 1, 0); ctx.restore(); }
              maxH = Math.max(maxH, ch);
              y = yy;
            });
            if (b.grid && draw) {
              ctx.save(); ctx.strokeStyle = P.line; ctx.lineWidth = 1;
              row.forEach(function (r, ci) { var w = r.wide ? W : cw; ctx.strokeRect(X + ci * (cw + gap) + 0.5, y0 + 0.5, w - 1, maxH - 1); });
              ctx.restore();
            }
            y = y0 + maxH + (b.grid ? 0 : 10);
          });
          h = 0; y += b.grid ? 10 : 2; break;
        }
        case 'big': {
          var n = b.items.length, g = 8, bw = (W - g * (n - 1)) / n, maxH2 = 0, y0b = y;
          b.items.forEach(function (it, k) {
            var x = X + k * (bw + g);
            y = y0b + 10;
            label(it.k, x + bw / 2, y, 'center');
            y += 18;
            var hh = para(it.v, x + 6, bw - 12, 16.5, 800, F.title, 21, 'center');
            maxH2 = Math.max(maxH2, 10 + 18 + hh + 10);
          });
          if (draw) {
            ctx.save(); ctx.strokeStyle = P.line; ctx.lineWidth = 1.2;
            b.items.forEach(function (it, k) { rrect(ctx, X + k * (bw + g) + 0.5, y0b + 0.5, bw - 1, maxH2, 8); ctx.stroke(); });
            ctx.restore();
          }
          y = y0b + maxH2 + 14; h = 0; break;
        }
        case 'table': {
          var ws = b.widths || b.rows[0].map(function () { return 1; });
          var sum = ws.reduce(function (a, v) { return a + v; }, 0);
          var colW = ws.map(function (v) { return W * v / sum; });
          var al = b.align || [];
          var sz2 = b.size || 13.5, p2 = b.grid ? 7 : 5;
          function row(cells, head) {
            var y0 = y, maxH = 0, xx = X;
            cells.forEach(function (cell, k) {
              var a = al[k] === 'r' ? 'right' : al[k] === 'c' ? 'center' : 'left';
              y = y0 + p2;
              var hh = head
                ? para(cell, xx + p2, colW[k] - p2 * 2, 11.5, 700, F.body, 16, a, P.soft)
                : para(cell, xx + p2, colW[k] - p2 * 2, sz2, (k === 0 && b.firstBold) ? 700 : 400, F.body, sz2 * 1.5, a);
              maxH = Math.max(maxH, hh + p2 * 2);
              xx += colW[k];
            });
            if (draw) {
              ctx.save(); ctx.strokeStyle = P.line; ctx.lineWidth = 1;
              if (b.grid) {
                var x3 = X;
                if (head) { ctx.fillStyle = alpha(P.accent, 0.07); ctx.fillRect(X, y0, W, maxH); }
                colW.forEach(function (cw2) { ctx.strokeRect(x3 + 0.5, y0 + 0.5, cw2 - 1, maxH - 1); x3 += cw2; });
              } else {
                ctx.setLineDash(head ? [] : [4, 4]);
                ctx.beginPath(); ctx.moveTo(X, y0 + maxH); ctx.lineTo(X + W, y0 + maxH); ctx.stroke();
              }
              ctx.restore();
            }
            y = y0 + maxH;
          }
          if (b.head) row(b.head, true);
          b.rows.forEach(function (r) { row(r, false); });
          y += 12; h = 0; break;
        }
        case 'tracks': {
          txt(b.side, X, y + 13, font(12.5, 800, F.mono), P.accent, 'left');
          y += 20;
          hline(X, X + W, y, 'solid', P.accent);
          y += 8;
          b.items.forEach(function (it, k) {
            txt(b.prefix + (k + 1), X, y + 15, font(12, 700, F.mono), P.soft, 'left');
            var hh = para(it[0], X + 34, W - 34, 14.5, 700, F.body, 20, 'left');
            y += hh;
            if (T(it[1])) y += para(it[1], X + 34, W - 34, 12.5, 400, F.body, 18, 'left', P.soft);
            y += 8;
          });
          y += 6; h = 0; break;
        }
        case 'route': {
          var half = (W - 54) / 2, y0r = y;
          label(b.fromLabel || '출발', X, y);
          label(b.toLabel || '도착', X + W, y, 'right');
          y += 18;
          var h1 = para(b.from, X, half, 21, 800, F.title, 25, 'left');
          var h2 = para(b.to, X + W - half, half, 21, 800, F.title, 25, 'right');
          var yMid = y + 14;
          y += Math.max(h1, h2);
          var yS = y;
          var s1 = b.fromSub ? para(b.fromSub, X, half, 12, 400, F.body, 17, 'left', P.soft) : 0;
          var s2 = b.toSub ? para(b.toSub, X + W - half, half, 12, 400, F.body, 17, 'right', P.soft) : 0;
          y = yS + Math.max(s1, s2);
          if (draw) {
            var ax1 = X + half + 8, ax2 = X + W - half - 8;
            ctx.save(); ctx.strokeStyle = P.accent; ctx.fillStyle = P.accent; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(ax1, yMid); ctx.lineTo(ax2 - 6, yMid); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(ax2, yMid); ctx.lineTo(ax2 - 9, yMid - 5); ctx.lineTo(ax2 - 9, yMid + 5); ctx.closePath(); ctx.fill();
            ctx.restore();
          }
          y += 14; h = 0; void y0r; break;
        }
        case 'board': {
          var bpad = 14, bx = X, bw2 = W, nC = b.head.length;
          var wts = b.widths || b.head.map(function () { return 1; }), wsum = wts.reduce(function (a, c2) { return a + c2; }, 0);
          var cw = wts.map(function (w0) { return (bw2 - bpad * 2 - (nC - 1) * 12) * w0 / wsum; });
          ctx.font = font(13.5, 700);
          var vl = b.row.map(function (v, k) { return wrapText(ctx, T(v), cw[k]); });
          var nl = Math.max.apply(null, vl.map(function (l) { return l.length; }));
          var bH = bpad + 16 + 10 + 14 + 4 + nl * 20 + (b.status ? 26 : 0) + bpad - 4;
          var BI = P.boardInk || '#ffc94a';
          if (draw) { ctx.save(); ctx.fillStyle = P.board || '#1c2230'; rrect(ctx, bx, y, bw2, bH, 10); ctx.fill(); ctx.restore(); }
          var yy3 = y + bpad;
          txt(b.title || 'DEPARTURES', bx + bpad, yy3 + 12, font(12, 800, F.mono), BI, 'left');
          txt(b.sub || '', bx + bw2 - bpad, yy3 + 12, font(12, 600), alpha(BI, 0.7), 'right');
          yy3 += 16;
          if (draw) { ctx.save(); ctx.strokeStyle = alpha(BI, 0.25); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx + bpad, yy3 + 4); ctx.lineTo(bx + bw2 - bpad, yy3 + 4); ctx.stroke(); ctx.restore(); }
          yy3 += 10;
          var cx3 = bx + bpad;
          b.head.forEach(function (h0, k) { txt(h0, cx3, yy3 + 11, font(11, 600), alpha(BI, 0.6), 'left'); cx3 += cw[k] + 12; });
          yy3 += 18;
          cx3 = bx + bpad;
          vl.forEach(function (ls, k) {
            ls.forEach(function (l, j) { txt(l, cx3, yy3 + 14 + j * 20, font(13.5, 700), E(b.row[k]) ? alpha(BI, 0.5) : BI, 'left'); });
            cx3 += cw[k] + 12;
          });
          yy3 += nl * 20;
          if (b.status) {
            if (draw) { ctx.save(); ctx.fillStyle = '#5be37a'; ctx.beginPath(); ctx.arc(bx + bpad + 4, yy3 + 13, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
            txt(b.status, bx + bpad + 14, yy3 + 17, font(12, 700), alpha(BI, 0.85), 'left');
          }
          y += bH + 14; h = 0; break;
        }
        case 'stops': {
          if (b.label) { label(b.label, X, y); y += 20; }
          var lx = X + 10, tx = X + 30, tw2 = W - 30 - (b.padRight || 0), pts = [], ys = y;
          b.items.forEach(function (it) {
            var big = it.kind !== 'via';
            var nf = big ? font(16, 800, F.title) : font(14, 600);
            ctx.font = nf;
            var nls = wrapText(ctx, T(it.name), tw2 - (it.tag ? 54 : 0));
            ctx.font = font(12, 400);
            var sls = T(it.sub) ? wrapText(ctx, T(it.sub), tw2) : [];
            var lh0 = big ? 22 : 19;
            pts.push({ it: it, y: ys, big: big, nls: nls, sls: sls, lh: lh0, nf: nf });
            ys += nls.length * lh0 + sls.length * 17 + (big ? 16 : 12);
          });
          if (draw && pts.length > 1) {
            ctx.save(); ctx.strokeStyle = P.accent; ctx.lineWidth = 4; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(lx, pts[0].y + 10); ctx.lineTo(lx, pts[pts.length - 1].y + 10); ctx.stroke(); ctx.restore();
          }
          pts.forEach(function (p0) {
            if (draw) {
              ctx.save();
              ctx.beginPath(); ctx.arc(lx, p0.y + 10, p0.big ? 8 : 5, 0, Math.PI * 2);
              ctx.fillStyle = p0.it.kind === 'end' ? P.accent : P.paper; ctx.fill();
              ctx.lineWidth = 3; ctx.strokeStyle = P.accent; ctx.stroke();
              if (p0.it.kind === 'end') { ctx.beginPath(); ctx.arc(lx, p0.y + 10, 3, 0, Math.PI * 2); ctx.fillStyle = P.paper; ctx.fill(); }
              ctx.restore();
            }
            var yy4 = p0.y;
            p0.nls.forEach(function (l, j) { txt(l, tx, yy4 + 15 + j * p0.lh, p0.nf, E(p0.it.name) ? P.soft : P.ink, 'left'); });
            if (p0.it.tag && draw) {
              ctx.font = p0.nf; var nw = ctx.measureText(p0.nls[0] || '').width;
              ctx.font = font(10.5, 800); var tgw = ctx.measureText(p0.it.tag).width + 12;
              ctx.save(); ctx.fillStyle = P.accent; rrect(ctx, tx + nw + 8, yy4 + 2, tgw, 18, 9); ctx.fill(); ctx.restore();
              txt(p0.it.tag, tx + nw + 8 + tgw / 2, yy4 + 15, font(10.5, 800), P.paper, 'center');
            }
            yy4 += p0.nls.length * p0.lh;
            p0.sls.forEach(function (l, j) { txt(l, tx, yy4 + 13 + j * 17, font(12, 400), P.soft, 'left'); });
          });
          y = ys + 6; h = 0; break;
        }
        case 'slots': {
          var ns = b.items.length, gs = 8, sw = (W - gs * (ns - 1)) / ns, y0s = y, mh = 0;
          b.items.forEach(function (it, k) {
            var x = X + k * (sw + gs);
            y = y0s + 10;
            txt(it.label, x + sw / 2, y + 12, font(12.5, 800), P.ink, 'center'); y += 18;
            if (draw) drawIcon(ctx, it.kind, x + sw / 2, y + 24, 48, P);
            y += 50;
            y += para(it.main, x + 6, sw - 12, 13, 600, F.body, 18, 'center');
            y += para(it.temp, x + 6, sw - 12, 17, 800, F.title, 22, 'center', E(it.temp) ? P.soft : P.accent);
            if (T(it.note)) y += 2 + para(it.note, x + 6, sw - 12, 11.5, 400, F.body, 16, 'center', P.soft);
            mh = Math.max(mh, y - y0s + 10);
          });
          y = y0s + mh + 14; h = 0; break;
        }
        case 'chips': {
          if (b.label) { label(b.label, X, y); y += 20; }
          ctx.font = font(12.5, 600);
          var cx = X, items = b.items.length ? b.items : ['기록 없음'];
          items.forEach(function (c2) {
            var tw = Math.min(ctx.measureText(c2).width, W - 24) + 22;
            if (cx + tw > X + W) { cx = X; y += 32; }
            if (draw) {
              ctx.save(); ctx.fillStyle = alpha(P.accent, 0.12); rrect(ctx, cx, y, tw, 26, 13); ctx.fill(); ctx.restore();
              ctx.save(); ctx.beginPath(); ctx.rect(cx, y, tw, 26); ctx.clip();
              txt(c2, cx + 11, y + 17.5, font(12.5, 600), b.items.length ? P.ink : P.soft, 'left'); ctx.restore();
            }
            cx += tw + 6;
          });
          y += 38; h = 0; break;
        }
        case 'lines': {
          if (b.label) { label(b.label, X, y); y += 18; }
          ctx.font = font(15, 400, F.title);
          var ls = wrapText(ctx, T(b.text), W);
          while (ls.length < (b.min || 4)) ls.push('');
          ls.forEach(function (l, k) {
            txt(l, X, y + 22, font(15, 400, F.title), E(b.text) ? P.soft : P.ink, 'left');
            hline(X, X + W, y + 30, 'solid', P.line);
            y += 32;
          });
          y += 10; h = 0; break;
        }
        case 'postage': {
          var y0p = y, sw2 = 76, sh2 = 90, sx = X + W - sw2;
          txt(b.kicker || 'POST CARD', X, y + 16, font(15, 800, F.mono), P.accent, 'left');
          if (draw) {
            ctx.save();
            // 우표
            ctx.fillStyle = alpha(P.accent, 0.16); ctx.fillRect(sx, y, sw2, sh2);
            ctx.setLineDash([3, 3]); ctx.strokeStyle = P.accent; ctx.lineWidth = 1.5; ctx.strokeRect(sx + 5, y + 5, sw2 - 10, sh2 - 10);
            ctx.setLineDash([]);
            ctx.restore();
          }
          var yy2 = y;
          y = y0p + 22;
          ctx.font = font(14, 800, F.title);
          var wl = wrapText(ctx, T(b.word), sw2 - 16).slice(0, 3);
          wl.forEach(function (l, k) { txt(l, sx + sw2 / 2, y0p + sh2 / 2 - (wl.length - 1) * 9 + 5 + k * 18, font(14, 800, F.title), E(b.word) ? P.soft : P.accent, 'center'); });
          if (draw) {
            // 소인
            var mx = sx - 22, my = y0p + 52, mr = 34;
            ctx.save(); ctx.globalAlpha = 0.75; ctx.strokeStyle = P.soft; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(mx, my, mr - 5, 0, Math.PI * 2); ctx.stroke();
            for (var wv = 0; wv < 3; wv++) {
              ctx.beginPath();
              for (var px = 0; px <= 70; px += 2) {
                var yv = my - 12 + wv * 12 + Math.sin(px / 7) * 3;
                if (px === 0) ctx.moveTo(mx - mr - 74 + px, yv); else ctx.lineTo(mx - mr - 74 + px, yv);
              }
              ctx.stroke();
            }
            ctx.font = font(10.5, 700, F.mono); ctx.fillStyle = P.soft; ctx.textAlign = 'center';
            var ml = wrapText(ctx, T(b.mark), mr * 1.5).slice(0, 3);
            ml.forEach(function (l, k) { ctx.fillText(l, mx, my + 4 - (ml.length - 1) * 6.5 + k * 13); });
            ctx.restore();
          }
          y = yy2 + sh2 + 16; h = 0; break;
        }
        case 'idrow': {
          var pw = 84, ph = 104, y0i = y, kx = X + pw + 14, kw = W - pw - 14;
          if (draw) {
            ctx.save(); ctx.strokeStyle = P.line; ctx.lineWidth = 1.2; ctx.strokeRect(X + 0.5, y + 0.5, pw, ph);
            ctx.fillStyle = alpha(P.accent, 0.06); ctx.fillRect(X + 1, y + 1, pw - 1, ph - 1); ctx.restore();
          }
          txt(b.photo || '', X + pw / 2, y + 58, font(30, 800, F.title), P.soft, 'center');
          txt('사진', X + pw / 2, y + ph - 10, font(10.5, 600), P.soft, 'center');
          b.rows.forEach(function (r) {
            var y0 = y;
            txt(r.k, kx, y + 18, font(11.5, 600), P.soft, 'left');
            y = y0 + 4;
            var hh = para(r.v, kx + 64, kw - 64, 14, 700, F.body, 19, 'left');
            y = y0 + Math.max(26, hh + 8);
            hline(kx, kx + kw, y, 'solid', P.line);
          });
          y = Math.max(y, y0i + ph) + 14; h = 0; break;
        }
        case 'alert': {
          var y0a = y;
          y += 10;
          txt(b.label, X + 14, y + 12, font(12.5, 800), P.accent, 'left'); y += 18;
          y += para(b.text, X + 14, W - 24, 14, 600, F.body, 20, 'left');
          y += 10;
          y += 12; h = 0; void y0a; break;
        }
        case 'rule': {
          var st = b.style || 'dash';
          if (st === 'perf') { hline(box.paperX + 14, box.paperX + box.paperW - 14, y + 12, 'dot', P.soft); marks.notches.push(y + 12); }
          else if (st === 'space') { /* 여백만 */ }
          else hline(X, X + W, y + 10, st, P.line);
          h = st === 'perf' ? 24 : st === 'space' ? 8 : 20; break;
        }
        case 'stamp': marks.stamps.push({ b: b, y: y }); h = 0; break;
        case 'barcode': {
          if (draw) {
            ctx.fillStyle = P.ink;
            var bx = X + W * 0.06, bw2 = W * 0.88 / 200;
            barList(b.seed).forEach(function (bb) { ctx.fillRect(bx + bb[0] * bw2, y + 4, bb[1] * bw2, 48); });
          }
          txt(codeDigits(b.seed), X + W / 2, y + 70, font(11.5, 600, F.mono), P.ink, 'center');
          h = 80; break;
        }
        case 'note': h = para(b.text, X, W, 11.5, 400, F.body, 16, 'center', P.soft) + 8; break;
        case 'space': h = b.h || 10; break;
      }
      y += h;
    });
    return y;
  }

  function drawStamp(ctx, s, box, P, F) {
    var b = s.b;
    var right = (b.side || 'right') === 'right';
    var shape = b.shape || 'circle';
    var size = shape === 'seal' ? 58 : 86;
    var cx = right ? box.x + box.w - size / 2 - 4 : box.x + size / 2 + 4;
    var cy = s.y + size / 2 + (b.dy ? b.dy : 6);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((shape === 'seal' ? -4 : -14) * Math.PI / 180);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = P.stamp; ctx.fillStyle = P.stamp;
    if (shape === 'circle') {
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, size / 2 - 6, 0, Math.PI * 2); ctx.stroke();
    } else if (shape === 'rect') {
      ctx.lineWidth = 3; rrect(ctx, -size / 2 - 10, -size / 3.2, size + 20, size / 1.6, 6); ctx.stroke();
      ctx.lineWidth = 1.2; rrect(ctx, -size / 2 - 5, -size / 3.2 + 5, size + 10, size / 1.6 - 10, 4); ctx.stroke();
    } else {
      ctx.lineWidth = 3; ctx.strokeRect(-size / 2, -size / 2, size, size);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (shape === 'seal') {
      ctx.font = '800 15px ' + F.title; ctx.fillText(b.top, 0, b.bottom ? -8 : 0);
      if (b.bottom) { ctx.font = '800 13px ' + F.title; ctx.fillText(b.bottom, 0, 12); }
    } else {
      ctx.font = '800 16px ' + F.body; ctx.fillText(b.top, 0, b.bottom ? -8 : 0);
      if (b.bottom) { ctx.font = '800 11.5px ' + F.body; ctx.fillText(b.bottom, 0, 11); }
    }
    ctx.restore();
  }

  function renderPng(site, blocks, P) {
    var F = site.fonts;
    var fr = site.frame || 'card';
    var W = (site.png && site.png.width) || 420;
    var M = 18, PW = W - M * 2;
    var spine = fr === 'jcard' ? 46 : 0;
    var padX = fr === 'form' ? 28 : 24;
    var padTop = blocks[0] && blocks[0].t === 'band' ? 0 : 28;
    var SCALE = 2;
    var box = { paperX: M, paperW: PW, paperY: M, x: M + spine + padX, w: PW - spine - padX * 2, y: M + padTop };

    var mctx = document.createElement('canvas').getContext('2d');
    var endY = layoutCanvas(mctx, blocks, box, false, P, F, { notches: [], stamps: [] });
    var H = Math.ceil(endY + 24 + M);

    // 종이 레이어
    var layer = document.createElement('canvas');
    layer.width = W * SCALE; layer.height = H * SCALE;
    var lc = layer.getContext('2d');
    lc.scale(SCALE, SCALE);
    var radius = { ticket: 16, card: 16, form: 3, postcard: 6, jcard: 8 }[fr] || 12;
    lc.save();
    rrect(lc, M, M, PW, H - M * 2, radius);
    lc.clip();
    if (P.stripes) {
      var sw = 12;
      for (var sx = -H; sx < W + H; sx += sw * 4) {
        [[P.stripes[0], 0], [P.paper, 1], [P.stripes[1], 2], [P.paper, 3]].forEach(function (c) {
          lc.fillStyle = c[0]; lc.beginPath();
          var o = sx + c[1] * sw;
          lc.moveTo(o, 0); lc.lineTo(o + sw, 0); lc.lineTo(o + sw + H, H); lc.lineTo(o + H, H); lc.closePath(); lc.fill();
        });
      }
      lc.fillStyle = P.paper; lc.fillRect(M + 9, M + 9, PW - 18, H - M * 2 - 18);
    } else {
      lc.fillStyle = P.paper; lc.fillRect(M, M, PW, H - M * 2);
    }
    if (fr === 'form') {
      lc.strokeStyle = P.ink; lc.lineWidth = 1.2; lc.strokeRect(M + 10, M + 10, PW - 20, H - M * 2 - 20);
      lc.lineWidth = 0.6; lc.strokeRect(M + 14, M + 14, PW - 28, H - M * 2 - 28);
    }
    if (spine) {
      lc.fillStyle = P.band || P.accent; lc.fillRect(M, M, spine, H - M * 2);
      lc.save();
      lc.translate(M + spine / 2, M + 24);
      lc.rotate(Math.PI / 2);
      lc.fillStyle = P.bandInk || '#fff';
      lc.font = '800 15px ' + F.title; lc.textAlign = 'left'; lc.textBaseline = 'middle';
      var st = T(site.spineText ? site.spineText() : '') || 'MIXTAPE';
      lc.fillText(st.length > 26 ? st.slice(0, 25) + '…' : st, 0, 0);
      lc.restore();
    }
    var marks = { notches: [], stamps: [] };
    layoutCanvas(lc, blocks, box, true, P, F, marks);
    marks.stamps.forEach(function (s) { drawStamp(lc, s, box, P, F); });
    lc.restore();
    // 티켓 절취선 양끝을 반원으로 따낸다
    lc.save();
    lc.globalCompositeOperation = 'destination-out';
    marks.notches.forEach(function (ny) {
      [M, M + PW].forEach(function (nx) { lc.beginPath(); lc.arc(nx, ny, 11, 0, Math.PI * 2); lc.fill(); });
    });
    lc.restore();

    // 바탕 + 그림자
    var c = document.createElement('canvas');
    c.width = W * SCALE; c.height = H * SCALE;
    var ctx = c.getContext('2d');
    var bg = (site.png && site.png.bg) || ['#f5ece4', '#efe2d6'];
    var g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1] || bg[0]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.shadowColor = 'rgba(30,15,10,.28)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
    return c;
  }

  /* =====================================================================
   * 6. 페이지
   * ===================================================================== */
  OOC.start = function (site) {
    var parse = makeParser(site);
    var STORE = site.id + ':v1';
    var ARCHIVE = site.id + ':archive:v1';
    var state = { reply: '', variant: site.variants[0].id, au: false, palette: Object.keys(site.palettes)[0] };
    var lastShown = null, currentId = null, platformDownloads = null;

    function variant() {
      for (var i = 0; i < site.variants.length; i++) if (site.variants[i].id === state.variant) return site.variants[i];
      return site.variants[0];
    }
    function template() { return site.ooc(variant(), state.au); }
    function retryText() {
      var t = template();
      var parts = t.split('\n\n');
      var format = parts.slice(1).join('\n\n');
      return '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 방금 답은 형식이 달라서 읽지 못했어. ' +
        '{{char}}의 말투와 설정은 유지하되, 지문이나 대사 없이 아래 라벨로 시작하는 줄만 써 줘. 형식 외의 말은 하지 마.\n\n' + format;
    }

    /* ----- 저장 ----- */
    function save() {
      try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 무시 */ }
    }
    function load() {
      try {
        var d = JSON.parse(localStorage.getItem(STORE) || 'null');
        if (!d || typeof d !== 'object') return;
        if (typeof d.reply === 'string') state.reply = d.reply;
        if (site.variants.some(function (v) { return v.id === d.variant; })) state.variant = d.variant;
        if (site.au) state.au = d.au === true;
        if (typeof d.palette === 'string' && site.palettes[d.palette]) state.palette = d.palette;
      } catch (e) { /* 무시 */ }
    }

    /* ----- 화면 만들기 ----- */
    var app = document.getElementById('app');
    var stage = el('section', 'stage');
    stage.setAttribute('aria-label', '결과 카드');
    var head = el('header', 'site-head');
    head.appendChild(el('p', 'site-kicker', site.kicker));
    head.appendChild(el('h1', 'site-title', site.name));
    head.appendChild(el('p', 'site-lead', site.lead));
    stage.appendChild(head);

    var holder = el('div', 'holder');
    var sheet = el('article', 'sheet f-' + (site.frame || 'card'));
    sheet.setAttribute('aria-live', 'polite');
    var spineEl = null;
    if (site.frame === 'jcard') { spineEl = el('div', 'spine'); spineEl.setAttribute('aria-hidden', 'true'); sheet.appendChild(spineEl); }
    var body = el('div', 'sheet-body');
    sheet.appendChild(body);
    var sampleMark = el('div', 'sample-mark', '견본');
    sampleMark.setAttribute('aria-hidden', 'true');
    sheet.appendChild(sampleMark);
    holder.appendChild(sheet);
    stage.appendChild(holder);

    var pals = el('div', 'pals');
    pals.setAttribute('role', 'radiogroup');
    pals.setAttribute('aria-label', '종이 색');
    var palBtns = Object.keys(site.palettes).map(function (k) {
      var p = site.palettes[k];
      var b = el('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.pal = k;
      var sw = el('i'); sw.style.background = p.paper; sw.style.borderColor = p.accent;
      b.appendChild(sw);
      b.appendChild(el('span', '', p.name));
      pals.appendChild(b);
      return b;
    });
    stage.appendChild(pals);

    var actions = el('div', 'row row-center actions');
    var pngBtn = el('button', 'btn btn-main', 'PNG로 저장'); pngBtn.type = 'button';
    var againBtn = el('button', 'btn btn-ghost', '새로 뽑기'); againBtn.type = 'button';
    actions.appendChild(pngBtn); actions.appendChild(againBtn);
    actions.hidden = true;
    stage.appendChild(actions);

    var panel = el('div', 'panel');
    // 카드 1: OOC
    var c1 = el('section', 'card');
    var h1 = el('h2'); h1.appendChild(el('span', 'num', '1')); h1.appendChild(document.createTextNode('OOC 복사해서 보내기'));
    c1.appendChild(h1);
    var varBtns = [];
    if (site.variants.length > 1) {
      var seg = el('div', 'seg c' + site.variants.length);
      seg.setAttribute('role', 'radiogroup');
      seg.setAttribute('aria-label', site.variantLabel || '종류');
      site.variants.forEach(function (v) {
        var b = el('button', '', v.label); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = v.id;
        seg.appendChild(b); varBtns.push(b);
      });
      c1.appendChild(seg);
    }
    var auBtn = null, auHint = null;
    if (site.au) {
      var auRow = el('div', 'au-row');
      auBtn = el('button', 'au-btn'); auBtn.type = 'button';
      auBtn.appendChild(el('span', 'au-dot')); auBtn.appendChild(el('span', '', 'AU'));
      auHint = el('p', 'au-hint');
      auRow.appendChild(auBtn); auRow.appendChild(auHint);
      c1.appendChild(auRow);
    }
    var oocPre = el('pre', 'ooc'); oocPre.tabIndex = 0;
    c1.appendChild(oocPre);
    var r1 = el('div', 'row');
    var copyBtn = el('button', 'btn btn-main', 'OOC 복사하기'); copyBtn.type = 'button';
    var count = el('span', 'count'); count.setAttribute('aria-live', 'polite');
    r1.appendChild(copyBtn); r1.appendChild(count);
    c1.appendChild(r1);
    c1.appendChild(el('p', 'hint', '{{char}}·{{user}}는 채팅 플랫폼이 캐릭터와 내 이름으로 바꿔 줘요.'));
    panel.appendChild(c1);

    // 카드 2: 붙여넣기
    var c2 = el('section', 'card');
    var h2 = el('h2'); h2.appendChild(el('span', 'num', '2')); h2.appendChild(document.createTextNode('캐릭터의 답 붙여넣기'));
    c2.appendChild(h2);
    var lab = el('label', 'sr-only', '캐릭터의 답'); lab.htmlFor = 'reply';
    var ta = el('textarea'); ta.id = 'reply'; ta.rows = 7;
    ta.placeholder = '캐릭터가 보낸 답을 통째로 붙여넣으세요. 지문(*행동*)이 섞여 있어도 괜찮아요.';
    c2.appendChild(lab); c2.appendChild(ta);
    var r2 = el('div', 'row');
    var printBtn = el('button', 'btn btn-main', site.printLabel || '결과 뽑기'); printBtn.type = 'button';
    var clearBtn = el('button', 'btn btn-ghost'); clearBtn.type = 'button';
    r2.appendChild(printBtn); r2.appendChild(clearBtn);
    c2.appendChild(r2);
    var notice = el('div', 'notice'); notice.hidden = true;
    var nTitle = el('p', 'notice-title'), nList = el('ul');
    var retryPre = el('pre', 'ooc ooc-small'); retryPre.tabIndex = 0;
    var retryBtn = el('button', 'btn btn-main', '다시 보낼 OOC 복사'); retryBtn.type = 'button';
    notice.appendChild(nTitle); notice.appendChild(nList); notice.appendChild(retryPre); notice.appendChild(retryBtn);
    c2.appendChild(notice);
    panel.appendChild(c2);

    // 카드 3: 보관함
    var c3 = el('section', 'card');
    var h3 = el('h2'); h3.appendChild(el('span', 'num', '3')); h3.appendChild(document.createTextNode('보관함'));
    var aCount = el('span', 'count'); h3.appendChild(aCount);
    c3.appendChild(h3);
    var aEmpty = el('p', 'hint', '뽑은 결과가 여기에 자동으로 모여요. 이 브라우저에만 저장돼요.');
    var aList = el('ul', 'archive-list');
    var aTools = el('div', 'row'); var aClear = el('button', 'btn btn-ghost'); aClear.type = 'button'; aTools.appendChild(aClear);
    c3.appendChild(aEmpty); c3.appendChild(aList); c3.appendChild(aTools);
    panel.appendChild(c3);
    panel.appendChild(el('footer', 'foot', '서버로 아무것도 보내지 않아요. 이 페이지는 브라우저 안에서만 동작합니다.'));

    app.appendChild(stage);
    app.appendChild(panel);

    // PNG 창 + 토스트
    var modal = el('div', 'modal'); modal.hidden = true;
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', '저장할 이미지');
    var mbox = el('div', 'modal-box');
    mbox.appendChild(el('p', 'modal-title', '저장할 이미지'));
    mbox.appendChild(el('p', 'modal-hint', '폰은 이미지를 길게 눌러 저장, PC는 아래 버튼이나 우클릭으로 저장하세요.'));
    var mimgWrap = el('div', 'modal-img'); var mimg = el('img'); mimg.alt = site.name + ' 결과 이미지'; mimgWrap.appendChild(mimg);
    mbox.appendChild(mimgWrap);
    var mrow = el('div', 'row');
    var mlink = el('a', 'btn btn-main btn-link', '파일로 받기'); mlink.href = '#';
    var mclose = el('button', 'btn btn-ghost', '닫기'); mclose.type = 'button';
    mrow.appendChild(mlink); mrow.appendChild(mclose); mbox.appendChild(mrow);
    modal.appendChild(mbox);
    document.body.appendChild(modal);
    var toastEl = el('div', 'toast'); toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);

    /* ----- 공통 동작 ----- */
    var toastTimer;
    function toast(msg) {
      toastEl.textContent = msg; toastEl.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1900);
    }
    function legacyCopy(text) {
      var t = el('textarea', 'sr-only'); t.value = text; t.setAttribute('readonly', '');
      document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(t); return ok;
    }
    function copy(text) {
      var p = (navigator.clipboard && window.isSecureContext)
        ? navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); })
        : Promise.resolve(legacyCopy(text));
      p.then(function (ok) { toast(ok ? '복사했어요. 채팅창에 붙여넣으세요' : '복사가 막혔어요. 글을 길게 눌러 직접 복사해 주세요'); });
    }
    function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    function wide() { return window.matchMedia && window.matchMedia('(min-width: 900px)').matches; }
    function twoTap(btn, label, armed, action) {
      var t = null;
      function reset() { clearTimeout(t); t = null; btn.textContent = label; btn.classList.remove('armed'); }
      btn.textContent = label;
      btn.addEventListener('click', function () {
        if (!t) { btn.textContent = armed; btn.classList.add('armed'); t = setTimeout(reset, 3000); return; }
        reset(); action();
      });
    }
    function radioKeys(btns, pick) {
      btns.forEach(function (b, i) {
        b.addEventListener('keydown', function (e) {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          var nx = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
          pick(nx); nx.focus();
        });
      });
    }

    function palette() { return site.palettes[state.palette]; }
    function applyPalette() {
      var p = palette();
      var map = { '--paper': p.paper, '--ink': p.ink, '--soft': p.soft, '--accent': p.accent, '--line': p.line, '--stamp': p.stamp, '--band': p.band || p.accent, '--band-ink': p.bandInk || '#fff', '--board': p.board || '#1c2230', '--board-ink': p.boardInk || '#ffc94a' };
      Object.keys(map).forEach(function (k) { sheet.style.setProperty(k, map[k]); });
      sheet.style.setProperty('--f-title', site.fonts.title);
      sheet.style.setProperty('--f-body', site.fonts.body);
      sheet.style.setProperty('--f-mono', site.fonts.mono);
      sheet.classList.toggle('stripes', !!p.stripes);
      if (p.stripes) { sheet.style.setProperty('--s1', p.stripes[0]); sheet.style.setProperty('--s2', p.stripes[1]); }
      palBtns.forEach(function (b) {
        var on = b.dataset.pal === state.palette;
        b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      });
      if (lastShown) show(lastShown, false); // 아이콘 색 다시 그리기
    }

    function renderOoc() {
      var t = template();
      oocPre.textContent = t;
      count.textContent = t.length + '자';
      retryPre.textContent = retryText();
      varBtns.forEach(function (b) {
        var on = b.dataset.v === state.variant;
        b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      });
      copyBtn.textContent = (site.variants.length > 1 ? variant().label + ' ' : '') + (state.au ? 'AU ' : '') + 'OOC 복사하기';
      if (auBtn) {
        auBtn.setAttribute('aria-pressed', state.au ? 'true' : 'false');
        auHint.textContent = state.au ? site.au.on(variant()) : site.au.off(variant());
      }
    }

    /* ----- 결과 그리기 ----- */
    function ctxFor(rec) {
      var vals = rec.values;
      var vById = null;
      site.variants.forEach(function (v) { if (v.id === rec.variant) vById = v; });
      return {
        variant: vById || site.variants[0],
        au: !!rec.au,
        seed: rec.seed,
        sample: !!rec.sample,
        V: function (k, fb) { var x = vals[k]; return x ? x : { text: fb || '기록 없음', empty: true }; },
        get: function (k) { return vals[k] || ''; },
        list: function (k) { return vals[k] || []; },
        row: function (k, n) { var r = vals[k]; return r || null; },
        cell: function (v, fb) { return v ? v : { text: fb || '—', empty: true }; }
      };
    }
    function show(rec, animate) {
      lastShown = rec;
      var c = ctxFor(rec);
      var blocks = site.blocks(c);
      renderDom(blocks, body, palette());
      if (spineEl) { spineEl.textContent = ''; spineEl.appendChild(el('span', '', T(site.spineFor ? site.spineFor(c) : ''))); }
      sheet.classList.toggle('is-sample', !!rec.sample);
      actions.hidden = !!rec.sample;
      if (animate && !reduced()) {
        sheet.classList.remove('printing'); void sheet.offsetWidth; sheet.classList.add('printing');
      }
    }
    function showSample() {
      var v = variant();
      var text = (site.sample && (site.sample[v.id] || site.sample.main)) || '';
      var r = parse(text, site.ooc(v, false), v.id);
      currentId = null;
      show({ values: r.values, variant: v.id, au: false, seed: hash(text), sample: true }, false);
    }

    /* ----- 보관함 ----- */
    function cleanValues(vals) {
      var out = {};
      site.fields.forEach(function (f) {
        var v = vals ? vals[f.key] : null;
        if (f.type === 'list') {
          out[f.key] = Array.isArray(v) ? v.slice(0, f.max || 12).map(function (r) {
            return Array.isArray(r) ? r.slice(0, f.cols || 1).map(function (x) { return typeof x === 'string' ? x.slice(0, 300) : ''; }) : [];
          }).filter(function (r) { return r.join('').trim(); }) : [];
        } else if (f.type === 'row') {
          out[f.key] = Array.isArray(v) ? v.slice(0, f.cols || 1).map(function (x) { return typeof x === 'string' ? x.slice(0, 300) : ''; }) : null;
        } else {
          out[f.key] = typeof v === 'string' ? v.slice(0, 1200) : '';
        }
      });
      return out;
    }
    function cleanRec(r) {
      if (!r || typeof r !== 'object') return null;
      return {
        id: typeof r.id === 'string' ? r.id.slice(0, 40) : String(Date.now()),
        at: typeof r.at === 'number' ? r.at : Date.now(),
        variant: site.variants.some(function (v) { return v.id === r.variant; }) ? r.variant : site.variants[0].id,
        au: r.au === true,
        seed: typeof r.seed === 'number' ? r.seed >>> 0 : 1,
        values: cleanValues(r.values)
      };
    }
    function loadArchive() {
      try { var l = JSON.parse(localStorage.getItem(ARCHIVE) || '[]'); return Array.isArray(l) ? l.map(cleanRec).filter(Boolean) : []; }
      catch (e) { return []; }
    }
    function saveArchive(list) {
      while (true) {
        try { localStorage.setItem(ARCHIVE, JSON.stringify(list)); return; }
        catch (e) { if (!list.length) return; list.pop(); }
      }
    }
    function addArchive(rec) {
      var r = cleanRec({ id: rec.seed.toString(36) + '-' + Date.now().toString(36), at: Date.now(), variant: rec.variant, au: rec.au, seed: rec.seed, values: rec.values });
      var list = loadArchive().filter(function (x) { return !(x.seed === r.seed && x.variant === r.variant && x.au === r.au); });
      list.unshift(r);
      if (list.length > 60) list.length = 60;
      saveArchive(list);
      return r;
    }
    function when(ms) {
      var t = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); };
      return t.getFullYear() + '.' + p(t.getMonth() + 1) + '.' + p(t.getDate()) + ' ' + p(t.getHours()) + ':' + p(t.getMinutes());
    }
    function renderArchive() {
      var list = loadArchive();
      while (aList.firstChild) aList.removeChild(aList.firstChild);
      list.forEach(function (r) {
        var li = el('li');
        var open = el('button', 'archive-open' + (r.id === currentId ? ' current' : '')); open.type = 'button';
        var c = ctxFor(r);
        var name = T(site.archiveTitle(c)) || '이름 없는 기록';
        open.appendChild(el('b', '', name));
        var meta = (site.variants.length > 1 ? c.variant.label + ' · ' : '') + (r.au ? 'AU · ' : '') + (T(site.archiveMeta ? site.archiveMeta(c) : '') ? T(site.archiveMeta(c)) + ' · ' : '') + when(r.at);
        open.appendChild(el('small', '', meta));
        open.setAttribute('aria-label', name + ', ' + meta + ' 보기');
        open.addEventListener('click', function () {
          currentId = r.id; notice.hidden = true;
          show(r, false); renderArchive();
          if (!wide()) holder.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
        });
        var del = el('button', 'archive-del'); del.type = 'button'; del.setAttribute('aria-label', '이 기록 삭제');
        twoTap(del, '삭제', '정말?', function () {
          saveArchive(loadArchive().filter(function (x) { return x.id !== r.id; }));
          if (r.id === currentId) { currentId = null; showSample(); }
          renderArchive(); toast('보관함에서 지웠어요');
        });
        li.appendChild(open); li.appendChild(del); aList.appendChild(li);
      });
      aCount.textContent = list.length ? list.length + '개' : '';
      aEmpty.hidden = list.length > 0;
      aTools.hidden = list.length === 0;
    }

    /* ----- 알림 ----- */
    var PROBLEMS = {
      'empty': ['붙여넣은 내용이 비어 있어요.', '캐릭터의 답을 길게 눌러 전체 복사한 뒤 붙여넣어 주세요.'],
      'pasted-ooc': ['OOC 문구를 그대로 붙여넣은 것 같아요.', '이 칸에는 OOC를 보낸 뒤 캐릭터가 보낸 답을 붙여넣어야 해요.'],
      'roleplay': ['캐릭터가 롤플레이로 답한 것 같아요.', '형식 줄(라벨: 내용)이 보이지 않아요. 아래 OOC를 다시 보내 보세요.'],
      'no-labels': ['형식 줄을 찾지 못했어요.', '"라벨: 내용" 모양의 줄이 있어야 읽을 수 있어요. 아래 OOC를 다시 보내 보세요.']
    };
    function showNotice(title, lines) {
      nTitle.textContent = title;
      while (nList.firstChild) nList.removeChild(nList.firstChild);
      lines.forEach(function (t) { nList.appendChild(el('li', '', t)); });
      notice.hidden = false;
    }

    function print() {
      state.reply = ta.value; save();
      notice.hidden = true;
      var r = parse(ta.value, template(), state.variant);
      if (!r.found) {
        var p = PROBLEMS[r.problems[0]] || PROBLEMS['no-labels'];
        showNotice(p[0], [p[1], '다시 보내기 전, 캐릭터의 이전 답을 지우거나 재생성해도 좋아요.']);
        if (!wide()) notice.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      if (r.missing.length) {
        showNotice('일부만 읽었어요.', [r.missing.join(', ') + ' 항목을 찾지 못해 "기록 없음"으로 표시했어요.', '더 채우고 싶다면 아래 OOC를 다시 보내 보세요.']);
      }
      var rec = { values: r.values, variant: state.variant, au: state.au, seed: hash(ta.value) };
      var saved = addArchive(rec);
      currentId = saved.id;
      renderArchive();
      show(saved, true);
      if (!wide()) holder.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    }

    /* ----- PNG ----- */
    var pngBlob = null, pngUrl = null, pngName = '';
    function fileName() {
      var t = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
      return site.fileBase + '-' + t.getFullYear() + p(t.getMonth() + 1) + p(t.getDate()) + '-' + p(t.getHours()) + p(t.getMinutes()) + '.png';
    }
    function openPng() {
      if (!lastShown || lastShown.sample) return;
      var canvas;
      try {
        if (site.frame === 'jcard') { var c0 = ctxFor(lastShown); site.spineText = function () { return site.spineFor(c0); }; }
        canvas = renderPng(site, site.blocks(ctxFor(lastShown)), palette());
      } catch (e) { toast('이미지를 만들지 못했어요'); return; }
      var url = canvas.toDataURL('image/png');
      mimg.src = url; mlink.href = url; pngName = fileName(); pngBlob = null;
      mlink.setAttribute('download', pngName);
      if (canvas.toBlob && window.URL && URL.createObjectURL) {
        canvas.toBlob(function (blob) {
          if (!blob) return;
          if (pngUrl) URL.revokeObjectURL(pngUrl);
          pngBlob = blob; pngUrl = URL.createObjectURL(blob); mlink.href = pngUrl;
        }, 'image/png');
      }
      modal.hidden = false; mclose.focus();
    }
    function closePng() { modal.hidden = true; mimg.removeAttribute('src'); pngBtn.focus(); }
    function toBytes(url) {
      var bin = atob(url.split(',')[1]), a = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      return a;
    }
    mlink.addEventListener('click', function (e) {
      if (!platformDownloads) return; // 일반 웹: <a download>
      e.preventDefault();
      platformDownloads.save({ filename: pngName, data: pngBlob || toBytes(mimg.src) }).then(function () { toast('저장했어요'); }, function (err) {
        var code = err && err.code;
        if (code === 'declined') return;
        if (code === 'rate_limited') { toast('잠시 뒤 다시 눌러 주세요'); return; }
        toast('여기서는 파일 저장이 안 돼요. 이미지를 길게 눌러 저장해 주세요');
      });
    });
    if (window.claude && typeof window.claude.use === 'function') {
      try { window.claude.use('downloads').then(function (ns) { platformDownloads = ns || null; }, function () {}); } catch (e) { /* 일반 웹 */ }
    }

    /* ----- 연결 ----- */
    load();
    ta.value = state.reply;
    applyPalette();
    renderOoc();
    renderArchive();
    showSample();

    copyBtn.addEventListener('click', function () { copy(oocPre.textContent); });
    retryBtn.addEventListener('click', function () { copy(retryPre.textContent); });
    printBtn.addEventListener('click', print);
    ta.addEventListener('input', function () { state.reply = ta.value; save(); });
    twoTap(clearBtn, '붙여넣은 답 지우기', '한 번 더 누르면 지워요', function () {
      ta.value = ''; state.reply = ''; save(); notice.hidden = true; toast('지웠어요');
    });
    twoTap(aClear, '보관함 비우기', '한 번 더 누르면 모두 지워요', function () {
      saveArchive([]); currentId = null; showSample(); renderArchive(); toast('보관함을 비웠어요');
    });
    function pickVariant(b) { state.variant = b.dataset.v; save(); renderOoc(); if (!lastShown || lastShown.sample) showSample(); }
    varBtns.forEach(function (b) { b.addEventListener('click', function () { pickVariant(b); }); });
    radioKeys(varBtns, pickVariant);
    if (auBtn) auBtn.addEventListener('click', function () { state.au = !state.au; save(); renderOoc(); });
    function pickPal(b) { state.palette = b.dataset.pal; save(); applyPalette(); }
    palBtns.forEach(function (b) { b.addEventListener('click', function () { pickPal(b); }); });
    radioKeys(palBtns, pickPal);
    pngBtn.addEventListener('click', openPng);
    againBtn.addEventListener('click', function () {
      ta.value = ''; state.reply = ''; save(); notice.hidden = true; showSample(); renderArchive(); ta.focus();
    });
    mclose.addEventListener('click', closePng);
    modal.addEventListener('click', function (e) { if (e.target === modal) closePng(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closePng(); });

    // 테스트용 훅 (전역 노출은 파서만)
    OOC._parse = function (text) { return parse(text, template(), state.variant); };
  };
})();
