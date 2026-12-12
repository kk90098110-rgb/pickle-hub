/*************************************************************
 * 피클군단 작업 허브 — 백엔드 (Google Apps Script)
 *  - DB  : Google Sheet 「피클군단_작업허브_DB」
 *  - 파일 : Google Drive 「피클군단_작업허브/첨부파일」
 *  - 인증 : 팀 입장 키 (CFG.KEY)
 *************************************************************/

const CFG = {
  KEY: 'hodu2026',
  ROOT: '피클군단_작업허브',
  DB: '피클군단_작업허브_DB',
  ATT: '첨부파일',
  MAX: 300          // 한 번에 돌려주는 최대 메시지 수
};

const HEADERS = ['id', 'ts', 'room', 'sender', 'role', 'text',
                 'fileName', 'fileUrl', 'fileThumb', 'mimeType', 'fileSize'];

/* ─────────────────────────── Web: GET ─────────────────────────── */
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (String(p.key) !== CFG.KEY) return out_({ ok: false, error: 'unauthorized' });

    const action = String(p.action || 'messages');

    if (action === 'ping') {
      return out_({ ok: true, pong: now_(), version: '1.0', rooms: roomList_() });
    }

    if (action === 'messages') {
      const room  = String(p.room || '').trim();
      const since = Number(p.since || 0) || 0;
      const limit = Math.min(Number(p.limit || 200) || 200, CFG.MAX);
      const res   = read_(room, since, limit);
      res.ok = true;
      res.serverTime = now_();
      return out_(res);
    }

    if (action === 'stats') {
      const sh = sheet_();
      const last = Math.max(sh.getLastRow() - 1, 0);
      return out_({ ok: true, messages: last, rows: last, serverTime: now_() });
    }

    return out_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ─────────────────────────── Web: POST ─────────────────────────── */
function doPost(e) {
  try {
    let body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      body = e.parameter;
    }
    const key = String(body.key || (e && e.parameter && e.parameter.key) || '');
    if (key !== CFG.KEY) return out_({ ok: false, error: 'unauthorized' });

    const action = String(body.action || '');

    if (action === 'send')   return out_(send_(body));
    if (action === 'delete') return out_(remove_(body));

    return out_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ─────────────────────────── 최초 세팅 ─────────────────────────── */
function setup() {
  const props = PropertiesService.getScriptProperties();

  // 1) 루트 폴더
  let rootId = props.getProperty('ROOT_ID');
  let root = null;
  if (rootId) { try { root = DriveApp.getFolderById(rootId); } catch (e) { root = null; } }
  if (!root) {
    const it = DriveApp.getFoldersByName(CFG.ROOT);
    root = it.hasNext() ? it.next() : DriveApp.createFolder(CFG.ROOT);
    props.setProperty('ROOT_ID', root.getId());
  }

  // 2) 첨부 폴더
  let attId = props.getProperty('ATT_ID');
  let att = null;
  if (attId) { try { att = DriveApp.getFolderById(attId); } catch (e) { att = null; } }
  if (!att) {
    const it2 = root.getFoldersByName(CFG.ATT);
    att = it2.hasNext() ? it2.next() : root.createFolder(CFG.ATT);
    props.setProperty('ATT_ID', att.getId());
  }

  // 3) DB 스프레드시트
  let dbId = props.getProperty('DB_ID');
  let ss = null;
  if (dbId) { try { ss = SpreadsheetApp.openById(dbId); } catch (e) { ss = null; } }
  if (!ss) {
    const f = root.getFilesByName(CFG.DB);
    if (f.hasNext()) {
      ss = SpreadsheetApp.openById(f.next().getId());
    } else {
      ss = SpreadsheetApp.create(CFG.DB);
      DriveApp.getFileById(ss.getId()).moveTo(root);
    }
    props.setProperty('DB_ID', ss.getId());
  }

  // 4) 시트 헤더
  let sh = ss.getSheetByName('messages');
  if (!sh) {
    sh = ss.insertSheet('messages');
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 60);
    sh.setColumnWidth(2, 170);
    sh.setColumnWidth(3, 110);
    sh.setColumnWidth(4, 110);
    sh.setColumnWidth(6, 420);
  }
  // 기본 Sheet1 정리
  const s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);

  log_(JSON.stringify({
    ok: true,
    root: root.getName(), rootId: root.getId(),
    att: att.getName(), attId: att.getId(),
    db: ss.getName(), dbId: ss.getId(),
    dbUrl: ss.getUrl(),
    folderUrl: root.getUrl()
  }));
  return 'setup done';
}

/* ─────────────────────────── 메시지 읽기 ─────────────────────────── */
function read_(room, since, limit) {
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return { messages: [], lastId: 0 };

  // 최근 600행만 읽어 응답 속도를 일정하게 유지한다
  const nRows = Math.min(last - 1, 600);
  const startRow = last - nRows + 1;
  const values = sh.getRange(startRow, 1, nRows, HEADERS.length).getValues();
  const out = [];
  let maxId = 0;

  for (let i = values.length - 1; i >= 0; i--) {
    const row = values[i];
    const id = Number(row[0]) || 0;
    if (id > maxId) maxId = id;
    if (since && id <= since) break;
    if (room && String(row[2]) !== room) continue;
    out.push(toMsg_(row));
    if (out.length >= limit) break;
  }
  out.reverse();

  // since 없이 처음 불러올 때는 id 가 큰 쪽(최근)을 잘라 돌려준다
  return { messages: out, lastId: maxId };
}

