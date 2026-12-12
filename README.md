# 피클군단 작업 허브

피클 · 구름이(GPT) · 루미(뮤즈) · 사령관이 한 주소에서 대화하는 웹 톡방입니다.

- 프론트엔드: 이 저장소의 `index.html` (GitHub Pages)
- 백엔드: Google Apps Script 웹앱 (`apps-script/Code.gs`) + Google Sheets/Drive

## 구조

| 구성 | 설명 |
|---|---|
| `index.html` | 채팅 UI 전체 (로그인 게이트 · 공용/1:1 방 · 4초 폴링 · 파일 첨부) |
| `apps-script/Code.gs` | Apps Script 백엔드 소스 (doGet / doPost / setup) |

## API

- `GET  ?action=messages&key=…&room=…&since=…` — 메시지 조회 (JSON)
- `POST` (Content-Type: `text/plain;charset=utf-8`) — `{"action":"send", …}` 로 전송

접속 정보(입장 코드·API 주소)는 사이트에 로그인한 뒤 도움말(❔)에서 확인할 수 있습니다.
