(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, {{char}}의 마음속 도서관에 꽂힌 책 한 권을 정해 그 책의 대출 카드를 써 줘. ' +
    '책은 {{user}}와 보낸 기억 하나를 담은 것으로, 제목은 {{char}}의 감성대로 짓고, 대출 기록은 {{char}}의 그 기억을 다시 꺼내 본 순간 3~5줄. ' +
    '{{char}}의 말투와 성격, 설정은 그대로 유지해 줘. 아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '도서명: \n' +
    '저자: \n' +
    '청구기호: \n' +
    '대출: 날짜 | 다시 펼친 이유 | 반납 예정\n' +
    '대출: …\n' +
    '연체료: \n' +
    '끼워 둔 쪽지: ({{char}}의 말투로 한두 문장)\n\n' +
    '예시 한 줄 → 대출: 비 오는 화요일 | 우산 같이 쓴 날이 생각나서 | 반납 안 함)';

  OOC.start({
    id: 'ooc-library',
    name: '마음 도서관',
    kicker: 'OOC → 대출 카드 한 장',
    lead: '캐릭터가 몇 번이고 다시 꺼내 본 기억을 도서관 대출 카드로 받아 보세요.',
    printLabel: '대출 카드 꺼내기',
    fileBase: 'library-card',
    frame: 'card',
    fonts: { title: F.serif, body: F.sans, mono: F.mono },
    png: { width: 500, bg: ['#7a4a33', '#4a2b1d'] },
    palettes: {
      cream: { name: '크림', paper: '#fbf4e2', ink: '#3b2a1e', soft: 'rgba(59,42,30,.55)', accent: '#7a3b2e', line: 'rgba(59,42,30,.32)', stamp: '#b5452f' },
      sky: { name: '연하늘', paper: '#eef5fb', ink: '#1f3040', soft: 'rgba(31,48,64,.55)', accent: '#3b6e96', line: 'rgba(31,48,64,.28)', stamp: '#c2453b' },
      leaf: { name: '연두', paper: '#f2f7e6', ink: '#2c3820', soft: 'rgba(44,56,32,.55)', accent: '#5b7f2a', line: 'rgba(44,56,32,.3)', stamp: '#b5452f' }
    },
    variants: [{ id: 'main', label: '대출 카드' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'title', labels: ['도서명', '책 제목', '제목', '서명', 'title'], name: '도서명', required: true },
      { key: 'author', labels: ['저자', '지은이', '작가', 'author'], name: '저자' },
      { key: 'call', labels: ['청구기호', '청구 기호', '분류 번호', '분류'], name: '청구기호' },
      { key: 'loans', labels: ['대출', '대출 기록', '대출기록', '기록'], type: 'list', cols: 3, max: 6, catchAll: true, name: '대출 기록', required: true },
      { key: 'fine', labels: ['연체료', '연체', '연체 요금'], name: '연체료' },
      { key: 'memo', labels: ['끼워 둔 쪽지', '끼워둔 쪽지', '쪽지', '사서 메모', '메모', '한마디'], type: 'long', name: '끼워 둔 쪽지', required: true }
    ],
    archiveTitle: function (c) { return c.get('title'); },
    archiveMeta: function (c) { return c.list('loans').length + '번 대출'; },
    blocks: function (c) {
      var rows = c.list('loans').map(function (r) { return [c.cell(r[0]), c.cell(r[1]), c.cell(r[2], '')]; });
      if (!rows.length) rows = [[{ text: '기록 없음', empty: true }, '', '']];
      return [
        { t: 'kicker', text: '마음 도서관 · BOOK CARD' },
        { t: 'title', text: c.V('title'), size: 24 },
        { t: 'sub', text: c.get('author') ? '지은이 ' + c.get('author') : { text: '저자 기록 없음', empty: true } },
        { t: 'space' },
        { t: 'kv', cols: 2, grid: true, rows: [{ k: '청구기호', v: c.V('call') }, { k: '연체료', v: c.V('fine') }] },
        { t: 'table', grid: true, widths: [1.5, 3.2, 1.4], align: ['l', 'l', 'c'], head: ['대출일', '다시 펼친 이유', '반납 예정'], rows: rows, size: 13 },
        { t: 'text', label: '책 사이에 끼워 둔 쪽지', text: c.V('memo'), box: true, serif: true, size: 15 },
        { t: 'stamp', top: '대출 중', bottom: '반납 미정', shape: 'rect' },
        { t: 'space', h: 100 },
        { t: 'note', text: '이 책은 기한 없이 몇 번이고 연장할 수 있어요' }
      ];
    },
    sample: {
      main: '도서명: 우산 하나의 거리\n저자: 서하준\n청구기호: 813.6 설렘 v.1\n대출: 6월 둘째 주 화요일 | 비 오는 소리가 나서 | 반납 안 함\n대출: 시험 끝난 날 밤 | 같이 먹은 떡볶이가 생각나서 | 내일\n대출: 아무 일 없던 일요일 | 그냥, 보고 싶어서 | 미정\n연체료: 이미 너무 많이 밀려서 계산 불가\n끼워 둔 쪽지: 여기까지 읽은 거 아니야. 이 페이지만 계속 다시 읽는 거야.'
    }
  });
})();
