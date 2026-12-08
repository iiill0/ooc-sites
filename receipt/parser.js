/* 오늘의 영수증 — 답장 파서
 * 캐릭터 채팅 AI의 답을 관대하게 읽어 영수증 데이터로 바꾼다.
 * DOM에 의존하지 않으며, 결과는 문자열 데이터일 뿐 HTML로 쓰이지 않는다.
 */
(function (root) {
  'use strict';

  var LABELS = [
    ['store', /^(가게\s*이름|가게명|가게|상호명?|상점|매장|store|shop)$/i],
    ['date', /^(날짜|일자|일시|date)$/i],
    ['item', /^(품목|항목|내역|item)\s*\d*$/i],
    ['total', /^(합계\s*금액|합계|총액|총합|총계|total)$/i],
    ['memo', /^(한\s*줄\s*메모|메모|비고|memo|note)$/i],
    ['coupon', /^(다음\s*방문\s*쿠폰|쿠폰|coupon)$/i]
  ];

  var OPEN = '\\[【［「『<〈《(（';
  var CLOSE = '\\]】］」』>〉》)）';
  var RE_COLON_LABEL = new RegExp('^[' + OPEN + ']?\\s*([^:=' + CLOSE + ']{1,12}?)\\s*[' + CLOSE + ']?\\s*[:=]\\s*(.*)$');
  var RE_BRACKET_LABEL = new RegExp('^[' + OPEN + ']\\s*([^' + CLOSE + ']{1,12}?)\\s*[' + CLOSE + ']\\s*(.*)$');
  var RE_PRICE_TAIL = /(₩\s*\d[\d,]*|\d[\d,]*\s*원|무료|공짜|0원)\s*$/;
  var RE_QTY = /(?:[x×X]\s*\d+\s*[가-힣]{0,2}|\d+\s*(?:개|회|번|잔|장|명|시간|분|초|컷|통|송이|걸음|그릇|권|곡|마디|줄|일|박|차례|숨|모금))/;

  // 전각 기호 → 반각, 장식용 따옴표 정리 (NFKC는 한글 자모를 바꿔 쓰지 않는다)
  function normalizeChars(s) {
    return s
      .replace(/　/g, ' ')
      .replace(/[：﹕꞉]/g, ':')
      .replace(/[｜¦│┃]/g, '|')
      .replace(/／/g, '/')
      .replace(/＝/g, '=')
      .replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xFEE0); })
      .replace(/，/g, ',')
      .replace(/￦/g, '₩')
      .replace(/[​-‍﻿]/g, '');
  }

  function stripDecor(line) {
    var prev;
    do {
      prev = line;
      line = line.replace(/^\s*(?:[>#*\-–—•·▶▷►◆◇■□★☆♡♥❤✦✧+=]+|\d{1,2}[.)])\s*/, '');
    } while (line !== prev);
    return line.replace(/\s+$/, '');
  }

  function labelKey(name) {
    var n = name.replace(/\s+/g, ' ').trim();
    for (var i = 0; i < LABELS.length; i++) {
      if (LABELS[i][1].test(n)) return LABELS[i][0];
    }
    return null;
  }

  function matchLabel(line) {
    var m = line.match(RE_COLON_LABEL);
    if (m) {
      var k = labelKey(m[1]);
      if (k) return { key: k, value: m[2].trim() };
    }
    m = line.match(RE_BRACKET_LABEL);
    if (m) {
      var k2 = labelKey(m[1]);
      if (k2) return { key: k2, value: m[2].replace(/^[:=\-–—]\s*/, '').trim() };
    }
    // "날짜 — 작년 봄부터" 처럼 콜론 대신 대시를 쓴 경우
    m = line.match(/^([가-힣A-Za-z ]{1,10}?)\s*[-–—~]+\s+(.+)$/);
    if (m) {
      var k3 = labelKey(m[1]);
      if (k3) return { key: k3, value: m[2].trim() };
    }
    // "품목 눈 마주침 | 2회 | 3,000원" 처럼 콜론이 빠진 경우
    m = line.match(/^(품목|항목|내역)\s+(.+\|.+)$/);
    if (m) return { key: 'item', value: m[2].trim() };
    return null;
  }

  function cleanValue(v) {
    v = v.trim();
    // 양끝 따옴표·괄호 장식 제거
    v = v.replace(/^["“”'‘’「『]+|["“”'‘’」』]+$/g, '').trim();
    // 형식 안내문을 그대로 베낀 경우
    if (/^\(?(작중 날짜|1년의 기간|가격의 합|.*말투로 한 줄|.*약속 한 줄|…|\.\.\.)\)?$/.test(v)) return '';
    return v;
  }

  function looksLikePrice(s) {
    return /^(₩\s*)?\d[\d,]*\s*원?$/.test(s.trim()) || /원\s*$/.test(s) || /^(무료|공짜|값을 매길 수 없음|측정 불가|priceless)$/i.test(s.trim());
  }

  function parseItem(raw) {
    var v = cleanValue(raw);
    if (!v) return null;
    var parts = (/\|/.test(v) ? v.split(/\s*\|\s*/) : v.split(/\s+\/\s+/)).filter(function (p) { return p.trim() !== ''; });
    var name = '', qty = '', price = '';
    if (parts.length >= 3) {
      name = parts[0]; qty = parts[1]; price = parts.slice(2).join(' ');
    } else if (parts.length === 2) {
      name = parts[0];
      if (looksLikePrice(parts[1])) price = parts[1]; else qty = parts[1];
      // "이름 x2 | 3,000원" 처럼 수량이 이름에 붙은 경우
      if (!qty) {
        var q0 = name.match(new RegExp('\\s*(' + RE_QTY.source + ')\\s*$'));
        if (q0) { qty = q0[1]; name = name.slice(0, q0.index); }
      }
    } else {
      var rest = v;
      var pm = rest.match(RE_PRICE_TAIL);
      if (pm) { price = pm[1]; rest = rest.slice(0, pm.index); }
      rest = rest.replace(/[\s.·…\-–—_]+$/, '');
      var qm = rest.match(new RegExp('\\s*(' + RE_QTY.source + ')\\s*$'));
      if (qm) { qty = qm[1]; rest = rest.slice(0, qm.index); }
      name = rest.replace(/[\s.·…\-–—_:]+$/, '');
    }
    name = name.trim(); qty = qty.trim(); price = price.trim();
    if (!name) return null;
    if (/^사건\s*또는\s*감정$/.test(name)) return null; // 형식 안내 줄을 베낀 경우
    return { name: name, qty: qty, price: price };
  }

  function priceToNumber(p) {
    if (!p) return null;
    var t = p.replace(/\s/g, '');
    if (/^(무료|공짜)$/.test(t)) return 0;
    var m = t.match(/^₩?(\d[\d,]*)원?$/);
    if (!m) return null;
    var n = parseInt(m[1].replace(/,/g, ''), 10);
    return isFinite(n) ? n : null;
  }

  function formatWon(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function formatPrice(p) {
    var n = priceToNumber(p);
    if (n === null) return p;
    return formatWon(n);
  }

  function isUnlabeledItem(line) {
    if (line.length > 80) return false;
    if (/^["“'‘]/.test(line)) return false; // 대사
    var parts = line.split(/\s*\|\s*/).filter(function (p) { return p.trim(); });
    if (parts.length >= 2) return true;
    return RE_PRICE_TAIL.test(line) && /[가-힣A-Za-z]/.test(line.replace(RE_PRICE_TAIL, '')) && !/[:]/.test(line);
  }

  function parse(text) {
    var result = {
      store: '', date: '', items: [], total: '', memo: '', coupon: '',
      computedTotal: null, found: 0, missing: [], problems: []
    };
    var src = normalizeChars(String(text || ''));
    if (!src.trim()) {
      result.problems.push('empty');
      return result;
    }

    var lines = src.replace(/\r\n?/g, '\n').split('\n');
    var pending = null;

    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].replace(/\*\*|__|~~|`/g, '');
      if (!raw.trim()) continue;
      if (/^\s*\(?\s*OOC\b/i.test(raw)) continue; // 되돌아온 OOC 문구

      var withoutActions = stripDecor(raw.replace(/\*[^*\n]*\*/g, ' ').replace(/\s{2,}/g, ' ').trim());
      var allStarsOff = stripDecor(raw.replace(/\*/g, '').trim());

      var lab = matchLabel(withoutActions) || matchLabel(allStarsOff);
      var line = withoutActions;

      if (lab) {
        pending = null;
        if (lab.key === 'item') {
          var it = parseItem(lab.value);
          if (it) result.items.push(it);
        } else {
          var val = cleanValue(lab.value);
          if (val) {
            if (!result[lab.key]) result[lab.key] = val;
          } else {
            pending = lab.key;
          }
        }
        continue;
      }

      if (!line) continue;

      if (pending) {
        // 라벨 다음 줄에 값이 온 경우
        var pv = cleanValue(line);
        if (pv && !result[pending]) result[pending] = pv;
        pending = null;
        continue;
      }

      if (isUnlabeledItem(line)) {
        var it2 = parseItem(line);
        if (it2) result.items.push(it2);
      }
    }

    if (result.items.length > 12) result.items = result.items.slice(0, 12);

    var sum = 0, counted = 0;
    result.items.forEach(function (it) {
      var n = priceToNumber(it.price);
      if (n !== null) { sum += n; counted++; }
    });
    if (counted) result.computedTotal = sum;

    ['store', 'date', 'total', 'memo'].forEach(function (k) {
      if (result[k]) result.found++; else result.missing.push(k);
    });
    if (result.items.length) result.found++; else result.missing.push('items');
    if (result.coupon) result.found++; // 쿠폰은 선택 항목: 없어도 "빠짐"으로 치지 않는다

    if (!result.found) {
      if (/형식 외의 말은 하지 마/.test(src)) result.problems.push('pasted-ooc');
      else if (/["“”]/.test(src) || /\*[^*]+\*/.test(src)) result.problems.push('roleplay');
      else result.problems.push('no-labels');
    }
    return result;
  }

  var api = { parse: parse, formatPrice: formatPrice, formatWon: formatWon, priceToNumber: priceToNumber };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ReceiptParser = api;
})(this);
