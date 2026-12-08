(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, 오늘 두 사람의 이야기를 {{char}}의 시점에서 영화 한 편으로 만들어 극장 티켓 한 장에 담아 줘. ' +
    '{{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지하고, 각 칸은 짧고 재치 있게 써 줘. ' +
    '아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '제목: (영화 제목)\n' +
    '장르: \n' +
    '상영관: \n' +
    '좌석: \n' +
    '상영 시간: \n' +
    '관람 등급: \n' +
    '러닝타임: \n' +
    '줄거리: (한두 문장)\n' +
    '한줄평: ({{char}}의 말투로)\n\n' +
    '예시 한 줄 → 좌석: {{user}} 옆자리, 팔걸이 양보함)';

  OOC.start({
    id: 'ooc-ticket',
    name: '오늘의 상영관',
    kicker: 'OOC → 극장 티켓 한 장',
    lead: '두 사람의 하루를 영화 한 편으로 받아 보세요.',
    printLabel: '티켓 발권하기',
    fileBase: 'movie-ticket',
    frame: 'ticket',
    fonts: { title: F.sans, body: F.sans, mono: F.mono },
    png: { width: 500, bg: ['#5a1823', '#2a0a10'] },
    palettes: {
      wine: { name: '버건디', paper: '#fff7ee', ink: '#3a1f24', soft: 'rgba(58,31,36,.55)', accent: '#a8323e', line: 'rgba(58,31,36,.3)', stamp: '#a8323e' },
      night: { name: '심야', paper: '#20253f', ink: '#f3e9d7', soft: 'rgba(243,233,215,.6)', accent: '#f2b84b', line: 'rgba(243,233,215,.3)', stamp: '#f2b84b', iconCloud: '#2d3352' },
      mint: { name: '민트', paper: '#eefaf5', ink: '#1f3a33', soft: 'rgba(31,58,51,.55)', accent: '#2f9e7a', line: 'rgba(31,58,51,.28)', stamp: '#2f9e7a' }
    },
    variants: [{ id: 'main', label: '티켓' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'title', labels: ['제목', '영화 제목', '영화', 'title'], name: '제목', required: true },
      { key: 'genre', labels: ['장르', 'genre'], name: '장르' },
      { key: 'hall', labels: ['상영관', '관', 'screen'], name: '상영관' },
      { key: 'seat', labels: ['좌석', '자리', 'seat'], name: '좌석', required: true },
      { key: 'time', labels: ['상영 시간', '상영시간', '시간', '시작 시간'], name: '상영 시간' },
      { key: 'rating', labels: ['관람 등급', '관람등급', '등급', 'rating'], name: '관람 등급' },
      { key: 'runtime', labels: ['러닝타임', '러닝 타임', '상영 길이'], name: '러닝타임' },
      { key: 'plot', labels: ['줄거리', '시놉시스', 'plot'], type: 'long', name: '줄거리' },
      { key: 'review', labels: ['한줄평', '한 줄 평', '한줄 평', '평', 'review'], name: '한줄평', required: true }
    ],
    archiveTitle: function (c) { return c.get('title'); },
    archiveMeta: function (c) { return c.get('seat'); },
    blocks: function (c) {
      return [
        { t: 'kicker', text: 'ADMIT ONE · 입장권' },
        { t: 'title', text: c.V('title'), size: 26 },
        { t: 'sub', text: c.V('genre', '장르 미정') },
        { t: 'space' },
        { t: 'big', items: [{ k: '상영관', v: c.V('hall', '—') }, { k: '좌석', v: c.V('seat', '—') }, { k: '시간', v: c.V('time', '—') }] },
        { t: 'kv', cols: 2, rows: [{ k: '관람 등급', v: c.V('rating') }, { k: '러닝타임', v: c.V('runtime') }] },
        { t: 'text', label: '줄거리', text: c.V('plot') },
        { t: 'rule', style: 'perf' },
        { t: 'kicker', text: '한줄평' },
        { t: 'text', text: c.V('review'), quote: true, align: 'center', size: 15, bold: true },
        { t: 'barcode', seed: c.seed },
        { t: 'note', text: 'No.' + String(c.seed % 100000).padStart(5, '0') + ' · 이 티켓은 몇 번이고 재입장할 수 있어요' }
      ];
    },
    sample: {
      main: '제목: 우산은 하나면 충분해\n장르: 로맨틱 코미디, 약간의 장마\n상영관: 7관 (비 오는 버스 정류장)\n좌석: F12, 옆자리 고정\n상영 시간: 오후 6시 30분\n관람 등급: 심장 약한 분 관람 주의\n러닝타임: 버스 세 대 놓칠 만큼\n줄거리: 우산을 놓고 온 두 사람이 한 우산 아래서 집까지 걷는다. 왜 하필 가장 먼 길로.\n한줄평: 재관람 의사 있음. 다음엔 우산 일부러 두고 온다.'
    }
  });
})();
