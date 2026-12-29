const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../atendimentos.html'), 'utf-8');

function extrairBlocoAnexos() {
  const inicio = html.indexOf('function escapeJsAttr(s)');
  const fimFn = html.indexOf('function patientFileDataUrlSafe_', inicio);
  assert.ok(inicio >= 0 && fimFn > inicio, 'helpers de anexo devem existir');
  const prox = html.indexOf('\nfunction ', fimFn + 'function patientFileDataUrlSafe_'.length);
  return html.slice(inicio, prox < 0 ? html.length : prox);
}

test('anexos de paciente só aceitam PDF/PNG/JPEG/WebP', () => {
  assert.ok(html.includes('accept="application/pdf,image/png,image/jpeg,image/webp"'));
  assert.ok(!html.includes('accept="application/pdf,image/*"'), 'não deve aceitar image/*');
  assert.ok(!html.includes('accept="image/*"'), 'não deve aceitar image/*');
});

test('upload e abertura de anexo usam validação de tipo', () => {
  assert.ok(html.includes('patientFileDataUrlSafe_(base64)'));
  assert.ok(html.includes('patientFileDataUrlSafe_(f.dataUrl)') || html.includes('validatePatientBlob_'));
  assert.ok(html.includes('PATIENT_FILE_MAX_BYTES') || html.includes('MAX_PATIENT_FILE_BYTES'));
});

test('validação de anexo rejeita SVG/HTML e aceita PDF/PNG', () => {
  const bloco = extrairBlocoAnexos();
  const safe = new Function(`${bloco}\nreturn patientFileDataUrlSafe_;`)();

  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const pdf = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n%%EOF').toString('base64');
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg onload="alert(1)"></svg>').toString('base64');
  const svgComoPng = 'data:image/png;base64,' + Buffer.from('<svg onload="alert(1)"></svg>').toString('base64');
  const htmlComoPng = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
  const htmlPuro = 'data:text/html;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');

  assert.equal(safe(png), true);
  assert.equal(safe(pdf), true);
  assert.equal(safe(svg), false);
  assert.equal(safe(svgComoPng), false);
  assert.equal(safe(htmlComoPng), false);
  assert.equal(safe(htmlPuro), false);
});

test('TOFlow HTML & index.html: CSP, referrer, frame-busting, webcals://, jsPDF 4.2.1 + SRI e cache v35', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf-8');
  const swJs = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf-8');

  assert.ok(indexHtml.includes('http-equiv="Content-Security-Policy"'), 'index.html deve ter CSP');
  assert.ok(indexHtml.includes('name="referrer" content="strict-origin-when-cross-origin"'));
  assert.ok(html.includes('upgrade-insecure-requests;'), 'atendimentos.html CSP deve ter upgrade-insecure-requests');
  assert.ok(html.includes('form-action \'self\''), 'atendimentos.html CSP deve ter form-action');
  assert.ok(html.includes('frame-src \'self\''), 'atendimentos.html CSP deve ter frame-src');
  assert.ok(html.includes('window.top !== window.self'), 'atendimentos.html deve ter frame-busting');
  assert.ok(html.includes('webcals://'), 'TOFlow deve usar webcals:// para feed iCal');
  assert.ok(!html.includes('jspdf/2.5.1'), 'jsPDF 2.5.1 antigo deve ser removido');
  assert.ok(html.includes('https://cdnjs.cloudflare.com/ajax/libs/jspdf/4.2.1/jspdf.umd.min.js'));
  assert.ok(html.includes('integrity="sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3"'));
  assert.ok(html.includes('crossorigin="anonymous"'));
  assert.ok(swJs.includes("CACHE_VERSION = 'toflow-v35'"));
  assert.ok(html.includes("sw.js?v=toflow-v35"));
  assert.ok(html.includes('isSafePatientImageDataUrl_'));
  assert.ok(html.includes('PATIENT_PHOTO_MAX_BYTES'));
  assert.ok(html.includes('safeIdRe'));
});

