(function () {
  var F = window.OOC_FONTS;
  var HEAD = '(OOC: 롤플레이를 잠깐 멈추고 답해줘. ';
  var TAIL = ' 아래 형식 그대로만 답하고, 형식 외의 말은 하지 마.\n\n';
  var VARIANTS = [
    {
      id: 'life', label: '생활기록부', place: '학교',
      intro: '지금까지의 대화를 바탕으로, {{char}}의 학교생활기록부 한 장을 담임 선생님이 쓴 것처럼 정리해 줘.',
      body:
        '이름: {{char}}\n' +
        '학년/반: \n' +
        '출결: (결석·지각과 그 사유 한 줄)\n' +
        '동아리: \n' +
        '봉사활동: \n' +
        '수상: \n' +
        '진로 희망: \n' +
        '행동특성 및 종합의견: (선생님 말투로 2~3문장)\n' +
        '담임: (선생님 이름)\n\n' +
        '예시 한 줄 → 출결: 지각 3회, 사유는 {{user}} 기다리다가)'
    },
    {
      id: 'grades', label: '학생부', place: '학교',
      intro: '지금까지의 대화를 바탕으로, {{char}}의 학생부 성적표를 만들어 줘. 과목은 실제 교과 대신 {{char}}의 감정이나 행동으로 4~6개 정하고, 등급과 세부 특기사항을 붙여 줘.',
      body:
        '이름: {{char}}\n' +
        '학기: \n' +
        '과목: 과목명 | 등급 | 세부 특기사항\n' +
        '과목: …\n' +
        '석차: \n' +
        '총평: (선생님 말투로 한두 문장)\n\n' +
        '예시 한 줄 → 과목: {{user}} 챙기기 | A+ | 우산을 늘 두 개 챙김)'
    },
    {
      id: 'hr', label: '인사기록', place: '회사',
      intro: '지금까지의 대화를 바탕으로, {{char}}의 인사기록카드를 인사팀이 쓴 것처럼 정리해 줘. 평가 항목은 {{user}} 관련 일로 재치 있게 3~4줄.',
      body:
        '성명: {{char}}\n' +
        '소속: \n' +
        '직급: \n' +
        '입사일: \n' +
        '담당 업무: \n' +
        '근태: \n' +
        '평가: 항목 | 등급 | 비고\n' +
        '평가: …\n' +
        '상벌: \n' +
        '인사 담당자 의견: (한두 문장)\n\n' +
        '예시 한 줄 → 평가: {{user}} 야근 기다려 주기 | S | 자발적, 매일)'
    }
  ];
  function setting(v, au) {
    if (au) return ' {{char}}의 원래 설정이 ' + (v.place === '회사' ? '회사원' : '학생') + '이 아니어도, 성격과 {{user}}에 대한 마음은 그대로 둔 채 ' + v.place + ' AU로 바꿔서 작성해 줘.';
    return ' {{char}}의 말투와 성격, 설정은 그대로 유지하고, 설정에 없는 부분은 어울리게 상상해서 채워 줘.';
  }
  function first(s) { s = String(s || '').trim(); return s ? Array.from(s)[0] : ''; }
  function seal(name) { var n = Array.from(String(name || '').replace(/\s+/g, '')).slice(0, 3).join(''); return n || '확인'; }

  OOC.start({
    id: 'ooc-record',
    name: '청춘 기록부',
    kicker: 'OOC → 기록부 한 장',
    lead: '생활기록부, 학생부, 인사기록카드 중에 골라 캐릭터의 기록을 받아 보세요.',
    printLabel: '기록 발급하기',
    fileBase: 'youth-record',
    frame: 'form',
    variantLabel: '기록 종류',
    fonts: { title: F.serif, body: F.sans, mono: F.mono },
    png: { width: 510, bg: ['#e9edf4', '#d5dce8'] },
    palettes: {
      navy: { name: '기본', paper: '#fffefb', ink: '#23252b', soft: 'rgba(35,37,43,.55)', accent: '#2b4a8b', line: 'rgba(35,37,43,.35)', stamp: '#c8372d' },
      pencil: { name: '연필', paper: '#fbf8f1', ink: '#3b3a36', soft: 'rgba(59,58,54,.55)', accent: '#6b5b3e', line: 'rgba(59,58,54,.32)', stamp: '#b23a2e' },
      peach: { name: '복숭아', paper: '#fff6f3', ink: '#3f2a2a', soft: 'rgba(63,42,42,.55)', accent: '#d0607a', line: 'rgba(63,42,42,.28)', stamp: '#c8372d' }
    },
    variants: VARIANTS,
    au: {
      on: function (v) { return 'AU 켜짐: 원래 설정과 상관없이 ' + v.place + ' AU로 써 달라는 문장이 OOC에 들어가요.'; },
      off: function (v) { return 'AU 꺼짐: 캐릭터 원래 설정에 맞춰 써요. ' + (v.place === '회사' ? '회사원' : '학생') + '이 아니라면 켜 보세요.'; }
    },
    ooc: function (v, au) { return HEAD + v.intro + setting(v, au) + TAIL + v.body; },
    fields: [
      { key: 'name', labels: ['이름', '성명', '학생 이름'], name: '이름' },
      { key: 'cls', labels: ['학년/반', '학년 반', '학년반', '반', '학년'], name: '학년/반' },
      { key: 'attend', labels: ['출결', '출결 상황', '근태'], name: '출결', required: ['life'] },
      { key: 'club', labels: ['동아리', '동아리 활동', '창체'], name: '동아리' },
      { key: 'volunteer', labels: ['봉사활동', '봉사', '봉사 활동'], name: '봉사활동' },
      { key: 'award', labels: ['수상', '수상 경력', '수상경력'], name: '수상' },
      { key: 'career', labels: ['진로 희망', '진로희망', '장래 희망', '장래희망', '희망 진로'], name: '진로 희망' },
      { key: 'opinion', labels: ['행동특성 및 종합의견', '행동 특성 및 종합 의견', '종합의견', '종합 의견', '행동특성', '총평', '인사 담당자 의견', '담당자 의견', '인사팀 의견', '의견'], type: 'long', name: '의견', required: true },
      { key: 'teacher', labels: ['담임', '담임 선생님', '담임교사', '담임 교사'], name: '담임' },
      { key: 'term', labels: ['학기', '학년/학기', '학년 학기'], name: '학기' },
      { key: 'rows', labels: ['과목', '교과', '평가', '평가 항목'], type: 'list', cols: 3, max: 8, catchAll: true, name: '과목·평가', required: ['grades', 'hr'] },
      { key: 'rank', labels: ['석차', '등수', '석차 등급'], name: '석차' },
      { key: 'dept', labels: ['소속', '부서', '소속 부서'], name: '소속' },
      { key: 'pos', labels: ['직급', '직위', '직책'], name: '직급' },
      { key: 'joined', labels: ['입사일', '입사', '입사 일자'], name: '입사일' },
      { key: 'duty', labels: ['담당 업무', '담당업무', '업무'], name: '담당 업무' },
      { key: 'reward', labels: ['상벌', '포상', '징계', '상벌 사항'], name: '상벌' }
    ],
    archiveTitle: function (c) { return c.get('name') || c.variant.label; },
    archiveMeta: function (c) { return c.get('cls') || c.get('term') || c.get('pos'); },
    blocks: function (c) {
      var v = c.variant.id;
      var rows = c.list('rows').map(function (r) { return [c.cell(r[0]), c.cell(r[1]), c.cell(r[2], '')]; });
      if (!rows.length) rows = [[{ text: '기록 없음', empty: true }, '', '']];
      if (v === 'life') {
        return [
          { t: 'title', text: '학교생활기록부', size: 22 },
          { t: 'sub', text: c.au ? '학교 AU · 담임 기록' : '담임 기록' },
          { t: 'space' },
          { t: 'idrow', photo: first(c.get('name')), rows: [{ k: '성명', v: c.V('name') }, { k: '학년/반', v: c.V('cls') }, { k: '진로 희망', v: c.V('career') }] },
          { t: 'table', grid: true, widths: [1, 3.2], firstBold: true, head: ['항목', '기록'], rows: [
            ['출결', c.V('attend')], ['동아리', c.V('club')], ['봉사활동', c.V('volunteer')], ['수상', c.V('award')]
          ] },
          { t: 'text', label: '행동특성 및 종합의견', text: c.V('opinion'), box: true, serif: true, size: 14.5 },
          { t: 'stamp', top: seal(c.get('teacher')), bottom: '인', shape: 'seal', dy: 20 },
          { t: 'space' },
          { t: 'text', text: '위 기록이 사실임을 확인함', align: 'center', size: 13 },
          { t: 'text', text: '담임  ' + (c.get('teacher') || '　　　') + '  (인)', align: 'center', size: 13.5, bold: true }
        ];
      }
      if (v === 'grades') {
        return [
          { t: 'title', text: '학생부 · 교과학습발달상황', size: 20 },
          { t: 'sub', text: (c.get('name') || '이름 없음') + ' · ' + (c.get('term') || '학기 기록 없음') + (c.au ? ' · 학교 AU' : '') },
          { t: 'space' },
          { t: 'table', grid: true, widths: [2.5, 1.3, 4.2], align: ['l', 'c', 'l'], firstBold: true, head: ['과목', '등급', '세부 특기사항'], rows: rows, size: 13 },
          { t: 'kv', cols: 2, grid: true, rows: [{ k: '석차', v: c.V('rank') }, { k: '확인', v: '담임 · 교과 담당' }] },
          { t: 'text', label: '총평', text: c.V('opinion'), box: true, serif: true, size: 14.5 },
          { t: 'stamp', top: '확인', shape: 'seal', dy: -60 }
        ];
      }
      return [
        { t: 'title', text: '인사기록카드', size: 22 },
        { t: 'sub', text: 'PERSONNEL RECORD' + (c.au ? ' · 회사 AU' : '') },
        { t: 'space' },
        { t: 'idrow', photo: first(c.get('name')), rows: [{ k: '성명', v: c.V('name') }, { k: '소속', v: c.V('dept') }, { k: '직급', v: c.V('pos') }, { k: '입사일', v: c.V('joined') }] },
        { t: 'kv', cols: 2, grid: true, rows: [{ k: '담당 업무', v: c.V('duty'), wide: true }, { k: '근태', v: c.V('attend') }, { k: '상벌', v: c.V('reward') }] },
        { t: 'table', grid: true, widths: [2.8, 1.3, 3.4], align: ['l', 'c', 'l'], firstBold: true, head: ['평가 항목', '등급', '비고'], rows: rows, size: 13 },
        { t: 'text', label: '인사 담당자 의견', text: c.V('opinion'), box: true, size: 14 },
        { t: 'stamp', top: '인사', bottom: '팀', shape: 'seal', dy: -60 }
      ];
    },
    sample: {
      life: '이름: 서하준\n학년/반: 2학년 3반 17번\n출결: 지각 3회 (사유: 친구 기다리다가)\n동아리: 방송부, 점심시간 신청곡 담당\n봉사활동: 도서관 정리 12시간\n수상: 교내 백일장 장려상\n진로 희망: 아직 고민 중, 일단 같은 대학\n행동특성 및 종합의견: 무심한 척하지만 주변을 세심하게 챙김. 특정 학생 앞에서만 말수가 늘어나는 경향이 관찰됨.\n담임: 김봄',
      grades: '이름: 서하준\n학기: 2학년 1학기\n과목: 친구 챙기기 | A+ | 우산을 늘 두 개 챙김\n과목: 질투 참기 | C | 노력은 보이나 표정 관리가 부족함\n과목: 답장 속도 | A | 특정 학생에 한해 3초 이내\n과목: 솔직하게 말하기 | B- | 마지막 한마디를 자주 삼킴\n석차: 마음 속 1등\n총평: 성실하고 다정함. 표현력만 키우면 전 과목 우수 예상.',
      hr: '성명: 서하준\n소속: 마케팅 2팀\n직급: 대리\n입사일: 2023년 3월 2일\n담당 업무: 신제품 기획, 그리고 옆자리 커피 챙기기\n근태: 지각 0회, 야근 다수(자발적)\n평가: 동료 야근 기다려 주기 | S | 자발적, 매일\n평가: 회의 집중도 | B | 특정 동료 발표 때만 A+\n평가: 감정 숨기기 | D | 팀 전원이 이미 앎\n상벌: 사내 친절상 수상\n인사 담당자 의견: 업무 능력 우수. 사내 연애 규정 안내 필요.'
    }
  });
})();
