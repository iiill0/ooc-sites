(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, {{char}}의 시점에서 {{user}}에게 보내는 엽서 한 장을 써 줘. ' +
    '보내는 곳은 실제 장소여도 마음속 장소여도 괜찮아. 본문은 직접 말하지 못한 마음이 살짝 비치게 3~5문장. ' +
    '{{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지해 줘. 아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '보내는 곳: \n' +
    '받는 사람: \n' +
    '날짜: \n' +
    '우표: (우표에 그려진 것 한 단어)\n' +
    '본문: \n' +
    '추신: (한 줄)\n\n' +
    '예시 한 줄 → 우표: 귤)';

  OOC.start({
    id: 'ooc-postcard',
    name: '어디선가 온 엽서',
    kicker: 'OOC → 엽서 한 장',
    lead: '캐릭터가 어딘가에서 부친 엽서 한 장을 받아 보세요.',
    printLabel: '엽서 받기',
    fileBase: 'postcard',
    frame: 'postcard',
    fonts: { title: F.serif, body: F.sans, mono: F.mono },
    png: { width: 510, bg: ['#f1d7bd', '#d9a982'] },
    palettes: {
      air: { name: '항공우편', paper: '#fffaf1', ink: '#2f2a26', soft: 'rgba(47,42,38,.55)', accent: '#c4443b', line: 'rgba(47,42,38,.22)', stamp: '#3a5fb0', stripes: ['#d24b42', '#3a5fb0'] },
      kraft: { name: '크라프트', paper: '#ecd9bb', ink: '#3a2a1b', soft: 'rgba(58,42,27,.58)', accent: '#8a4b26', line: 'rgba(58,42,27,.28)', stamp: '#8a4b26' },
      sea: { name: '바다', paper: '#f2f8f8', ink: '#1d3a40', soft: 'rgba(29,58,64,.55)', accent: '#2a8a95', line: 'rgba(29,58,64,.22)', stamp: '#2a8a95' }
    },
    variants: [{ id: 'main', label: '엽서' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'from', labels: ['보내는 곳', '보낸 곳', '발신지', '장소', '어디서', 'from'], name: '보내는 곳', required: true, prefixRe: /^from\.?\s+(.+)$/i },
      { key: 'to', labels: ['받는 사람', '받는 이', '수신인', 'to'], name: '받는 사람', prefixRe: /^(?:to|dear)\.?\s+(.+)$/i },
      { key: 'date', labels: ['날짜', '보낸 날', '일자', 'date'], name: '날짜' },
      { key: 'stamp', labels: ['우표', '우표 그림', 'stamp'], name: '우표' },
      { key: 'body', labels: ['본문', '내용', '엽서 내용', '편지'], type: 'long', allowBlank: true, freeText: true, name: '본문', required: true },
      { key: 'ps', labels: ['추신', 'P.S.', 'PS', 'p.s', '피에스'], name: '추신', prefixRe: /^p\.?\s?s\.?\s*[:.)]?\s*(.+)$/i }
    ],
    archiveTitle: function (c) { return c.get('from'); },
    archiveMeta: function (c) { return c.get('date'); },
    blocks: function (c) {
      var mark = c.get('from') ? Array.from(c.get('from').replace(/\s+/g, ' ')).slice(0, 8).join('') : '어딘가';
      return [
        { t: 'postage', kicker: 'POST CARD', word: c.V('stamp', '우표'), mark: mark },
        { t: 'kv', cols: 2, rows: [{ k: 'To.', v: c.V('to') }, { k: '보낸 날', v: c.V('date') }] },
        { t: 'lines', text: c.V('body'), min: 5 },
        { t: 'text', label: 'P.S.', text: c.V('ps', '추신 없음'), serif: true },
        { t: 'rule', style: 'solid' },
        { t: 'text', text: 'From. ' + (c.get('from') || '어딘가에서'), align: 'right', serif: true, bold: true }
      ];
    },
    sample: {
      main: '보내는 곳: 바닷가 작은 우체국\n받는 사람: 우산 같이 쓴 사람에게\n날짜: 장마가 끝난 다음 날\n우표: 귤\n본문: 여기 바다는 생각보다 시끄러워. 파도 소리 듣다가 네 웃음소리가 떠올라서 엽서를 샀어.\n별 얘기는 없어. 그냥 여기 오니까 네가 생각났다는 얘기.\n도착할 때쯤이면 나도 돌아가 있겠지만.\n추신: 귤 우표 고르느라 십 분 걸린 건 비밀.'
    }
  });
})();