test('TOFlow Code.gs: auth em calc_routes_batch/test_calendar, PBKDF2 com sal aleatório, sanitização e validações', () => {
  const vm = require('node:vm');
  const crypto = require('node:crypto');
  const codeGs = fs.readFileSync(path.join(__dirname, '../Code.gs'), 'utf-8');

  const sheets = new Map();
  const driveFiles = new Map();
  const driveFolders = new Map();
  const props = new Map([
    ['FISIOFLOW_PIN_KDF_ITERATIONS', '1000'],
    ['TOFLOW_REGISTER_HOURLY_LIMIT', '5'],
    ['TOFLOW_TRACK_HOURLY_LIMIT', '3'],
    ['TOFLOW_RESET_EMAIL_HOURLY_LIMIT', '2'],
    ['TOFLOW_RESET_GLOBAL_HOURLY_LIMIT', '3']
  ]);
  const sentEmails = [];
  let seq = 1;
  function makeSheet(name) {
    const rows = [];
    return {
      _rows: rows,
      getName: () => name,
      getLastRow: () => rows.length,
      getMaxColumns: () => Math.max(30, rows[0] ? rows[0].length : 0),
      insertColumnsAfter: () => {},
      setFrozenRows: () => {},
      appendRow: (arr) => rows.push(arr.slice()),
      deleteRow: (r) => rows.splice(r - 1, 1),
      getDataRange: () => ({ getValues: () => (rows.length ? rows.map(r => r.slice()) : [['']]) }),
      getRange: (r, c, nr = 1, nc = 1) => ({
        setFontWeight: () => {},
        getValues: () => {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = rows[r - 1 + i] || [];
            out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j]));
          }
          return out;
        },
        setValue: (v) => {
          while (rows.length < r) rows.push([]);
          while (rows[r - 1].length < c) rows[r - 1].push('');
          rows[r - 1][c - 1] = v;
        },
        setValues: (vals) => {
          for (let i = 0; i < vals.length; i++) {
            const ri = r - 1 + i;
            while (rows.length <= ri) rows.push([]);
            for (let j = 0; j < vals[i].length; j++) {
              const ci = c - 1 + j;
              while (rows[ri].length <= ci) rows[ri].push('');
              rows[ri][ci] = vals[i][j];
            }
          }
        }
      })
    };
  }
  const masterSs = {
    getId: () => 'ss_master',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/ss_master/edit',
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo',
    getSheets: () => [...sheets.values()],
    getSheetByName: (n) => sheets.get(n) || null,
    insertSheet: (n) => { const s = makeSheet(n); sheets.set(n, s); return s; },
    deleteSheet: (sh) => sheets.delete(sh.getName())
  };
  const allSs = new Map([['ss_master', masterSs]]);
  const calMock = {
    getId: () => 'prof@gmail.com',
    getName: () => 'Agenda Prof',
    createEvent: () => ({ getId: () => 'ev_1', setColor() {}, addPopupReminder() {} })
  };
  const sandbox = {
    console: { warn: () => {}, log: () => {}, error: () => {} },
    Logger: { log: () => {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => masterSs,
      openById: (id) => allSs.get(id),
      create: (title) => {
        const id = 'ss_' + (seq++);
        const ssSheets = new Map();
        const ss = {
          getId: () => id,
          getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id + '/edit',
          getSpreadsheetTimeZone: () => 'America/Sao_Paulo',
          getSheets: () => [...ssSheets.values()],
          getSheetByName: (n) => ssSheets.get(n) || null,
          insertSheet: (n) => { const s = makeSheet(n); ssSheets.set(n, s); return s; },
          deleteSheet: (sh) => ssSheets.delete(sh.getName())
        };
        allSs.set(id, ss);
        driveFiles.set(id, { isTrashed: () => false, moveTo: () => {}, addEditor: () => {} });
        return ss;
      },
      flush: () => {}
    },
    DriveApp: {
      getFileById: (id) => driveFiles.get(id),
      getFolderById: (id) => driveFolders.get(id) || null,
      getFoldersByName: () => ({ hasNext: () => false, next: () => null }),
      createFolder: (name) => ({ getId: () => 'fld_1', getName: () => name, isTrashed: () => false })
    },
    CalendarApp: {
      getDefaultCalendar: () => calMock,
      getCalendarById: () => calMock,
      getAllCalendars: () => [calMock]
    },
    Maps: {
      DirectionFinder: { Mode: { DRIVING: 'DRIVING' } },
      newDirectionFinder: () => ({
        setLanguage() { return this; },
        setOrigin() { return this; },
        setDestination() { return this; },
        setMode() { return this; },
        getDirections: () => { throw new Error('INTERNAL_MAPS_KEY_XYZ'); }
      })
    },
    MailApp: { sendEmail: (o) => sentEmails.push(o) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) || null, setProperty: (k, v) => props.set(k, String(v)) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    ContentService: { MimeType: { JSON: 'JSON', ICAL: 'ICAL' }, createTextOutput: (t) => ({ getContent: () => t, setMimeType() { return this; } }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (_, input) => Array.from(crypto.createHash('sha256').update(String(input), 'utf8').digest(), b => (b > 127 ? b - 256 : b)),
      computeHmacSha256Signature: (value, key) => {
        const toBuf = v => typeof v === 'string' ? Buffer.from(v, 'utf8') : Buffer.from(Array.from(v).map(b => (b < 0 ? b + 256 : b)));
        return Array.from(crypto.createHmac('sha256', toBuf(key)).update(toBuf(value)).digest(), b => (b > 127 ? b - 256 : b));
      },
      getUuid: () => crypto.randomUUID(),
      formatDate: (d) => d.toISOString().slice(0, 10),
      parseDate: (s) => new Date(s.replace(' ', 'T'))
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(codeGs, sandbox);

  // 1. JSON.parse error is generic (no internal parseErr.message)
  const badJson = JSON.parse(sandbox.doPost({ postData: { contents: '{invalid' } }).getContent());
  assert.equal(badJson.success, false);
  assert.equal(badJson.error, 'Payload JSON inválido.');

  // 2. Unauthenticated calc_routes_batch & test_calendar rejected
  const unauthRoute = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'calc_routes_batch', pairs: [] }) } }).getContent());
  assert.equal(unauthRoute.success, false);
  assert.equal(unauthRoute.code, 'AUTH_REQUIRED');

  const unauthCal = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'test_calendar', calendarId: 'prof@gmail.com' }) } }).getContent());
  assert.equal(unauthCal.success, false);
  assert.equal(unauthCal.code, 'AUTH_REQUIRED');

  // 3. Register valid user with XSS-like profName & verify 4-part random-salted PBKDF2 hash
  const reg = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'register_user', email: 'prof@gmail.com', pin: '123456', nome: '<img src=x onerror=alert(1)>' }) }
  }).getContent());
  assert.equal(reg.success, true);
  const storedHash = masterSs.getSheetByName('_Usuarios')._rows[1][8];
  assert.match(storedHash, /^pbkdf2_sha256\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.equal(sandbox.verifyAccessPin_('123456', reg.usuarioId, storedHash), true);
  // Compatibilidade com 3-part PBKDF2 antigo
  const oldPbkdf2 = 'pbkdf2_sha256$1000$' + sandbox._pbkdf2Sha256Hex_('123456', 'ff_pin_v2:' + reg.usuarioId.toLowerCase(), 1000);
  assert.equal(sandbox.verifyAccessPin_('123456', reg.usuarioId, oldPbkdf2), true);

  // 4. test_calendar authenticated does NOT expose effectiveUser
  const authCal = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'test_calendar', usuarioId: reg.usuarioId, calendarId: 'prof@gmail.com' }) }
  }).getContent());
  assert.equal(authCal.success, true);
  assert.equal(authCal.effectiveUser, undefined);

  // 5. calc_routes_batch enforces max 50 pairs & masks internal Maps error
  const tooManyPairs = Array.from({ length: 51 }, (_, i) => ({ key: 'k' + i, origin: 'A', destination: 'B' }));
  const overLimit = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'calc_routes_batch', usuarioId: reg.usuarioId, pairs: tooManyPairs }) }
  }).getContent());
  assert.equal(overLimit.success, false);

  const mapsErrRes = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'calc_routes_batch', usuarioId: reg.usuarioId, pairs: [{ key: 'k1', origin: 'A', destination: 'B' }] }) }
  }).getContent());
  assert.equal(mapsErrRes.success, true);
  assert.equal(mapsErrRes.routes.k1.ok, false);
  assert.equal(mapsErrRes.routes.k1.error.includes('INTERNAL_MAPS_KEY_XYZ'), false);

  // 6. request_pin_reset escapes profName in HTML email & enforces hourly limit
  const rst1 = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'request_pin_reset', email: 'prof@gmail.com' }) }
  }).getContent());
  assert.equal(rst1.success, true);
  assert.equal(sentEmails.length, 1);
  assert.ok(sentEmails[0].htmlBody.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!sentEmails[0].htmlBody.includes('<img src=x'));

  // 7. Formula injection regex /^[\t\r\n ]*[=+\-@]/ blocks +1+IMPORTXML(...) & prototype keys blocked
  assert.equal(sandbox.sanitizeSpreadsheetCell_('+1+IMPORTXML("http://x","//a")'), "'+1+IMPORTXML(\"http://x\",\"//a\")");
  assert.equal(sandbox.sanitizeSpreadsheetCell_(' -2+cmd'), "' -2+cmd");
  const protoRes = JSON.parse(sandbox.doPost({
    postData: { contents: '{"action":"create_patient","usuarioId":"' + reg.usuarioId + '","item":{"__proto__":{"polluted":true}}}' }
  }).getContent());
  assert.equal(protoRes.success, false);

  // 8. save_config allowlist rejects unknown keys and accepts allowed keys
  sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'save_config', usuarioId: reg.usuarioId, config: { NomeProfissional: 'Dra. Ok', ChaveMaliciosa: 'evil' } }) }
  });
  const userSs = allSs.get(reg.spreadsheetId);
  const cfgRows = userSs.getSheetByName('Configuracao')._rows;
  assert.equal(cfgRows.some(r => r[0] === 'ChaveMaliciosa'), false);
  assert.equal(cfgRows.some(r => r[0] === 'NomeProfissional' && r[1] === 'Dra. Ok'), true);

  // 9. Valor negativo e Status inválido são rejeitados
  const negVal = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'create', usuarioId: reg.usuarioId, id: 'at_1', nome: 'Ana', data: '2026-12-01', valor: -50, status: 'Pendente' }) }
  }).getContent());
  assert.equal(negVal.success, false);
  const badStatus = JSON.parse(sandbox.doPost({
    postData: { contents: JSON.stringify({ action: 'update_status', usuarioId: reg.usuarioId, id: 'at_1', status: 'StatusInventado' }) }
  }).getContent());
  assert.equal(badStatus.success, false);

  // 10. track_access rate limit
  for (let i = 0; i < 3; i++) {
    assert.equal(JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'track_access' }) } }).getContent()).success, true);
  }
  const rlTrack = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'track_access' }) } }).getContent());
  assert.equal(rlTrack.success, false);
  assert.equal(rlTrack.rateLimited, true);
});
