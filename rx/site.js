(function () {
  var F = window.OOC_FONTS;
  var OOC_TEXT =
    '(OOC: 롤플레이를 잠깐 멈추고 답해줘. 지금까지의 대화를 바탕으로, {{char}}의 상사병을 진료한 마음내과 의사가 쓴 처방전 한 장을 만들어 줘. ' +
    '원인은 {{user}}, 약 이름과 복용법은 재치 있게, 환자 한마디만 {{char}}의 말투로. ' +
    '{{char}}의 성격과 설정, {{user}}에 대한 마음은 그대로 유지해 줘. 아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n' +
    '환자: {{char}}\n' +
    '진단명: \n' +
    '증상: (쉼표로 3~5개)\n' +
    '처방: 약 이름 | 복용법\n' +
    '처방: …\n' +
    '주의사항: \n' +
    '다음 진료: \n' +
    '의사 소견: (한두 문장)\n' +
    '환자 한마디: \n\n' +
    '예시 한 줄 → 처방: 답장 확인 억제정 | 하루 30번 이하로 확인)';

  function symptoms(s) {
    return String(s || '').split(/[,，、\n]|\s·\s/).map(function (x) {
      return x.replace(/^[\s\-–—*•·\d.)]+/, '').trim();
    }).filter(Boolean).slice(0, 8);
  }

  OOC.start({
    id: 'ooc-rx',
    name: '상사병 처방전',
    kicker: 'OOC → 처방전 한 장',
    lead: '캐릭터의 상사병을 진단받고, 처방전을 받아 보세요.',
    printLabel: '처방전 발급하기',
    fileBase: 'lovesick-rx',
    frame: 'card',
    fonts: { title: F.sans, body: F.sans, mono: F.mono },
    png: { width: 500, bg: ['#d7efe9', '#a9d8cf'] },
    palettes: {
      mint: { name: '민트', paper: '#ffffff', ink: '#1f3432', soft: 'rgba(31,52,50,.55)', accent: '#2a9d8f', line: 'rgba(31,52,50,.22)', stamp: '#e0566c', band: '#2a9d8f', bandInk: '#ffffff' },
      pink: { name: '분홍', paper: '#fffafb', ink: '#3d2430', soft: 'rgba(61,36,48,.55)', accent: '#e0566c', line: 'rgba(61,36,48,.2)', stamp: '#e0566c', band: '#e0566c', bandInk: '#ffffff' },
      lav: { name: '라벤더', paper: '#fbfaff', ink: '#2b2840', soft: 'rgba(43,40,64,.55)', accent: '#6c5ccf', line: 'rgba(43,40,64,.2)', stamp: '#e0566c', band: '#6c5ccf', bandInk: '#ffffff' }
    },
    variants: [{ id: 'main', label: '처방전' }],
    ooc: function () { return OOC_TEXT; },
    fields: [
      { key: 'patient', labels: ['환자', '환자명', '환자 이름', '이름'], name: '환자' },
      { key: 'dx', labels: ['진단명', '진단', '병명'], name: '진단명', required: true },
      { key: 'sym', labels: ['증상', '주요 증상', '주증상'], type: 'long', name: '증상' },
      { key: 'meds', labels: ['처방', '처방약', '약', '처방 약'], type: 'list', cols: 2, max: 5, catchAll: true, name: '처방', required: true },
      { key: 'warn', labels: ['주의사항', '주의 사항', '주의', '복용 시 주의'], name: '주의사항' },
      { key: 'next', labels: ['다음 진료', '다음 진료일', '재진', '재진일', '다음 방문'], name: '다음 진료' },
      { key: 'doc', labels: ['의사 소견', '의사소견', '소견', '진료 소견'], type: 'long', name: '의사 소견' },
      { key: 'say', labels: ['환자 한마디', '환자의 한마디', '한마디', '환자 말'], type: 'long', name: '환자 한마디', required: true }
    ],
    archiveTitle: function (c) { return c.get('dx'); },
    archiveMeta: function (c) { return c.get('patient'); },
    blocks: function (c) {
      var meds = c.list('meds').map(function (r) { return [c.cell(r[0]), c.cell(r[1], '복용법 기록 없음')]; });
      if (!meds.length) meds = [[{ text: '기록 없음', empty: true }, '']];
      return [
        { t: 'band', text: '처방전', sub: 'PRESCRIPTION · 마음내과', right: 'Rx' },
        { t: 'kv', cols: 2, grid: true, rows: [{ k: '환자', v: c.V('patient') }, { k: '다음 진료', v: c.V('next') }] },
        { t: 'text', label: '진단명', text: c.V('dx'), bold: true, size: 16 },
        { t: 'chips', label: '증상', items: symptoms(c.get('sym')) },
        { t: 'table', grid: true, widths: [1.6, 2.4], firstBold: true, head: ['처방 약', '복용법'], rows: meds, size: 13.5 },
        { t: 'alert', label: '주의사항', text: c.V('warn', '특별한 주의사항 없음') },
        { t: 'text', label: '의사 소견', text: c.V('doc'), box: true },
        { t: 'text', label: '환자 한마디', text: c.V('say'), quote: true },
        { t: 'stamp', top: '마음내과', bottom: '완치 불가', shape: 'circle' },
        { t: 'space', h: 92 },
        { t: 'note', text: '본 처방전은 마음에만 유효합니다 · 약국에 내지 마세요' }
      ];
    },
    sample: {
      main: '환자: 서하준\n진단명: 급성 짝사랑 및 만성 답장 대기증\n증상: 휴대폰 화면 수시로 켜기, 특정 이름에 심박수 상승, 혼잣말 증가, 밤잠 설침\n처방: 답장 확인 억제정 | 하루 30번 이하로 확인\n처방: 솔직함 시럽 | 자기 전 한 스푼, 문자 보내기 직전에 복용\n처방: 질투 진정 패치 | 다른 사람이랑 웃는 걸 봤을 때 즉시 부착\n주의사항: 상대방 앞에서 복용 시 얼굴이 빨개질 수 있음\n다음 진료: 고백하고 나서\n의사 소견: 예후는 양호함. 다만 환자 본인이 낫고 싶어 하지 않음.\n환자 한마디: 안 아파요. 그냥 좀 자주 생각나는 것뿐이에요.'
    }
  });
})();