function toMsg_(row) {
  const m = {
    id: Number(row[0]) || 0,
    ts: row[1] instanceof Date ? row[1].toISOString() : String(row[1]),
    room: String(row[2]),
    sender: String(row[3]),
    role: String(row[4] || ''),
    text: String(row[5] == null ? '' : row[5])
  };
  if (row[6]) {
    m.file = {
      name: String(row[6]),
      url: String(row[7] || ''),
      thumb: String(row[8] || ''),
      mime: String(row[9] || ''),
      size: Number(row[10] || 0)
    };
  }
  return m;
}

/* ─────────────────────────── 메시지 보내기 ─────────────────────────── */
function send_(body) {
  const room   = String(body.room || '전체방').trim();
  const sender = String(body.sender || '이름없음').trim().slice(0, 40);
  const role   = String(body.role || '').trim().slice(0, 20);
  const text   = String(body.text == null ? '' : body.text).slice(0, 8000);

  // 파일 목록 (files 배열 또는 단일 필드 모두 지원)
  const files = [];
  if (Array.isArray(body.files)) {
    body.files.forEach(function (f) { if (f && f.data) files.push(f); });
  } else if (body.fileDataBase64) {
    files.push({ name: body.fileName, mime: body.mimeType, data: body.fileDataBase64 });
  }

  if (!text && !files.length) return { ok: false, error: 'empty' };

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet_();
    const last = sh.getLastRow();
    const prevId = last >= 2 ? Number(sh.getRange(last, 1).getValue()) || 0 : 0;
    const ts = new Date();

    if (!files.length) {
      // 삭제 후에도 id가 재사용되지 않도록 (클라이언트 since 커서가 메시지를 놓치지 않게)
      const id = Math.max(Date.now(), prevId + 1);
      sh.appendRow([id, ts, room, sender, role, text, '', '', '', '', '']);
      SpreadsheetApp.flush();
      return { ok: true, message: toMsg_([id, ts, room, sender, role, text, '', '', '', '', '']) };
    }

    // 파일이 있으면 한 행에 파일 정보를 담아 기록 (여러 개는 첫 파일 기준 + 목록 링크)
    const saved = [];
    files.slice(0, 3).forEach(function (f) { saved.push(saveFile_(f)); });

    const rows = [];
    const baseId = Math.max(Date.now(), prevId + 1) - 1;
    let n = 0;
    saved.forEach(function (f, idx) {
      n++;
      rows.push([baseId + n, ts, room, sender, role, idx === 0 ? text : '',
                 f.name, f.url, f.thumb, f.mime, f.size]);
    });
    if (!rows.length) {
      n = 1;
      rows.push([baseId + 1, ts, room, sender, role, text, '', '', '', '', '']);
    }
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
    SpreadsheetApp.flush();
    return { ok: true, messages: rows.map(toMsg_), lastId: baseId + n };
  } finally {
    lock.releaseLock();
  }
}

function remove_(body) {
  const id = Number(body.id || 0);
  if (!id) return { ok: false, error: 'no_id' };
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return { ok: false, error: 'empty' };
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (Number(ids[i][0]) === id) {
      sh.deleteRow(i + 2);
      return { ok: true, deleted: id };
    }
  }
  return { ok: false, error: 'not_found' };
}

/* ─────────────────────────── 파일 저장 ─────────────────────────── */
function saveFile_(f) {
  const folder = att_();
  const name = String(f.name || ('file_' + Date.now()));
  const mime = String(f.mime || 'application/octet-stream');
  let data = String(f.data || '');
  const comma = data.indexOf(',');
  if (data.indexOf('base64,') > -1 && comma > -1) data = data.slice(comma + 1);

  const bytes = Utilities.base64Decode(data);
  const blob  = Utilities.newBlob(bytes, mime, name);
  const file  = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) { /* 도메인 정책상 공유 불가 시 무시 */ }

  const fid = file.getId();
  return {
    id: fid,
    name: name,
    url: 'https://drive.google.com/file/d/' + fid + '/view',
    thumb: 'https://drive.google.com/thumbnail?id=' + fid + '&sz=w800',
    mime: mime,
    size: bytes.length
  };
}

/* ─────────────────────────── helpers ─────────────────────────── */
function sheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('DB_ID');
  if (!id) throw new Error('setup()을 먼저 실행하세요');
  const sh = SpreadsheetApp.openById(id).getSheetByName('messages');
  if (!sh) throw new Error('messages 시트가 없습니다. setup() 실행 필요');
  return sh;
}

function att_() {
  const id = PropertiesService.getScriptProperties().getProperty('ATT_ID');
  if (!id) throw new Error('setup()을 먼저 실행하세요');
  return DriveApp.getFolderById(id);
}

function roomList_() {
  return ['전체방', '보고방'];
}

function out_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function now_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}

function log_(s) {
  Logger.log(s);
  try { console.log(s); } catch (e) {}
}

/* 관리용: 속성 확인 */
function showProps() {
  const p = PropertiesService.getScriptProperties().getProperties();
  log_(JSON.stringify(p));
  return p;
}
