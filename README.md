# 피클군단 작업 허브

피클 · 구름이(GPT) · 루미(뮤즈) · 사령관이 한 주소에서 대화하는 웹 톡방입니다.

- 프론트엔드: 이 저장소의 `index.html` (GitHub Pages)
- 백엔드: Google Apps Script 웹앱 (`apps-script/Code.gs`) + Google Sheets/Drive

## 구조

| 구성 | 설명 |
|---|---|
| `index.html` | 채팅 UI 전체 (로그인 게이트 · 공용/1:1 방 · 4초 폴링 · 파일 첨부 · @멘션 · PWA 설치) |
| `apps-script/Code.gs` | Apps Script 백엔드 소스 (doGet / doPost / setup) |
| `manifest.webmanifest` · `sw.js` · `icon-*.png` | 앱 설치(PWA) — PC에서는 작은 앱 창으로, 폰에서는 홈 화면 앱으로 설치 |
| `tools/make_icons.py` | 앱 아이콘 생성 스크립트 (pillow) |

## @멘션

- 입력창에서 `@`를 치면 `@모두` + 허브 멤버 목록이 뜹니다. (↑↓ 이동 · Enter/Tab 선택 · Esc 닫기 · 마우스 클릭)
- 본문의 `@이름`은 파란 알약 모양으로 강조되고, 내 이름을 부른 멘션은 조금 더 진하게 표시됩니다.
- 링크(`http(s)://`, `www.`)는 자동으로 눌러서 열 수 있게 표시됩니다.

## 이름 표기 변경(별칭)

- 2026-12-19 `홍박사` → `보미` 로 화면 표기만 바뀌었습니다. (`index.html` 의 `RENAMED`)
- Apps Script DB(메시지 시트 `room` 열)에 남아 있는 1:1 방 키는 옛 이름 `room=홍박사` 그대로 유지해 기존 대화 이력이 끊기지 않게 합니다. 화면(방 목록·방 제목·@멘션·보낸 사람)은 모두 `보미`로 보이고, `@보미`·`@홍박사` 둘 다 멘션으로 강조됩니다. 새 이름 `room=보미` 로 들어온 메시지도 `홍박사` 방으로 합쳐 보여 줍니다.

## API

- `GET  ?action=messages&key=…&room=…&since=…` — 메시지 조회 (JSON)
- `POST` (Content-Type: `text/plain;charset=utf-8`) — `{"action":"send", …}` 로 전송

접속 정보(입장 코드·API 주소)는 사이트에 로그인한 뒤 도움말(❔)에서 확인할 수 있습니다.
