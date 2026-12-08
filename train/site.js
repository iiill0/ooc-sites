(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, {{char}}의 시점에서 두 사람의 관계가 지나온 길을 기차 승차권 한 장으로 만들어 줘. ' +
    '출발역은 관계가 시작된 순간, 도착역은 지금이야. {{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지해 줘. ' +
    '아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '출발: 역 이름 | 그때의 날짜나 순간\n' +
    '도착: 역 이름 | 지금\n' +
    '경유: (지나온 역 1~3개, 쉼표로)\n' +
    '열차: (열차 이름)\n' +
    '좌석: (번호만, 예: 7A)\n' +
    '운임: \n' +
    '탑승객: \n' +
    '안내 방송: ({{char}}의 말투로 한두 문장)\n\n' +
    '예시 한 줄 → 출발: 비 오던 편의점 앞 | 첫 만남)';

  OOC.start({
    id: 'ooc-train',
    name: '마음 승차권',
    kicker: 'OOC → 마음 노선 승차권',
    lead: '처음 만난 날에서 지금까지, 두 사람이 지나온 길을 승차권으로 받아 보세요.',
    printLabel: '승차권 발매',
    fileBase: 'heart-train-ticket',
    frame: 'card',
    fonts: { title: F.sans, body: F.sans, mono: F.mono },
    png: { width: 500, bg: ['#2b3242', '#161a24'] },
    palettes: {
      amber: { name: '전광판', paper: '#f7f5ef', ink: '#22252e', soft: 'rgba(34,37,46,.55)', accent: '#e0533d', line: 'rgba(34,37,46,.2)', stamp: '#e0533d', board: '#1c2230', boardInk: '#ffc94a' },
      green: { name: '초록 노선', paper: '#f3f8f1', ink: '#24361f', soft: 'rgba(36,54,31,.55)', accent: '#3f8a5c', line: 'rgba(36,54,31,.2)', stamp: '#c2453d', board: '#1f2d24', boardInk: '#a6f0bb' },
      pink: { name: '벚꽃 노선', paper: '#fdf3f4', ink: '#4a2730', soft: 'rgba(74,39,48,.55)', accent: '#d0577a', line: 'rgba(74,39,48,.2)', stamp: '#6b4ab8', board: '#2a1d26', boardInk: '#ffb8cc' }
    },
    variants: [{ id: 'main', label: '승차권' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'from', labels: ['출발', '출발역', 'from'], type: 'row', cols: 2, name: '출발', required: true },
      { key: 'to', labels: ['도착', '도착역', 'to'], type: 'row', cols: 2, name: '도착', required: true },
      { key: 'via', labels: ['경유', '경유역', '정차역'], name: '경유' },
      { key: 'train', labels: ['열차', '열차 이름', '열차명', '호차'], name: '열차' },
      { key: 'seat', labels: ['좌석', '자리', '좌석 번호'], name: '좌석' },
      { key: 'fare', labels: ['운임', '요금', '가격', '운임 요금'], name: '운임' },
      { key: 'who', labels: ['탑승객', '승객', '승차인'], name: '탑승객' },
      { key: 'msg', labels: ['안내 방송', '안내방송', '방송', '안내'], type: 'long', name: '안내 방송', required: true }
    ],
    archiveTitle: function (c) { var f = c.row('from'), t = c.row('to'); return (f ? f[0] : '?') + ' → ' + (t ? t[0] : '?'); },
    archiveMeta: function (c) { return c.get('train'); },
    blocks: function (c) {
      var f = c.row('from') || [], t = c.row('to') || [];
      // 좌석은 번호만 전광판에, 덧붙인 말은 상태 줄로
      var seatRaw = c.get('seat'), seat = seatRaw, seatNote = '';
      var sm = seatRaw.match(/^\s*([^,，(（·]+?)\s*[,，(（·]\s*(.+?)[)）]?\s*$/);
      if (sm) { seat = sm[1]; seatNote = sm[2]; }
      var code = seat.match(/\d{1,2}\s*호차\s*\d{1,2}\s*[A-Za-z]|\d{1,2}\s*[A-Za-z]\b|[A-Za-z]\s*\d{1,2}\b/);
      if (code && code[0].length < seat.length) { seatNote = (seat.replace(code[0], '').trim() + (seatNote ? ', ' + seatNote : '')).replace(/^[,\s]+/, ''); seat = code[0]; }
      var via = c.get('via').split(/[,，、→>\n]|\s-\s/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5);
      var items = [{ name: c.cell(f[0], '출발역 기록 없음'), sub: f[1] || '', kind: 'start' }];
      if (via.length) via.forEach(function (v) { items.push({ name: v, kind: 'via' }); });
      else items.push({ name: { text: '직행 · 경유 없음', empty: true }, kind: 'via' });
      items.push({ name: c.cell(t[0], '도착역 기록 없음'), sub: t[1] || '', kind: 'end', tag: '현재' });
      return [
        { t: 'kicker', text: '마음선 · 승차 안내' },
        { t: 'board', title: 'DEPARTURES', sub: '출발 안내', head: ['열차', '행선지', '좌석'], widths: [1.2, 1.4, 1.2], row: [c.V('train', '—'), c.cell(t[0], '—'), c.cell(seat, '—')], status: '탑승 중 · ' + (seatNote || '종착역 미정') },
        { t: 'stamp', top: '승차', bottom: '확인', shape: 'circle', dy: 20 },
        { t: 'stops', label: '지나온 역', items: items, padRight: 92 },
        { t: 'kv', cols: 2, grid: true, rows: [{ k: '운임', v: c.V('fare') }, { k: '탑승객', v: c.V('who') }] },
        { t: 'text', label: '안내 방송', text: c.V('msg'), box: true, size: 15 },
        { t: 'note', text: '이 노선은 종착역 없이 계속 운행합니다' }
      ];
    },
    sample: {
      main: '출발: 비 오던 편의점 앞 | 3월의 첫 만남\n도착: 같은 우산 아래 | 지금\n경유: 매점 앞, 도서관 3층 창가, 졸업식 뒤 운동장\n열차: 느리게호 2호차\n좌석: 7A\n운임: 심장 박동 1,024회\n탑승객: 서하준 외 1명\n안내 방송: 이번 역은 지금입니다. 내리지 마세요, 아직 갈 데가 많아요.'
    }
  });
})();
