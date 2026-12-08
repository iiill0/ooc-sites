(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, 오늘 {{char}}의 마음을 일기예보처럼 정리해 줘. ' +
    '날씨는 감정을, 기온은 마음의 온도를 뜻해. 시간대마다 무슨 일이 있었는지 한 줄씩 적고, {{char}}의 말투와 성격, 설정, 그리고 {{user}}에 대한 마음은 그대로 유지해 줘. ' +
    '아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '지역: {{char}}의 마음\n' +
    '날짜: \n' +
    '오전: 날씨 | 기온 | 한 줄\n' +
    '오후: 날씨 | 기온 | 한 줄\n' +
    '밤: 날씨 | 기온 | 한 줄\n' +
    '강수 확률: \n' +
    '바람: \n' +
    '특보: \n' +
    '캐스터 한마디: ({{char}}의 말투로)\n\n' +
    '예시 한 줄 → 오후: 소나기 | 31℃ | 다른 사람이랑 웃는 {{user}} 목격)';

  function temp(t) {
    t = String(t || '').trim();
    if (/^-?\d+(\.\d+)?$/.test(t)) return t + '℃';
    if (/^-?\d+(\.\d+)?\s*도$/.test(t)) return t.replace(/\s*도$/, '℃');
    return t;
  }
  function slot(c, key, label) {
    var r = c.row(key);
    if (!r) return { label: label, kind: 'partly', main: { text: '기록 없음', empty: true }, temp: { text: '—', empty: true }, note: '' };
    return { label: label, kind: OOC.weatherKind(r[0] + ' ' + (r[2] || '')), main: c.cell(r[0]), temp: c.cell(temp(r[1])), note: r[2] || '' };
  }

  OOC.start({
    id: 'ooc-weather',
    name: '마음 일기예보',
    kicker: 'OOC → 오늘의 마음 날씨',
    lead: '캐릭터의 하루 감정을 일기예보로 받아 보세요.',
    printLabel: '예보 받기',
    fileBase: 'mind-weather',
    frame: 'card',
    fonts: { title: F.sans, body: F.sans, mono: F.mono },
    png: { width: 500, bg: ['#8ec5ff', '#ffd9c2'] },
    palettes: {
      sky: { name: '하늘', paper: '#f6faff', ink: '#1e3354', soft: 'rgba(30,51,84,.55)', accent: '#3d7be0', line: 'rgba(30,51,84,.2)', stamp: '#3d7be0', band: '#3d7be0', bandInk: '#ffffff' },
      sunset: { name: '노을', paper: '#fff6f0', ink: '#4a2a2a', soft: 'rgba(74,42,42,.55)', accent: '#e8664a', line: 'rgba(74,42,42,.2)', stamp: '#e8664a', band: '#e8664a', bandInk: '#ffffff' },
      night: { name: '밤하늘', paper: '#1d2440', ink: '#eef2ff', soft: 'rgba(238,242,255,.6)', accent: '#9bb7ff', line: 'rgba(238,242,255,.22)', stamp: '#9bb7ff', band: '#2c3666', bandInk: '#eef2ff', iconCloud: '#3a4572' }
    },
    variants: [{ id: 'main', label: '예보' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'region', labels: ['지역', '예보 지역', '장소'], name: '지역', required: true },
      { key: 'date', labels: ['날짜', '일시', '예보일'], name: '날짜' },
      { key: 'am', labels: ['오전', '아침', '아침 시간'], type: 'row', cols: 3, name: '오전' },
      { key: 'pm', labels: ['오후', '낮', '점심'], type: 'row', cols: 3, name: '오후' },
      { key: 'night', labels: ['밤', '저녁', '새벽', '밤 시간'], type: 'row', cols: 3, name: '밤' },
      { key: 'rain', labels: ['강수 확률', '강수확률', '비 올 확률', '눈물 확률'], name: '강수 확률' },
      { key: 'wind', labels: ['바람', '풍속'], name: '바람' },
      { key: 'alert', labels: ['특보', '기상 특보', '주의보', '경보'], name: '특보' },
      { key: 'caster', labels: ['캐스터 한마디', '캐스터', '한마디', '기상 캐스터'], type: 'long', name: '캐스터 한마디', required: true }
    ],
    archiveTitle: function (c) { return c.get('region'); },
    archiveMeta: function (c) { var r = c.row('pm') || c.row('am') || c.row('night'); return r ? r[0] : ''; },
    blocks: function (c) {
      return [
        { t: 'band', text: c.V('region', '지역 기록 없음'), sub: c.get('date') ? c.get('date') + ' 예보' : '오늘의 예보' },
        { t: 'slots', items: [slot(c, 'am', '오전'), slot(c, 'pm', '오후'), slot(c, 'night', '밤')] },
        { t: 'kv', cols: 2, rows: [{ k: '강수 확률', v: c.V('rain') }, { k: '바람', v: c.V('wind') }] },
        { t: 'alert', label: '특보', text: c.V('alert', '발령된 특보 없음') },
        { t: 'text', label: '캐스터 한마디', text: c.V('caster'), quote: true },
        { t: 'note', text: '이 예보는 마음 기상청이 발표했어요 · 내일은 또 달라질 수 있어요' }
      ];
    },
    sample: {
      main: '지역: 서하준의 마음\n날짜: 장마 셋째 날\n오전: 맑음 | 21 | 등굣길에 먼저 인사받음\n오후: 소나기 | 31 | 다른 애랑 웃는 거 봄\n밤: 무지개 | 24 | 잘 자라는 문자 옴\n강수 확률: 40%, 거의 다 오후에 몰림\n바람: 마음이 그쪽으로 약하게 붐\n특보: 설렘 주의보 발령\n캐스터 한마디: 우산은 안 챙겨도 돼. 내가 씌워 줄 거니까.'
    }
  });
})();
