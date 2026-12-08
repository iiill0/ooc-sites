#!/usr/bin/env python3
"""각 사이트 폴더에 공통 엔진(_core)을 복사하고 index.html을 만든다.
사용: python3 build.py   (폴더마다 그대로 GitHub Pages나 정적 호스팅에 올릴 수 있다)"""
import os, shutil, html

ROOT = os.path.dirname(os.path.abspath(__file__))
SITES = {
    'ticket':   ('오늘의 상영관 — OOC 영화 티켓', '#2a0a10', '캐릭터 채팅에 보낼 OOC를 복사하고, 캐릭터의 답을 붙여넣으면 극장 티켓 모양 카드로 바꿔 주는 페이지. 제목, 상영관, 좌석, 한줄평이 절취선 있는 영화 입장권에 찍힌다.'),
    'tape':     ('마음 믹스테이프 — OOC 카세트테이프', '#2b2238', '캐릭터가 지어 준 노래 제목으로 A면 B면을 채운 카세트테이프 속지 카드를 만드는 페이지. OOC를 복사해 보내고 답을 붙여넣으면 믹스테이프 플레이리스트가 된다.'),
    'weather':  ('마음 일기예보 — OOC 날씨 카드', '#3d7be0', '캐릭터의 하루 감정을 일기예보처럼 보여 주는 페이지. 오전·오후·밤 날씨 아이콘과 마음의 기온, 강수 확률, 특보, 캐스터 한마디가 날씨 카드에 담긴다.'),
    'train':    ('마음 승차권 — OOC 기차표', '#1f2431', '두 사람의 관계를 하나의 노선으로 보여 주는 승차권 카드를 만드는 페이지. 역 전광판에 열차·행선지·좌석이 뜨고, 출발역에서 경유역을 지나 지금 역까지 이어지는 노선도와 안내 방송이 담긴다.'),
    'record':   ('청춘 기록부 — OOC 생활기록부·학생부·인사기록', '#2b4a8b', '캐릭터를 생활기록부, 학생부 성적표, 회사 인사기록카드 서식으로 정리해 주는 페이지. AU 버튼으로 학교·회사 AU 설정을 OOC에 더할 수 있다.'),
    'library':  ('마음 도서관 — OOC 대출 카드', '#7a3b2e', '추억을 책으로, 떠올린 순간을 대출 기록으로 적은 도서관 대출 카드를 만드는 페이지. 도서명, 청구기호, 대출 기록 표, 사서 메모가 담긴다.'),
    'postcard': ('어디선가 온 엽서 — OOC 엽서', '#c98a5a', '캐릭터가 보내는 엽서 한 장을 만드는 페이지. 우표, 소인, 받는 사람, 줄 쳐진 본문, 추신이 담긴 엽서 카드가 된다.'),
    'rx':       ('상사병 처방전 — OOC 진료 카드', '#2a9d8f', '캐릭터의 상사병을 진단하고 처방전 한 장으로 정리해 주는 페이지. 진단명, 증상, 처방 약과 복용법, 주의사항, 의사 소견이 담긴다.'),
}
TEMPLATE = '''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="theme-color" content="{color}">
<title>{title}</title>
<meta name="claude:search" content="{search}">
<link rel="stylesheet" href="core.css">
<link rel="stylesheet" href="site.css">
</head>
<body>
<main id="app"></main>
<noscript><p style="padding:20px">이 페이지는 자바스크립트가 켜져 있어야 동작해요.</p></noscript>
<script src="fonts.js"></script>
<script src="core.js"></script>
<script src="site.js"></script>
</body>
</html>
'''
for sid, (title, color, search) in SITES.items():
    d = os.path.join(ROOT, sid)
    if not os.path.exists(os.path.join(d, 'site.js')):
        continue
    for f in ('core.js', 'core.css', 'fonts.js'):
        shutil.copy(os.path.join(ROOT, '_core', f), os.path.join(d, f))
    with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8') as fh:
        fh.write(TEMPLATE.format(title=html.escape(title), color=color, search=html.escape(search)))
    print('built', sid)
