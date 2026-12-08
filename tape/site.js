(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, {{char}}의 시점에서 {{user}}에게 건넬 믹스테이프 한 개를 만들어 줘. ' +
    '곡은 실제 노래가 아니라 {{char}}의 마음을 담아 직접 지은 제목으로, A면 3곡과 B면 3곡. ' +
    '{{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지해 줘. 아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '테이프 제목: \n' +
    'A면: 곡 제목 | 한 줄 코멘트\n' +
    'A면: …\n' +
    'B면: 곡 제목 | 한 줄 코멘트\n' +
    'B면: …\n' +
    '녹음 날짜: \n' +
    '만든 사람의 말: ({{char}}의 말투로 한두 문장)\n\n' +
    '예시 한 줄 → A면: 네가 웃으면 박자가 틀려 | 이건 진짜 듣지 마)';

  function tracks(c, key, side) {
    var rows = c.list(key);
    return {
      t: 'tracks', side: 'SIDE ' + side, prefix: side,
      items: rows.length ? rows.map(function (r) { return [c.cell(r[0], '제목 없음'), r[1] || '']; }) : [[{ text: '기록 없음', empty: true }, '']]
    };
  }

  OOC.start({
    id: 'ooc-tape',
    name: '마음 믹스테이프',
    kicker: 'OOC → 카세트테이프 한 개',
    lead: '캐릭터가 지어 준 노래 제목으로 채운 테이프 속지를 받아 보세요.',
    printLabel: '테이프 녹음하기',
    fileBase: 'mixtape',
    frame: 'jcard',
    fonts: { title: F.sans, body: F.sans, mono: F.mono },
    png: { width: 500, bg: ['#3a2d4a', '#1f1828'] },
    palettes: {
      cream: { name: '크림', paper: '#fbf3e4', ink: '#2d2a32', soft: 'rgba(45,42,50,.55)', accent: '#e2574c', line: 'rgba(45,42,50,.25)', stamp: '#e2574c', band: '#2d2a32', bandInk: '#fbf3e4' },
      orange: { name: '레트로', paper: '#f6e3c6', ink: '#3a2a1a', soft: 'rgba(58,42,26,.55)', accent: '#d9822b', line: 'rgba(58,42,26,.25)', stamp: '#d9822b', band: '#d9822b', bandInk: '#fff8ec' },
      blue: { name: '블루', paper: '#e7eef8', ink: '#1e2b44', soft: 'rgba(30,43,68,.55)', accent: '#3a6fd8', line: 'rgba(30,43,68,.22)', stamp: '#3a6fd8', band: '#1e2b44', bandInk: '#e7eef8' }
    },
    variants: [{ id: 'main', label: '테이프' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'title', labels: ['테이프 제목', '테이프', '앨범 제목', '제목', 'title'], name: '테이프 제목', required: true },
      { key: 'a', labels: ['A면', 'A', 'side a', 'A side'], labelRe: /^(a면\d?|a\d{1,2}|sidea\d?|aside|에이면)$/, type: 'list', cols: 2, max: 6, name: 'A면', required: true },
      { key: 'b', labels: ['B면', 'B', 'side b', 'B side'], labelRe: /^(b면\d?|b\d{1,2}|sideb\d?|bside|비면)$/, type: 'list', cols: 2, max: 6, name: 'B면' },
      { key: 'date', labels: ['녹음 날짜', '녹음일', '날짜', 'date'], name: '녹음 날짜' },
      { key: 'note', labels: ['만든 사람의 말', '만든 사람', '한마디', '라이너 노트', '메모'], type: 'long', name: '만든 사람의 말', required: true }
    ],
    spineFor: function (c) { return c.get('title') || 'MIXTAPE'; },
    archiveTitle: function (c) { return c.get('title'); },
    archiveMeta: function (c) { return (c.list('a').length + c.list('b').length) + '곡'; },
    blocks: function (c) {
      return [
        { t: 'kicker', text: 'C-60 · MIXTAPE' },
        { t: 'title', text: c.V('title'), size: 23 },
        { t: 'sub', text: c.get('date') ? '녹음 ' + c.get('date') : { text: '녹음 날짜 기록 없음', empty: true } },
        { t: 'space' },
        tracks(c, 'a', 'A'),
        tracks(c, 'b', 'B'),
        { t: 'text', label: '만든 사람의 말', text: c.V('note'), box: true },
        { t: 'note', text: '되감기 금지 · 처음부터 끝까지 한 번에 들을 것' }
      ];
    },
    sample: {
      main: '테이프 제목: 너한테만 들리는 주파수\nA면: 등굣길 3분 47초 | 네 이어폰 한쪽 빌린 그 길이\nA면: 쉬는 시간의 박자 | 자꾸 네 쪽으로 고개가 돌아감\nA면: 매점 앞에서 | 딸기우유 두 개 산 거 비밀\nB면: 비 오는 날 우산 B컷 | 일부러 천천히 걸었어\nB면: 답장 대기 중 | 1은 사라졌는데\nB면: 내일도 같은 정류장 | 마지막 곡은 아껴 둘게\n녹음 날짜: 장마 시작한 날\n만든 사람의 말: 듣다가 웃기면 그냥 웃어. 근데 끝까지는 들어.'
    }
  });
})();
