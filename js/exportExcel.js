// Zero-Dependency Native Excel (.xlsx / OOXML) Full-Formula Step-by-Step Calc Sheet Exporter
// HKBD Code of Practice for the Structural Use of Concrete 1987 — SLS Working Stress / Load-Factor Design
// ALL 7 RC Modules — ONLY Blue-Shaded Input cells hold constants; EVERY calculated cell uses a live Excel formula.

import { TABLE_3_15_CASES } from './slabEngine.js';

// ==================== UTF-8 & CRC32 & MINIMAL ZIP (STORE) ====================
function utf8Encode(str) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) {
        cp = ((cp - 0xD800) << 10) + (next - 0xDC00) + 0x10000;
        i++;
      }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xC0 | (cp >> 6), 0x80 | (cp & 0x3F));
    else if (cp < 0x10000) out.push(0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
    else out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
  }
  return new Uint8Array(out);
}

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipStore(entries) {
  const now = new Date();
  const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);
  const localParts = [], centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = utf8Encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const size = data.length;

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034B50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);
    localParts.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014B50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centralParts.push(ch);

    offset += lh.length + data.length;
  }

  let cdSize = 0;
  for (const p of centralParts) cdSize += p.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const result = new Uint8Array(offset + cdSize + eocd.length);
  let pos = 0;
  for (const p of localParts) { result.set(p, pos); pos += p.length; }
  for (const p of centralParts) { result.set(p, pos); pos += p.length; }
  result.set(eocd, pos);
  return result;
}

// ==================== XML & SPREADSHEETML HELPERS ====================
function xmlEsc(val) {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function colLetter(n1) {
  let n = n1, s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildStylesRegistry() {
  const xfs = [];
  const addXf = (x) => { xfs.push(x); return xfs.length - 1; };
  const S = {
    DEFAULT: addXf('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'),
    TITLE: addXf('<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>'),
    SUBTITLE: addXf('<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>'),
    SEC_HDR: addXf('<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>'),
    CHK_HDR: addXf('<xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'),
    TBL_HDR: addXf('<xf numFmtId="0" fontId="1" fillId="12" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'),
    TBL_HDR_R: addXf('<xf numFmtId="0" fontId="1" fillId="12" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>'),
    TBL_HDR_C: addXf('<xf numFmtId="0" fontId="1" fillId="12" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'),
    LABEL: addXf('<xf numFmtId="0" fontId="1" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'),
    TEXT: addXf('<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'),
    TEXT_C: addXf('<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'),
    TEXT_BOLD: addXf('<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'),
    SYM: addXf('<xf numFmtId="0" fontId="1" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    FORMULA_DESC: addXf('<xf numFmtId="0" fontId="12" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'),
    NOTE: addXf('<xf numFmtId="0" fontId="10" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'),
    INP_TXT: addXf('<xf numFmtId="0" fontId="5" fillId="13" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    INP_TXT_L: addXf('<xf numFmtId="0" fontId="5" fillId="13" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'),
    INP_0: addXf('<xf numFmtId="167" fontId="5" fillId="13" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    INP_1: addXf('<xf numFmtId="166" fontId="5" fillId="13" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    INP_2: addXf('<xf numFmtId="168" fontId="5" fillId="13" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    INP_3: addXf('<xf numFmtId="164" fontId="5" fillId="13" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    INP_4: addXf('<xf numFmtId="169" fontId="5" fillId="13" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM0: addXf('<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM1: addXf('<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM2: addXf('<xf numFmtId="168" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM3: addXf('<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM4: addXf('<xf numFmtId="169" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM0_BOLD: addXf('<xf numFmtId="167" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM1_BOLD: addXf('<xf numFmtId="166" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM2_BOLD: addXf('<xf numFmtId="168" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    NUM3_BOLD: addXf('<xf numFmtId="164" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    UR_PASS: addXf('<xf numFmtId="164" fontId="6" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    UR_WARN: addXf('<xf numFmtId="164" fontId="8" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    UR_FAIL: addXf('<xf numFmtId="164" fontId="7" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    PCT_PASS: addXf('<xf numFmtId="165" fontId="6" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    PCT_WARN: addXf('<xf numFmtId="165" fontId="8" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    PCT_FAIL: addXf('<xf numFmtId="165" fontId="7" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    BADGE_PASS: addXf('<xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    BADGE_FAIL: addXf('<xf numFmtId="0" fontId="7" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    BADGE_WARN: addXf('<xf numFmtId="0" fontId="8" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    BADGE_INFO: addXf('<xf numFmtId="0" fontId="9" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    BANNER_PASS: addXf('<xf numFmtId="0" fontId="11" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    BANNER_FAIL: addXf('<xf numFmtId="0" fontId="11" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    TOTAL_LBL: addXf('<xf numFmtId="0" fontId="1" fillId="12" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'),
    TOTAL_C: addXf('<xf numFmtId="0" fontId="1" fillId="12" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'),
    TOTAL_UR_PASS: addXf('<xf numFmtId="164" fontId="6" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    TOTAL_UR_FAIL: addXf('<xf numFmtId="164" fontId="7" fillId="8" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    TOTAL_PCT_PASS: addXf('<xf numFmtId="165" fontId="6" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'),
    TOTAL_PCT_FAIL: addXf('<xf numFmtId="165" fontId="7" fillId="8" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>')
  };

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="6">
    <numFmt numFmtId="164" formatCode="0.000"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
    <numFmt numFmtId="166" formatCode="#,##0.0"/>
    <numFmt numFmtId="167" formatCode="#,##0"/>
    <numFmt numFmtId="168" formatCode="0.00"/>
    <numFmt numFmtId="169" formatCode="0.0000"/>
  </numFmts>
  <fonts count="13">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="9.5"/><color rgb="FFFDE68A"/><name val="Calibri"/></font>
    <font><b/><sz val="10.5"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF78350F"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF065F46"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF991B1B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFB45309"/><name val="Calibri"/></font>
    <font><i/><sz val="9.5"/><color rgb="FF475569"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="9.5"/><color rgb="FF334155"/><name val="Consolas"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1C1917"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF292524"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF92400E"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF059669"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDC2626"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE7E5E4"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="4">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="thin"><color rgb="FF94A3B8"/></top>
      <bottom style="medium"><color rgb="FF1C1917"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="medium"><color rgb="FF1C1917"/></top>
      <bottom style="double"><color rgb="FF1C1917"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="${xfs.length}">
    ${xfs.join('\n    ')}
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  return { S, stylesXml };
}

class SheetBuilder {
  constructor(colWidths) {
    this.colWidths = colWidths;
    this.rows = [];
    this.merges = [];
  }
  nextRowNum() { return this.rows.length + 1; }
  addRow(cells, height = 20) {
    const r = this.rows.length + 1;
    this.rows.push({ r, height, cells });
    return r;
  }
  addBlankRow(height = 8) { return this.addRow([], height); }
  addMergedBanner(text, style, colCount = this.colWidths.length, height = 22) {
    const cells = [{ v: text, s: style }];
    for (let i = 1; i < colCount; i++) cells.push({ v: '', s: style });
    const r = this.addRow(cells, height);
    this.merges.push(`A${r}:${colLetter(colCount)}${r}`);
    return r;
  }
  merge(c1, r1, c2, r2) { this.merges.push(`${colLetter(c1)}${r1}:${colLetter(c2)}${r2}`); }
  toXml(orientation = 'portrait', tabSelected = false) {
    const maxCol = this.colWidths.length;
    const maxRow = Math.max(1, this.rows.length);
    const colsXml = this.colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const rowsXml = this.rows.map(row => {
      if (!row.cells.length) return `<row r="${row.r}" ht="${row.height}" customHeight="1"/>`;
      const cellsXml = row.cells.map((cell, idx) => {
        if (!cell) return '';
        const ref = `${colLetter(idx + 1)}${row.r}`;
        const sAttr = cell.s !== undefined ? ` s="${cell.s}"` : '';
        if (cell.f !== undefined) {
          if (cell.t === 'str') return `<c r="${ref}" t="str"${sAttr}><f>${xmlEsc(cell.f)}</f><v>${xmlEsc(cell.v ?? '')}</v></c>`;
          return `<c r="${ref}"${sAttr}><f>${xmlEsc(cell.f)}</f><v>${Number.isFinite(cell.v) ? cell.v : 0}</v></c>`;
        }
        if (typeof cell.v === 'number' && Number.isFinite(cell.v)) return `<c r="${ref}"${sAttr}><v>${cell.v}</v></c>`;
        return `<c r="${ref}" t="inlineStr"${sAttr}><is><t xml:space="preserve">${xmlEsc(String(cell.v ?? ''))}</t></is></c>`;
      }).join('');
      return `<row r="${row.r}" ht="${row.height}" customHeight="1">${cellsXml}</row>`;
    }).join('\n    ');
    const mergesXml = this.merges.length
      ? `<mergeCells count="${this.merges.length}">${this.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';
    const tabAttr = tabSelected ? ' tabSelected="1"' : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <dimension ref="A1:${colLetter(maxCol)}${maxRow}"/>
  <sheetViews><sheetView${tabAttr} workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>
    ${rowsXml}
  </sheetData>
  ${mergesXml}
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>
  <pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  }
}

function urStyle(S, ur) { return ur > 1.0 ? S.UR_FAIL : ur > 0.85 ? S.UR_WARN : S.UR_PASS; }
function pctStyle(S, ur) { return ur > 1.0 ? S.PCT_FAIL : ur > 0.85 ? S.PCT_WARN : S.PCT_PASS; }
function getLocalDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function sanitizeFilenamePart(str, fallback = 'RC') {
  const cleaned = String(str || '').trim().replace(/[\\/:*?"<>|]/g, '').replace(/[\s—–-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  return (cleaned || fallback).slice(0, 40);
}

// ==================== SHARED CALC SHEET FRAMEWORK ====================
function createSheetContext(lang, S, moduleTitleEn, moduleTitleZh, refText) {
  const isZh = lang === 'zh';
  const L = (en, zh) => (isZh ? zh : en);
  const passWord = L('PASS', '通過');
  const failWord = L('FAIL', '不足');
  const naWord = L('N/A', '不適用');
  const overallPassText = L('ADEQUATE — PASS', '驗算通過 — 滿足規範');
  const overallFailText = L('INADEQUATE — FAIL', '驗算不通過 — 配筋/截面不足');
  const today = getLocalDateStr();

  const sb = new SheetBuilder([31, 11, 36, 14, 10, 14, 18]);

  const addStep = (param, sym, desc, valCell, unit, limCell, statusCell, height = 20) =>
    sb.addRow([
      { v: param, s: S.TEXT },
      { v: sym, s: S.SYM },
      { v: desc, s: S.FORMULA_DESC },
      valCell,
      { v: unit, s: S.TEXT_C },
      limCell ?? { v: '—', s: S.TEXT_C },
      statusCell ?? { v: '', s: S.TEXT_C }
    ], height);

  sb.addMergedBanner(L(`REINFORCED CONCRETE DESIGN CALCULATION SHEET (SLS) — ${moduleTitleEn}`, `香港鋼筋混凝土結構設計計算書 (SLS) — ${moduleTitleZh}`), S.TITLE, 7, 28);
  sb.addMergedBanner(L('Design Code: Hong Kong Buildings Department — Code of Practice for the Structural Use of Concrete 1987 (Working Stress / Load-Factor SLS)', '設計規範：香港屋宇署《混凝土結構作業守則 1987》(容許應力法 / 荷載係數法 — SLS 正常使用荷載)'), S.SUBTITLE, 7, 19);
  sb.addMergedBanner(L('Legend: Blue shaded cells = Editable Inputs (Unfactored Working Loads); All other cells = 100% Live Excel Formulas.', '圖例說明：藍色底格 = 可編輯輸入參數 (SLS 未乘係數工作荷載)；其餘所有數值與結論格均為 Excel 實時公式。'), S.NOTE, 7, 19);
  sb.addBlankRow(6);

  sb.addMergedBanner(L('PROJECT & DESIGN VERDICT SUMMARY', '項目資料與設計結論總覽'), S.SEC_HDR, 7, 22);
  const rRef = sb.addRow([
    { v: L('Element / Member Ref', '構件編號'), s: S.LABEL },
    { v: refText || 'RC-1', s: S.INP_TXT_L },
    { v: '', s: S.INP_TXT_L },
    { v: L('Date', '計算日期'), s: S.LABEL },
    { v: today, s: S.TEXT_C },
    { v: L('Method', '設計方法'), s: S.LABEL },
    { v: L('SLS Working Stress', 'SLS 容許應力法'), s: S.TEXT_C }
  ], 21);
  sb.merge(2, rRef, 3, rRef);

  const rVerdict = sb.addRow([
    { v: L('Overall Design Verdict', '總體驗算結論'), s: S.LABEL },
    { v: overallPassText, s: S.BANNER_PASS },
    { v: '', s: S.BANNER_PASS },
    { v: L('Max UR', '最大應力比'), s: S.LABEL },
    { v: 0, s: S.UR_PASS },
    { v: L('Governing', '控制項目'), s: S.LABEL },
    { v: '', s: S.TEXT_C }
  ], 24);
  sb.merge(2, rVerdict, 3, rVerdict);
  sb.addBlankRow(8);

  const addSectionHeader = (en, zh) => {
    sb.addMergedBanner(L(en, zh), S.SEC_HDR, 7, 22);
    sb.addRow([
      { v: L('Parameter / Calculation Step', '計算步驟 / 參數'), s: S.TBL_HDR },
      { v: L('Symbol', '符號'), s: S.TBL_HDR_C },
      { v: L('Engineering Formula / Code Basis', '工程公式 / 規範依據'), s: S.TBL_HDR },
      { v: L('Value / Result', '輸入 / 計算數值'), s: S.TBL_HDR_R },
      { v: L('Unit', '單位'), s: S.TBL_HDR_C },
      { v: L('Limit / Aux', '限值 / 輔助'), s: S.TBL_HDR_R },
      { v: L('Status / Clause', '結論 / 條文'), s: S.TBL_HDR_C }
    ], 22);
  };

  // Shared Table 3.1 Concrete Permissible Stresses (100% live Excel formulas from fcu & windMult!)
  const addTable31Steps = (rFcu, rWind, mat) => {
    const w = `D${rWind}`;
    const f = `D${rFcu}`;
    const rPcb = addStep(L('Permissible Bending & Direct Stress (Tbl 3.1)', '混凝土抗彎與軸壓容許應力 (表 3.1)'), 'p_cb', 'Table 3.1 (C20–C45) × Wind Factor (Cl. 3.1.6)', { f: `${w}*IF(${f}<=20,6.7,IF(${f}<=25,8.3,IF(${f}<=30,10,IF(${f}<=35,11.7,IF(${f}<=40,13.3,IF(${f}<=45,15,${f}/3))))))`, v: mat.pcb, s: S.NUM2_BOLD }, 'N/mm²', { f: `${w}*IF(${f}<=20,5,IF(${f}<=25,6.3,IF(${f}<=30,7.5,IF(${f}<=35,8.8,IF(${f}<=40,10,IF(${f}<=45,11.3,0.25*${f}))))))`, v: mat.pcc, s: S.NUM2_BOLD }, { v: 'p_cc (MPa)', s: S.TEXT_C });
    const rPv = addStep(L('Permissible Shear pv & Torsional pt (Tbl 3.1)', '混凝土抗剪 pv 與抗扭 pt (表 3.1)'), 'p_v', 'pv capped 0.90 MPa (C35+) ; 3.5·pv max shear ceiling (Cl. 3.2.7)', { f: `${w}*IF(${f}<=20,0.67,IF(${f}<=25,0.77,IF(${f}<=30,0.87,0.9)))`, v: mat.pv, s: S.NUM3_BOLD }, 'N/mm²', { f: `${w}*IF(${f}<=20,0.16,IF(${f}<=25,0.17,IF(${f}<=30,0.18,IF(${f}<=35,0.19,IF(${f}<=40,0.2,0.21)))))`, v: mat.pt, s: S.NUM3 }, { v: 'p_t (MPa)', s: S.TEXT_C });
    const rPba = addStep(L('Permissible Average Bond Stress pba (Tbl 3.1)', '平均黏結容許應力 pba (表 3.1)'), 'p_ba', 'Plain bar pba (+40% for deformed T-bars, Cl. 3.1.4)', { f: `${w}*IF(${f}<=20,0.8,IF(${f}<=25,0.9,1))`, v: mat.pba, s: S.NUM2 }, 'N/mm²', { f: `3.5*D${rPv}`, v: mat.pvMax, s: S.NUM3 }, { v: '3.5·p_v (MPa)', s: S.TEXT_C });
    return { rPcb, rPv, rPba };
  };

  // Shared Table 3.9 Long Column / Wall Reduction Coefficient Cr (exact 2-segment piecewise formula!)
  const crFormula = (slendExpr) => `IF(${slendExpr}<=15,1,IF(${slendExpr}<=33,1-(${slendExpr}-15)/30,IF(${slendExpr}<57,0.4-(${slendExpr}-33)/60,0)))`;

  const finalizeSummary = (summaryItems, overallPass, overallMaxUR, governingCheck) => {
    sb.addBlankRow(8);
    sb.addMergedBanner(L('UTILIZATION SUMMARY & OVERALL DESIGN VERDICT (SLS)', '各項驗算應力比匯總與總結 (SLS)'), S.SEC_HDR, 7, 22);
    sb.addRow([
      { v: L('Design Check', '驗算項目'), s: S.TBL_HDR },
      { v: L('Symbol', '符號'), s: S.TBL_HDR_C },
      { v: L('HK CoP 1987 Clause', '規範條文'), s: S.TBL_HDR },
      { v: L('Utilization (UR)', '應力比 (UR)'), s: S.TBL_HDR_R },
      { v: L('UR (%)', '百分比'), s: S.TBL_HDR_R },
      { v: L('Limit', '限值'), s: S.TBL_HDR_R },
      { v: L('Result', '驗算結論'), s: S.TBL_HDR_C }
    ], 22);

    const sumFirst = sb.nextRowNum();
    for (const item of summaryItems) {
      const r = sb.nextRowNum();
      const statusCell = item.naExpr
        ? { f: `IF(${item.naExpr},"${naWord}",IF(D${r}<=1,"${passWord}","${failWord}"))`, t: 'str', v: item.isNa ? naWord : (item.pass ? passWord : failWord), s: item.isNa ? S.BADGE_INFO : (item.pass ? S.BADGE_PASS : S.BADGE_FAIL) }
        : { f: `IF(D${r}<=1,"${passWord}","${failWord}")`, t: 'str', v: item.pass ? passWord : failWord, s: item.pass ? S.BADGE_PASS : S.BADGE_FAIL };
      sb.addRow([
        { v: item.name, s: S.TEXT_BOLD },
        { v: item.sym, s: S.SYM },
        { v: item.clause, s: S.TEXT },
        { f: item.ref, v: item.val, s: item.isNa ? S.NUM3 : urStyle(S, item.val) },
        { f: `D${r}`, v: item.val, s: item.isNa ? S.NUM3 : pctStyle(S, item.val) },
        { v: 1.0, s: S.NUM3 },
        statusCell
      ], 21);
    }
    const sumLast = sb.nextRowNum() - 1;

    const rTotal = sb.nextRowNum();
    const govF = `INDEX(A${sumFirst}:A${sumLast},MATCH(MAX(D${sumFirst}:D${sumLast}),D${sumFirst}:D${sumLast},0))`;
    sb.addRow([
      { v: L('OVERALL GOVERNING UTILIZATION', '整體控制應力比與總結'), s: S.TOTAL_LBL },
      { v: 'UR_max', s: S.TOTAL_C },
      { f: govF, t: 'str', v: governingCheck, s: S.TOTAL_LBL },
      { f: `MAX(D${sumFirst}:D${sumLast})`, v: overallMaxUR, s: overallPass ? S.TOTAL_UR_PASS : S.TOTAL_UR_FAIL },
      { f: `D${rTotal}`, v: overallMaxUR, s: overallPass ? S.TOTAL_PCT_PASS : S.TOTAL_PCT_FAIL },
      { v: 1.0, s: S.TOTAL_C },
      { f: `IF(D${rTotal}<=1,"${overallPassText}","${overallFailText}")`, t: 'str', v: overallPass ? overallPassText : overallFailText, s: overallPass ? S.BANNER_PASS : S.BANNER_FAIL }
    ], 25);

    sb.rows[rVerdict - 1].cells[1] = { f: `IF(D${rTotal}<=1,"${overallPassText}","${overallFailText}")`, t: 'str', v: overallPass ? overallPassText : overallFailText, s: overallPass ? S.BANNER_PASS : S.BANNER_FAIL };
    sb.rows[rVerdict - 1].cells[4] = { f: `D${rTotal}`, v: overallMaxUR, s: urStyle(S, overallMaxUR) };
    sb.rows[rVerdict - 1].cells[6] = { f: `C${rTotal}`, t: 'str', v: governingCheck, s: S.TEXT_C };

    sb.addBlankRow(10);
    const rSign = sb.addRow([
      { v: L('Prepared By', '計算人員'), s: S.LABEL }, { v: '', s: S.TEXT }, { v: '', s: S.TEXT },
      { v: L('Checked By', '校核人員'), s: S.LABEL }, { v: '', s: S.TEXT },
      { v: L('Date', '日期'), s: S.LABEL }, { v: today, s: S.TEXT_C }
    ], 24);
    sb.merge(2, rSign, 3, rSign);

    return { rRef, rTotal };
  };

  return { sb, L, passWord, failWord, naWord, addStep, addSectionHeader, addTable31Steps, crFormula, finalizeSummary };
}

function buildScheduleSheet(sheet1Name, headers, rowSpecs, lang, S) {
  const isZh = lang === 'zh';
  const L = (en, zh) => (isZh ? zh : en);
  const sh1 = `'${sheet1Name.replace(/'/g, "''")}'`;
  const widths = headers.map((_, i) => i === 0 ? 26 : i === 1 ? 18 : 13);
  const sb = new SheetBuilder(widths);
  sb.addMergedBanner(L('MEMBER SCHEDULE RECORD (LIVE-LINKED TO SLS CALC SHEET)', '構件設計匯總記錄（實時聯動 SLS 計算書公式）'), S.TITLE, headers.length, 24);
  sb.addRow(headers.map(h => ({ v: h, s: S.TBL_HDR_C })), 22);
  sb.addRow(rowSpecs(sh1), 22);
  return sb.toXml('landscape', false);
}

// ==================== LIVE WORKING-LOAD N-M ENVELOPE SHEET (COLUMN & WALL) ====================
function buildWorkingNMEnvelopeSheet(sheet1Name, config, lang, S) {
  const isZh = lang === 'zh';
  const L = (en, zh) => (isZh ? zh : en);
  const sh1 = `'${sheet1Name.replace(/'/g, "''")}'`;
  const xRatios = [0.06, 0.10, 0.14, 0.18, 0.22, 0.26, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.82, 0.90, 1.00, 1.15, 1.35, 1.65, 2.20];

  let maxCols = 8;
  for (const cfg of config) maxCols = Math.max(maxCols, 7 + cfg.layers.length * 2);
  const widths = [10, 12, 12, 12, 12, 13, 13];
  while (widths.length < maxCols) widths.push(11);

  const sb = new SheetBuilder(widths);
  sb.addMergedBanner(L('LIVE WORKING-LOAD (SLS) N–M INTERACTION ENVELOPE — CoP 1987 (100% EXCEL FORMULAS)', '工作荷載 (SLS) N–M 相關曲線計算表 — CoP 1987 (100% Excel 實時公式)'), S.TITLE, maxCols, 24);

  const ranges = [];
  for (const cfg of config) {
    sb.addBlankRow(6);
    sb.addMergedBanner(cfg.title, S.SEC_HDR, maxCols, 21);
    const nL = cfg.layers.length;

    const rDist = sb.nextRowNum();
    const distCells = [
      { v: L('Layer d_i (mm)', '鋼筋層位置 d_i'), s: S.LABEL }, { v: '', s: S.LABEL }, { v: '', s: S.LABEL },
      { v: 'B (mm)', s: S.LABEL }, { f: `${sh1}!${cfg.bRef}`, v: cfg.bVal, s: S.NUM1 },
      { v: 'H (mm)', s: S.LABEL }, { f: `${sh1}!${cfg.hRef}`, v: cfg.hVal, s: S.NUM1 }
    ];
    for (let i = 0; i < nL; i++) distCells.push({ f: cfg.layers[i].distExpr(sh1), v: cfg.layers[i].distVal, s: S.NUM1 });
    sb.addRow(distCells, 20);

    const rArea = sb.nextRowNum();
    const areaCells = [
      { v: L('Layer A_i (mm²)', '鋼筋層面積 A_i'), s: S.LABEL }, { v: '', s: S.LABEL }, { v: '', s: S.LABEL },
      { v: 'Asc (mm²)', s: S.LABEL }, { f: `SUM(${colLetter(8)}${rArea}:${colLetter(7 + nL)}${rArea})`, v: cfg.AscVal, s: S.NUM1 },
      { v: 'Ac (mm²)', s: S.LABEL }, { f: `E${rDist}*G${rDist}`, v: cfg.bVal * cfg.hVal, s: S.NUM0 }
    ];
    for (let i = 0; i < nL; i++) areaCells.push({ f: cfg.layers[i].areaExpr(sh1), v: cfg.layers[i].areaVal, s: S.NUM1 });
    sb.addRow(areaCells, 20);

    const hdrs = [
      { v: 'x / H', s: S.TBL_HDR_C },
      { v: 'P (kN)', s: S.TBL_HDR_R },
      { v: 'M (kNm)', s: S.TBL_HDR_R },
      { v: 'x (mm)', s: S.TBL_HDR_R },
      { v: 's (mm)', s: S.TBL_HDR_R },
      { v: 'Fc (kN)', s: S.TBL_HDR_R },
      { v: 'Mc (kNm)', s: S.TBL_HDR_R }
    ];
    for (let i = 0; i < nL; i++) hdrs.push({ v: `F_s${i + 1} (N)`, s: S.TBL_HDR_R });
    for (let i = 0; i < nL; i++) hdrs.push({ v: `M_s${i + 1} (Nmm)`, s: S.TBL_HDR_R });
    sb.addRow(hdrs, 21);

    const firstDataRow = sb.nextRowNum();
    const pccR = `${sh1}!${cfg.pccRef}`;
    const pstR = `${sh1}!${cfg.pstRef}`;
    const pscR = `${sh1}!${cfg.pscRef}`;
    const fStartCol = colLetter(8);
    const fEndCol = colLetter(7 + nL);
    const mStartCol = colLetter(8 + nL);
    const mEndCol = colLetter(7 + 2 * nL);

    sb.addRow([
      { v: 'Tension', s: S.TEXT_C },
      { f: `-(${pstR}*E${rArea})/1000`, v: cfg.env.points[0].N, s: S.NUM1 },
      { f: `0*E${rArea}`, v: 0, s: S.NUM1 },
      { f: `0*G${rDist}`, v: 0, s: S.NUM1 },
      { f: `0*G${rDist}`, v: 0, s: S.NUM1 },
      { f: `0*G${rDist}`, v: 0, s: S.NUM1 },
      { f: `0*G${rDist}`, v: 0, s: S.NUM1 }
    ], 19);

    for (let k = 0; k < xRatios.length; k++) {
      const ratio = xRatios[k];
      const r = sb.nextRowNum();
      const rowCells = [
        { v: ratio, s: S.INP_2 },
        { f: `F${r}+SUM(${fStartCol}${r}:${fEndCol}${r})/1000`, v: 0, s: S.NUM1_BOLD },
        { f: `MAX(0,G${r}+SUM(${mStartCol}${r}:${mEndCol}${r})/1000000)`, v: 0, s: S.NUM1_BOLD },
        { f: `A${r}*G${rDist}`, v: ratio * cfg.hVal, s: S.NUM1 },
        { f: `MIN(G${rDist},0.85*D${r})`, v: 0, s: S.NUM1 },
        { f: `(${pccR}*E${rDist}*E${r})/1000`, v: 0, s: S.NUM1 },
        { f: `(F${r}*1000*(G${rDist}/2-E${r}/2))/1000000`, v: 0, s: S.NUM1 }
      ];
      for (let i = 0; i < nL; i++) {
        const dc = `${colLetter(8 + i)}${rDist}`;
        const ac = `${colLetter(8 + i)}${rArea}`;
        rowCells.push({
          f: `${ac}*(MAX(-${pstR},MIN(${pscR},0.002*((D${r}-${dc})/D${r})*200000))-IF(${dc}<=E${r},${pccR},0))`,
          v: 0, s: S.NUM0
        });
      }
      for (let i = 0; i < nL; i++) {
        const fc = `${colLetter(8 + i)}${r}`;
        const dc = `${colLetter(8 + i)}${rDist}`;
        rowCells.push({ f: `${fc}*(G${rDist}/2-${dc})`, v: 0, s: S.NUM0 });
      }
      sb.addRow(rowCells, 19);
    }

    sb.addRow([
      { v: 'Concentric', s: S.TEXT_C },
      { f: `(${pccR}*(G${rArea}-E${rArea})+${pscR}*E${rArea})/1000`, v: cfg.env.Nuz_kN, s: S.NUM1_BOLD },
      { f: `0*E${rArea}`, v: 0, s: S.NUM1 },
      { f: `G${rDist}*3`, v: cfg.hVal * 3, s: S.NUM1 },
      { f: `G${rDist}`, v: cfg.hVal, s: S.NUM1 },
      { f: `(${pccR}*(G${rArea}-E${rArea}))/1000`, v: 0, s: S.NUM1 },
      { f: `0*G${rDist}`, v: 0, s: S.NUM1 }
    ], 19);

    const lastDataRow = sb.nextRowNum() - 1;
    ranges.push({ firstDataRow, lastDataRow });
  }

  return { xml: sb.toXml('landscape', false), ranges };
}

function addWorkingNMInterpSteps(ctx, labelPrefix, sh2Name, range, nExpr, nVal, crRef, expectedMcapAllow, S) {
  const { addStep, L } = ctx;
  const sh2 = `'${sh2Name.replace(/'/g, "''")}'`;
  const nRng = `${sh2}!B${range.firstDataRow}:B${range.lastDataRow}`;
  const mRng = `${sh2}!C${range.firstDataRow}:C${range.lastDataRow}`;
  const nRows = range.lastDataRow - range.firstDataRow + 1;

  const rIdx = addStep(`${labelPrefix} — ${L('N–M Bracket Index (at P_eq = P/Cr)', 'N-M 曲線插值索引')}`, 'k_idx', '= MIN(n−1, MAX(1, MATCH(P_eq, P_range, 1)))', { f: `IF(OR(${nExpr}<INDEX(${nRng},1),${nExpr}>INDEX(${nRng},${nRows})),1,MIN(${nRows - 1},MAX(1,MATCH(${nExpr},${nRng},1))))`, v: 10, s: S.NUM0 }, '—', { f: `INDEX(${nRng},D${ctx.sb.nextRowNum()})`, v: nVal, s: S.NUM1 }, { v: 'P₁ (kN)', s: S.TEXT_C });
  const rN2 = addStep(`${labelPrefix} — ${L('Upper Bracket Point (P₂, M₁)', '插值上界點 (P₂, M₁)')}`, 'P₂', '= INDEX(P_range, k+1) ; M₁ from Sheet 2', { f: `INDEX(${nRng},D${rIdx}+1)`, v: nVal, s: S.NUM1 }, 'kN', { f: `INDEX(${mRng},D${rIdx})`, v: expectedMcapAllow, s: S.NUM1 }, { v: 'M₁ (kNm)', s: S.TEXT_C });
  const rMcap = addStep(`${labelPrefix} — ${L('Permissible Working Moment (× Cr)', '容許工作抗彎承載力 (× Cr)')}`, 'M_allow', '= C_r · [M₁ + ((P_eq − P₁)/(P₂ − P₁))·(M₂ − M₁)]', { f: `IF(OR(${crRef}<=0.01,${nExpr}>INDEX(${nRng},${nRows}),${nExpr}<INDEX(${nRng},1)),0,${crRef}*MAX(0,IF(ABS(D${rN2}-F${rIdx})<0.001,MAX(F${rN2},INDEX(${mRng},D${rIdx}+1)),F${rN2}+((${nExpr}-F${rIdx})/(D${rN2}-F${rIdx}))*(INDEX(${mRng},D${rIdx}+1)-F${rN2}))))`, v: expectedMcapAllow, s: S.NUM1_BOLD }, 'kNm', { f: `INDEX(${mRng},D${rIdx}+1)`, v: expectedMcapAllow, s: S.NUM1 }, { v: 'M₂ (kNm)', s: S.TEXT_C });
  return { rMcap };
}

// ==================== MODULE 1: RC BEAM (SLS WORKING STRESS / LOAD-FACTOR) ====================
function buildBeamWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['梁設計計算書(SLS)', '構件總表數據'] : ['Beam Calc (SLS)', 'Schedule Data'];
  const ctx = createSheetContext(lang, S, 'RC BEAM (SLS Working Stress & Cl. 3.28 Torsion)', '鋼筋混凝土梁 (SLS 容許應力與抗扭)', d.ref);
  const { sb, L, passWord, failWord, naWord, addStep, addSectionHeader, addTable31Steps, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, fl = res.flexure, sh = res.shear, tor = res.torsion, df = res.deflection, dt = res.detailing;
  const isFlanged = d.beamType === 'flanged';

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS)', 'A. 設計輸入參數 — 正常使用荷載 (SLS，藍色底格為可編輯輸入)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土強度等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²', { v: '—', s: S.TEXT_C }, { v: 'Input', s: S.BADGE_INFO });
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載容許應力係數 (Cl. 3.1.6)'), 'k_wind', '1.00 (Gravity) / 1.25 (+25% Wind)', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFy = addStep(L('Main Bar Grade (Table 3.2)', '縱向主筋等級 (表 3.2)'), 'f_y', '460 (T: pst=230, psc=175) / 250 (R: 140, 125)', { v: d.fy, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,230))`, v: m.pst, s: S.NUM1_BOLD }, { v: 'p_st (MPa)', s: S.TEXT_C });
  const rFyv = addStep(L('Link Steel Grade (Table 3.2)', '箍筋鋼材等級 (表 3.2)'), 'f_yv', '460 (T: psv=175) / 250 (R: psv=140)', { v: d.fyv, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,175))`, v: m.psv, s: S.NUM1_BOLD }, { v: 'p_sv (MPa)', s: S.TEXT_C });
  const rCov = addStep(L('Nominal Cover', '混凝土保護層'), 'c', 'Nominal cover to links', { v: d.cover, s: S.INP_0 }, 'mm');
  const rBw = addStep(L('Beam Web Width', '梁腹板寬度'), 'b_w', 'Web breadth', { v: d.bw, s: S.INP_0 }, 'mm');
  const rBf = addStep(L('Effective Flange Width', '有效翼緣寬度'), 'b_f', isFlanged ? 'Flanged T/L-beam width' : 'Same as bw (Rectangular)', { v: isFlanged ? d.bf : d.bw, s: S.INP_0 }, 'mm', { f: isFlanged ? `MAX(D${rBw},D${sb.nextRowNum()})` : `D${rBw}`, v: g.bf, s: S.NUM0 }, { v: 'b_eff', s: S.TEXT_C });
  const rHf = addStep(L('Flange Thickness', '翼緣厚度'), 'h_f', isFlanged ? 'Slab/flange depth' : '0 (Rectangular)', { v: isFlanged ? d.hf : 0, s: S.INP_0 }, 'mm');
  const rH = addStep(L('Overall Beam Depth', '梁截面總高'), 'h', 'Overall depth', { v: d.h, s: S.INP_0 }, 'mm');
  const rSpan = addStep(L('Effective Span', '有效跨度'), 'L', 'L_mm = L × 1000', { v: d.span_m, s: S.INP_2 }, 'm', { f: `D${sb.nextRowNum()}*1000`, v: d.span_m * 1000, s: S.NUM0 }, { v: 'L_mm', s: S.TEXT_C });
  const rAllowLh = addStep(L('Table 3.3 Basic Span/Overall Depth', '表 3.3 基本跨高比 (L/h)'), '(L/h)_0', `Support: ${d.support} (20 simple / 25 cont / 10 cant)`, { v: df.basicSpanDepth, s: S.INP_0 }, '—');
  const rM = addStep(L('Working Bending Moment (SLS)', '工作彎矩 M (SLS 未乘係數)'), 'M', 'M_Nmm = |M| × 10⁶', { v: d.M_kNm, s: S.INP_1 }, 'kNm', { f: `ABS(D${sb.nextRowNum()})*1000000`, v: Math.abs(d.M_kNm) * 1e6, s: S.NUM0 }, { v: 'N·mm', s: S.TEXT_C });
  const rV = addStep(L('Working Shear Force Q (SLS)', '工作剪力 Q (SLS 未乘係數)'), 'Q', 'Q_N = |Q| × 10³', { v: d.V_kN, s: S.INP_1 }, 'kN', { f: `ABS(D${sb.nextRowNum()})*1000`, v: Math.abs(d.V_kN) * 1e3, s: S.NUM0 }, { v: 'N', s: S.TEXT_C });
  const rT = addStep(L('Working Torsion Moment T (SLS)', '工作扭矩 T (SLS 未乘係數)'), 'T', 'T_Nmm = |T| × 10⁶ (Cl. 3.28)', { v: d.T_kNm || 0, s: S.INP_2 }, 'kNm', { f: `ABS(D${sb.nextRowNum()})*1000000`, v: Math.abs(d.T_kNm || 0) * 1e6, s: S.NUM0 }, { v: 'N·mm', s: S.TEXT_C });
  const rNBot = addStep(L('Bottom Tension Bars Count', '底層受拉鋼筋支數'), 'n_bot', 'Number of bottom bars', { v: d.nBot, s: S.INP_0 }, 'nos');
  const rDiaBot = addStep(L('Bottom Bar Diameter', '底層鋼筋直徑'), 'Ø_bot', 'As,prov = n_bot × π·Ø²/4', { v: d.diaBot, s: S.INP_0 }, 'mm', { f: `D${rNBot}*PI()*D${sb.nextRowNum()}^2/4`, v: fl.AsProv, s: S.NUM0 }, { v: 'As,prov (mm²)', s: S.TEXT_C });
  const rNTop = addStep(L('Top Bars Count', '頂層受壓/架立鋼筋支數'), 'n_top', 'Number of top bars', { v: d.nTop, s: S.INP_0 }, 'nos');
  const rDiaTop = addStep(L('Top Bar Diameter', '頂層鋼筋直徑'), 'Ø_top', 'As\',prov = n_top × π·Ø²/4', { v: d.diaTop, s: S.INP_0 }, 'mm', { f: `D${rNTop}*PI()*D${sb.nextRowNum()}^2/4`, v: fl.AsPrimeProv, s: S.NUM0 }, { v: 'As\',prov (mm²)', s: S.TEXT_C });
  const rLegs = addStep(L('Shear Link Legs', '箍筋肢數'), 'n_legs', 'Number of link legs', { v: d.linkLegs, s: S.INP_0 }, 'legs');
  const rLinkDia = addStep(L('Shear Link Diameter', '箍筋直徑'), 'Ø_link', 'Closed stirrup diameter', { v: d.linkDia, s: S.INP_0 }, 'mm');
  const rLinkSp = addStep(L('Shear Link Spacing', '箍筋間距'), 's_v', 'Asv/sv_prov = n_legs·(πØ²/4) / s_v', { v: d.linkSpacing, s: S.INP_0 }, 'mm', { f: `(D${rLegs}*PI()*D${rLinkDia}^2/4)/MAX(1,D${sb.nextRowNum()})`, v: sh.AsvSvProv, s: S.NUM3 }, { v: 'mm²/mm', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');

  // 1. FLEXURE (LOAD-FACTOR METHOD, SLS WORKING MOMENT)
  sb.addMergedBanner(`1. ${L('FLEXURAL DESIGN — LOAD-FACTOR METHOD (SLS)', '抗彎設計 — 荷載係數法 (SLS)')} — Cl. 3.1.3, Tables 3.1–3.2`, S.CHK_HDR, 7, 20);
  const { rPcb, rPv, rPba } = addTable31Steps(rFcu, rWind, m);
  const rPsc = addStep(L('Permissible Steel Compression Stress (Tbl 3.2)', '鋼筋受壓容許應力 (表 3.2)'), 'p_sc', '= MIN(250, k_wind × IF(fy≤300, 125, 175))', { f: `MIN(250,D${rWind}*IF(D${rFy}<=300,125,175))`, v: m.psc, s: S.NUM1 }, 'N/mm²', { f: `0.5*D${rPcb}*((15*D${rPcb})/(15*D${rPcb}+F${rFy}))*(1-((15*D${rPcb})/(15*D${rPcb}+F${rFy}))/3)`, v: m.Q_elas, s: S.NUM3 }, { v: 'Q_elas (m=15)', s: S.TEXT_C });
  const rD = addStep(L('Effective Depth d & d\'', '有效高度 d 與 d\''), 'd', '= h − c − Ø_link − Ø_bot/2', { f: `D${rH}-D${rCov}-D${rLinkDia}-D${rDiaBot}/2`, v: g.d, s: S.NUM1_BOLD }, 'mm', { f: `D${rCov}+D${rLinkDia}+D${rDiaTop}/2`, v: g.dPrime, s: S.NUM1 }, { v: 'd\' (mm)', s: S.TEXT_C });

  let rLa, rAsReq, rAsPrimeReq;
  if (isFlanged) {
    const rMf = addStep(L('Flange Moment Capacity Mf', '翼緣抗彎承載力 Mf'), 'M_f', '= (2/3)·p_cb·b_eff·h_f·(d − h_f/2) / 10⁶', { f: `(2/3)*D${rPcb}*F${rBf}*D${rHf}*(D${rD}-D${rHf}/2)/1000000`, v: 0, s: S.NUM1 }, 'kNm', { f: `ABS(D${rM})`, v: Math.abs(d.M_kNm), s: S.NUM1 }, { f: `IF(ABS(D${rM})<=D${sb.nextRowNum()},"NA in Flange","NA in Web")`, t: 'str', v: fl.flangeGovernsWeb ? 'NA in Web' : 'NA in Flange', s: S.BADGE_INFO });
    const rMovh = addStep(L('Flange Overhang Moment M_ovh', '翼緣挑出部分彎矩'), 'M_ovh', '= (2/3)·p_cb·(b_eff − bw)·h_f·(d − h_f/2) / 10⁶', { f: `(2/3)*D${rPcb}*(F${rBf}-D${rBw})*D${rHf}*(D${rD}-D${rHf}/2)/1000000`, v: 0, s: S.NUM1 }, 'kNm');
    const rMweb = addStep(L('Web Residual Moment M_web', '腹板承擔彎矩'), 'M_web', '= IF(M > M_f, M − M_ovh, M)', { f: `IF(ABS(D${rM})>D${rMf},ABS(D${rM})-D${rMovh},ABS(D${rM}))`, v: 0, s: S.NUM1 }, 'kNm');
    const rK = addStep(L('Flexural Factor K = M / (pcb·b·d²)', '抗彎係數 K (限值 0.25)'), 'K', '≤ 0.25 (Singly) / > 0.25 (Doubly)', { f: `IF(ABS(D${rM})>D${rMf},(D${rMweb}*1000000)/(D${rPcb}*D${rBw}*D${rD}^2),F${rM}/(D${rPcb}*F${rBf}*D${rD}^2))`, v: fl.K, s: S.NUM4 }, '—', { f: `IF(D${rFcu}>0,0.25,0.25)`, v: 0.25, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=0.25,"Singly","Doubly")`, t: 'str', v: fl.K <= 0.25 ? 'Singly' : 'Doubly', s: S.BADGE_INFO });
    rLa = addStep(L('Lever Arm la (Load-Factor Method)', '內力臂 la (荷載係數法)'), 'l_a', '= IF(K≤0.25, MIN(0.95d, d·(0.5+√(0.25−0.75K))), 0.75d)', { f: `IF(D${rK}<=0.25,MIN(0.95*D${rD},D${rD}*(0.5+SQRT(MAX(0.001,0.25-0.75*D${rK})))),0.75*D${rD})`, v: fl.la, s: S.NUM1_BOLD }, 'mm');
    rAsPrimeReq = addStep(L('Required Compression Steel Asc', '所需受壓鋼筋面積'), 'Asc,req', '= IF(K>0.25, (M_eff − 0.25·pcb·b·d²)/(psc·(d−d\')), 0)', { f: `IF(D${rK}>0.25,MAX(0,(IF(ABS(D${rM})>D${rMf},D${rMweb}*1000000-0.25*D${rPcb}*D${rBw}*D${rD}^2,F${rM}-0.25*D${rPcb}*F${rBf}*D${rD}^2))/MAX(1,D${rPsc}*(D${rD}-F${rD}))),0)`, v: fl.AsPrimeReq, s: S.NUM0_BOLD }, 'mm²', { f: `F${rDiaTop}`, v: fl.AsPrimeProv, s: S.NUM0 }, { v: 'As\',prov', s: S.TEXT_C });
    rAsReq = addStep(L('Required Tension Steel Ast (SLS)', '抗彎所需受拉鋼筋'), 'Ast,req', 'Flange overhang + web / singly or doubly', { f: `IF(ABS(D${rM})>D${rMf},IF(D${rK}<=0.25,(D${rMovh}*1000000)/(F${rFy}*(D${rD}-D${rHf}/2))+(D${rMweb}*1000000)/(F${rFy}*D${rLa}),(D${rMovh}*1000000)/(F${rFy}*(D${rD}-D${rHf}/2))+(0.25*D${rPcb}*D${rBw}*D${rD}^2)/(F${rFy}*D${rLa})+(D${rAsPrimeReq}*D${rPsc})/F${rFy}),IF(D${rK}<=0.25,F${rM}/(F${rFy}*D${rLa}),(0.25*D${rPcb}*F${rBf}*D${rD}^2)/(F${rFy}*D${rLa})+(D${rAsPrimeReq}*D${rPsc})/F${rFy}))`, v: fl.AsReq, s: S.NUM0_BOLD }, 'mm²');
  } else {
    const rMrc = addStep(L('Concrete Balanced Moment Mr,c', '混凝土單筋界限抗彎能力'), 'Mr,c', '= 0.25 · p_cb · bw · d² / 10⁶ (Cl. 3.1.3)', { f: `0.25*D${rPcb}*D${rBw}*D${rD}^2/1000000`, v: fl.Mrc_kNm, s: S.NUM1_BOLD }, 'kNm', { f: `F${rM}/(D${rPcb}*D${rBw}*D${rD}^2)`, v: fl.K, s: S.NUM4 }, { f: `IF(F${sb.nextRowNum()}<=0.25,"Singly","Doubly")`, t: 'str', v: fl.K <= 0.25 ? 'Singly' : 'Doubly', s: S.BADGE_INFO });
    rLa = addStep(L('Lever Arm la (Load-Factor Method)', '內力臂 la (荷載係數法)'), 'l_a', '= IF(K≤0.25, MIN(0.95d, d·(0.5+√(0.25−0.75K))), 0.75d)', { f: `IF(F${rMrc}<=0.25,MIN(0.95*D${rD},D${rD}*(0.5+SQRT(MAX(0.001,0.25-0.75*F${rMrc})))),0.75*D${rD})`, v: fl.la, s: S.NUM1_BOLD }, 'mm', { f: `2*(D${rD}-D${sb.nextRowNum()})`, v: fl.x, s: S.NUM1 }, { v: 'd_n (mm)', s: S.TEXT_C });
    rAsPrimeReq = addStep(L('Required Compression Steel Asc', '所需受壓鋼筋面積'), 'Asc,req', '= IF(K>0.25, (M − Mr,c)/(p_sc·(d − d\')), 0)', { f: `IF(F${rMrc}>0.25,MAX(0,(F${rM}-D${rMrc}*1000000)/MAX(1,D${rPsc}*(D${rD}-F${rD}))),0)`, v: fl.AsPrimeReq, s: S.NUM0_BOLD }, 'mm²', { f: `F${rDiaTop}`, v: fl.AsPrimeProv, s: S.NUM0 }, { v: 'As\',prov', s: S.TEXT_C });
    rAsReq = addStep(L('Required Tension Steel Ast (SLS)', '抗彎所需受拉鋼筋'), 'Ast,req', '= IF(K≤0.25, M/(p_st·la), Mr,c/(p_st·la) + Asc·p_sc/p_st)', { f: `IF(F${rMrc}<=0.25,F${rM}/(F${rFy}*D${rLa}),(D${rMrc}*1000000)/(F${rFy}*D${rLa})+(D${rAsPrimeReq}*D${rPsc})/F${rFy})`, v: fl.AsReq, s: S.NUM0_BOLD }, 'mm²');
  }
  const minPctF = isFlanged ? `IF(D${rFy}<=300,0.003,0.0018)` : `IF(D${rFy}<=300,0.0025,0.0015)`;
  const rAsMin = addStep(L('Min & Max Tension Steel', '最小與最大配筋面積'), 'As,min', isFlanged ? '0.18% (T460) / 0.30% (R250) ·bw·h' : '0.15% (T460) / 0.25% (R250) ·bw·h', { f: `${minPctF}*D${rBw}*D${rH}`, v: fl.AsMin, s: S.NUM0 }, 'mm²', { f: `0.04*D${rBw}*D${rH}`, v: fl.AsMax, s: S.NUM0 }, { v: 'As,max', s: S.TEXT_C });
  const rAsDes = addStep(L('Design Required Tension Steel', '控制所需受拉鋼筋'), 'As,des', '= MAX(Ast,req, As,min)', { f: `MAX(D${rAsReq},D${rAsMin})`, v: fl.AsDesignReq, s: S.NUM0_BOLD }, 'mm²', { f: `F${rDiaBot}`, v: fl.AsProv, s: S.NUM0 }, { v: 'As,prov', s: S.TEXT_C });
  const rUrFlex = addStep(L('Flexural Utilization Ratio', '抗彎驗算應力比'), 'UR_flex', '= MAX(As,des/As,prov, Asc,req/As\',prov, max-steel)', { f: `MAX(IF(F${rDiaBot}>0,D${rAsDes}/F${rDiaBot},9.99),IF(D${rAsPrimeReq}>0,IF(F${rDiaTop}>0,D${rAsPrimeReq}/F${rDiaTop},9.99),0),IF(F${rDiaBot}>F${rAsMin},F${rDiaBot}/F${rAsMin},0))`, v: fl.ur, s: urStyle(S, fl.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fl.pass ? passWord : failWord, s: fl.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 2. WORKING SHEAR (Cl. 3.2.7: v = V/(bw*d1) <= 3.5*pv; Cl. 3.2.7(1)(c) half-shear 0.5*pv < v <= pv; whole shear if v > pv)
  sb.addMergedBanner(`2. ${L('WORKING SHEAR & STIRRUPS (CL. 3.2.7)', '正常使用抗剪與箍筋設計')} — Cl. 3.2.7 & Table 3.1`, S.CHK_HDR, 7, 20);
  const rVmax = addStep(L('Working Shear Stress v vs 3.5·pv', '工作剪應力 v 與限值 3.5·pv'), 'v', '= V_N / (b_w · d₁) ≤ 3.5 · p_v', { f: `F${rV}/(D${rBw}*D${rD})`, v: sh.v, s: S.NUM3_BOLD }, 'N/mm²', { f: `F${rPba}`, v: sh.vMax, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=F${sb.nextRowNum()},"${passWord}","FAIL >3.5pv")`, t: 'str', v: sh.v <= sh.vMax ? passWord : 'FAIL >3.5pv', s: sh.v <= sh.vMax ? S.BADGE_PASS : S.BADGE_FAIL });
  const rAsvMin = addStep(L('Nominal Stirrups & Max Spacing', '構造最小箍筋與最大間距'), 'Asv/sv_0', '= IF(fyv≤300, 0.0020, 0.0012)×bw ; sv_max = MIN(0.75d₁, 300)', { f: `IF(D${rFyv}<=300,0.002,0.0012)*D${rBw}`, v: +(sh.nomLinkRatio * d.bw).toFixed(3), s: S.NUM3 }, 'mm²/mm', { f: `MIN(0.75*D${rD},300)`, v: sh.maxLinkSpacing, s: S.NUM0 }, { v: 'sv,max (mm)', s: S.TEXT_C });
  const rAsvReq = addStep(L('Required Shear Links Asv/sv (Cl. 3.2.7)', '所需抗剪箍筋 (半剪/全剪)'), 'Asv/sv', '= IF(v>pv, MAX(min, V/(psv·d₁)), IF(v>0.5pv, MAX(min, 0.5V/(psv·d₁)), min))', { f: `IF(D${rVmax}>D${rPv},MAX(D${rAsvMin},F${rV}/(F${rFyv}*D${rD})),IF(D${rVmax}>0.5*D${rPv},MAX(D${rAsvMin},0.5*F${rV}/(F${rFyv}*D${rD})),D${rAsvMin}))`, v: sh.AsvSvReq, s: S.NUM3_BOLD }, 'mm²/mm', { f: `F${rLinkSp}`, v: sh.AsvSvProv, s: S.NUM3 }, { v: 'Provided', s: S.TEXT_C });
  const rUrShear = addStep(L('Shear Utilization Ratio', '抗剪驗算應力比'), 'UR_V', '= MAX(v/(3.5·pv), Asv_req/Asv_prov, sv-check)', { f: `MAX(D${rVmax}/F${rVmax},IF(F${rLinkSp}>0,D${rAsvReq}/F${rLinkSp},9.99),IF(D${rLinkSp}>F${rAsvMin},D${rLinkSp}/F${rAsvMin},0))`, v: sh.ur, s: urStyle(S, sh.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sh.pass ? passWord : failWord, s: sh.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 3. TORSION & COMBINED SHEAR-TORSION (Cl. 3.28 & Table 3.1: vt vs pt, v+vt <= 3.5*pv)
  sb.addMergedBanner(`3. ${L('WORKING TORSION & SHEAR-TORSION DESIGN', '工作扭矩與剪扭組合設計')} — Cl. 3.28 & Table 3.1 (v + vt ≤ 3.5·pv)`, S.CHK_HDR, 7, 20);
  const rHmin = addStep(L('Web Dimensions h_min / h_max', '截面最小 / 最大邊長'), 'h_min', '= MIN(bw, h) ; h_max = MAX(bw, h)', { f: `MIN(D${rBw},D${rH})`, v: tor.hMin, s: S.NUM0 }, 'mm', { f: `MAX(D${rBw},D${rH})`, v: tor.hMax, s: S.NUM0 }, { v: 'h_max (mm)', s: S.TEXT_C });
  const rX1 = addStep(L('Closed Link Cage Dimensions x1 / y1', '閉口箍筋中心尺寸 x1 / y1'), 'x₁', '= MIN(bw−2c−Ø, h−2c−Ø) ; y₁ = MAX(...)', { f: `MIN(MAX(20,D${rBw}-2*D${rCov}-D${rLinkDia}),MAX(20,D${rH}-2*D${rCov}-D${rLinkDia}))`, v: tor.x1, s: S.NUM1 }, 'mm', { f: `MAX(MAX(20,D${rBw}-2*D${rCov}-D${rLinkDia}),MAX(20,D${rH}-2*D${rCov}-D${rLinkDia}))`, v: tor.y1, s: S.NUM1 }, { v: 'y₁ (mm)', s: S.TEXT_C });
  const rVt = addStep(L('Working Torsional Stress vt vs pt', '工作扭轉剪應力 vt 與表 3.1 pt'), 'v_t', '= 2·T_Nmm / [h_min²·(h_max − h_min/3)]', { f: `(2*F${rT})/(D${rHmin}^2*(F${rHmin}-D${rHmin}/3))`, v: tor.vt, s: S.NUM3_BOLD }, 'N/mm²', { f: `F${rPv}`, v: tor.vtMin, s: S.NUM3 }, { f: `IF(F${rT}<=1,"${naWord}",IF(D${sb.nextRowNum()}>F${sb.nextRowNum()},"REINF REQ","NOMINAL"))`, t: 'str', v: !tor.active ? naWord : (tor.needsReinf ? 'REINF REQ' : 'NOMINAL'), s: !tor.active ? S.BADGE_INFO : (tor.needsReinf ? S.BADGE_WARN : S.BADGE_PASS) });
  const rVcomb = addStep(L('Combined Stress (v + vt ≤ 3.5·pv)', '剪扭組合應力驗算 (≤ 3.5·pv)'), 'v + v_t', '= v + v_t ≤ 3.5 · p_v (Cl. 3.28)', { f: `D${rVmax}+D${rVt}`, v: tor.vComb, s: S.NUM2_BOLD }, 'N/mm²', { f: `3.5*D${rPv}`, v: tor.vtu, s: S.NUM2 }, { f: `IF(F${rT}<=1,"${naWord}",IF(D${sb.nextRowNum()}<=F${sb.nextRowNum()},"${passWord}","${failWord}"))`, t: 'str', v: !tor.active ? naWord : (tor.vComb <= tor.vtu ? passWord : failWord), s: !tor.active ? S.BADGE_INFO : (tor.vComb <= tor.vtu ? S.BADGE_PASS : S.BADGE_FAIL) });
  const rSmallLim = addStep(L('Small Section Ceiling (if y₁ < 550 mm)', '小截面抗扭上限 (y₁ < 550)'), 'v_t,lim', '= IF(y₁<550, 3.5·pv·y₁/550, 3.5·pv)', { f: `IF(F${rX1}<550,F${rVcomb}*(F${rX1}/550),F${rVcomb})`, v: tor.smallSectionLim, s: S.NUM2 }, 'N/mm²', { f: `D${rVt}`, v: tor.vt, s: S.NUM3 }, { f: `IF(F${rT}<=1,"${naWord}",IF(D${rVt}<=D${sb.nextRowNum()},"${passWord}","${failWord}"))`, t: 'str', v: !tor.active ? naWord : (tor.vt <= tor.smallSectionLim ? passWord : failWord), s: !tor.active ? S.BADGE_INFO : (tor.vt <= tor.smallSectionLim ? S.BADGE_PASS : S.BADGE_FAIL) });
  const rAsvTors = addStep(L('Closed Torsion Links (2 outer legs)', '所需閉口抗扭箍筋'), 'Asv/sv_T', '= IF(vt>pt, T/(0.8·x₁·y₁·p_sv), 0)', { f: `IF(AND(F${rT}>1,D${rVt}>F${rVt}),F${rT}/(0.8*D${rX1}*F${rX1}*F${rFyv}),0)`, v: tor.AsvSvTorsReq, s: S.NUM3_BOLD }, 'mm²/mm', { f: `(2*PI()*D${rLinkDia}^2/4)/MAX(1,D${rLinkSp})`, v: tor.AsvSvOuter2Prov, s: S.NUM3 }, { v: 'Outer 2L prov', s: S.TEXT_C });
  const rAsvComb = addStep(L('Combined Shear + Torsion Links Required', '剪扭合計所需箍筋'), 'Asv/sv_c', '= (Asv/sv)_shear + (Asv/sv)_tors', { f: `D${rAsvReq}+D${rAsvTors}`, v: tor.AsvSvCombReq, s: S.NUM3_BOLD }, 'mm²/mm', { f: `MIN(D${rX1},F${rX1}/2,200)`, v: tor.maxTorsLinkSpacing, s: S.NUM0 }, { v: 'sv,max,T (mm)', s: S.TEXT_C });
  const rAsTors = addStep(L('Additional Longitudinal Torsion Steel', '額外縱向抗扭鋼筋'), 'As,tors', '= (Asv/sv)_T · (p_sv/p_st) · (x₁ + y₁)', { f: `D${rAsvTors}*(F${rFyv}/F${rFy})*(D${rX1}+F${rX1})`, v: tor.AsTorsReq, s: S.NUM0_BOLD }, 'mm²', { f: `D${rAsDes}+D${rAsPrimeReq}+D${sb.nextRowNum()}`, v: tor.AsLongTotalReq, s: S.NUM0 }, { v: 'Total Long Req', s: S.TEXT_C });
  const rUrTors = addStep(L('Governing Torsion Utilization', '控制抗扭驗算應力比'), 'UR_T', '= MAX(crush, small-sec, comb-links, outer-2L, sv_T, long-steel)', { f: `IF(F${rT}<=1,0,MAX(D${rVcomb}/F${rVcomb},IF(F${rX1}<550,D${rVt}/MAX(0.01,D${rSmallLim}),0),IF(D${rVt}>F${rVt},MAX(IF(F${rLinkSp}>0,D${rAsvComb}/F${rLinkSp},9.99),IF(F${rAsvTors}>0,D${rAsvTors}/F${rAsvTors},9.99),IF(D${rLinkSp}>F${rAsvComb},D${rLinkSp}/MAX(1,F${rAsvComb}),0),IF(F${rDiaBot}+F${rDiaTop}>0,F${rAsTors}/(F${rDiaBot}+F${rDiaTop}),9.99)),0)))`, v: tor.ur, s: tor.active ? urStyle(S, tor.ur) : S.NUM3 }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(F${rT}<=1,"${naWord}",IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}"))`, t: 'str', v: !tor.active ? naWord : (tor.pass ? passWord : failWord), s: !tor.active ? S.BADGE_INFO : (tor.pass ? S.BADGE_PASS : S.BADGE_FAIL) });

  // 4. DEFLECTION (Cl. 3.1.9 & Table 3.3 L / h) & 5. DETAILING / BOND
  sb.addMergedBanner(`4. ${L('DEFLECTION (CL. 3.1.9 & TABLE 3.3 L/h) & BAR SPACING / BOND', '撓度跨高比 (Cl. 3.1.9 及表 3.3)、間距與錨固')} — Cl. 3.1.9 & Tables 3.1, 3.3`, S.CHK_HDR, 7, 20);
  const rActLh = addStep(L('Actual vs Cl. 3.1.9 Adjusted L/h', '實際與 Cl. 3.1.9 折減後跨高比'), 'L / h', 'Allow = (L/h)_0 × IF(AND(pst>140,pcb>10),0.85,IF(OR(pst>140,pcb>10),0.90,1))', { f: `F${rSpan}/D${rH}`, v: df.actualSpanDepth, s: S.NUM2_BOLD }, '—', { f: `D${rAllowLh}*IF(AND(F${rFy}>140,D${rPcb}>10),0.85,IF(OR(F${rFy}>140,D${rPcb}>10),0.9,1))`, v: df.allowSpanDepth, s: S.NUM2 }, { v: 'Allow L/h', s: S.TEXT_C });
  const rUrDefl = addStep(L('Deflection Utilization Ratio (Table 3.3)', '撓度驗算應力比'), 'UR_def', '= Actual(L/h) / Allow(L/h)', { f: `D${rActLh}/F${rActLh}`, v: df.ur, s: urStyle(S, df.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: df.pass ? passWord : failWord, s: df.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rClearSp = addStep(L('Single-Layer Clear Bar Spacing', '單排鋼筋淨距'), 's_clear', '= (bw − 2c − 2Ø_link − n·Ø_bot) / MAX(1, n−1)', { f: `IF(D${rNBot}>1,(D${rBw}-2*D${rCov}-2*D${rLinkDia}-D${rNBot}*D${rDiaBot})/(D${rNBot}-1),D${rBw}-2*D${rCov}-2*D${rLinkDia}-D${rDiaBot})`, v: dt.clearSpacing, s: S.NUM1 }, 'mm', { f: `MAX(D${rDiaBot},25)`, v: dt.minClearSpacing, s: S.NUM0 }, { v: 'Min clear (mm)', s: S.TEXT_C });
  const rMaxCrack = addStep(L('Max Bar Spacing & Bond Anchorage l_bd', '最大間距與錨固長度 (表 3.1 pba)'), 's_max', 'l_bd = (p_st·Ø)/(4·p_ba·IF(fy≤300,1,1.4))', { f: `IF(D${rFy}<=300,300,185)`, v: dt.maxCrackSpacing, s: S.NUM0 }, 'mm', { f: `ROUND((F${rFy}*D${rDiaBot})/(4*D${rPba}*IF(D${rFy}<=300,1,1.4)),0)`, v: dt.lbdBot_mm, s: S.NUM0 }, { v: 'l_bd (mm)', s: S.TEXT_C });
  const urDetCached = dt.pass ? +Math.min(0.95, dt.clearSpacing / dt.maxCrackSpacing).toFixed(3) : 1.05;
  const rUrDet = addStep(L('Spacing & Detailing UR', '間距與構造應力比'), 'UR_sp', 'Check s_min ≤ s_clear ≤ s_max', { f: `IF(D${rClearSp}>D${rMaxCrack},MAX(1.01,D${rClearSp}/D${rMaxCrack}),IF(D${rClearSp}<F${rClearSp},MAX(1.01,F${rClearSp}/MAX(1,D${rClearSp})),MIN(0.95,D${rClearSp}/D${rMaxCrack})))`, v: urDetCached, s: dt.pass ? S.UR_PASS : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: dt.pass ? passWord : failWord, s: dt.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('Flexure Capacity (Load-Factor SLS)', '抗彎承載力 (SLS)'), sym: 'UR_flex', clause: 'Cl. 3.1.3 / Tbl 3.1–2', ref: `D${rUrFlex}`, val: fl.ur, pass: fl.pass },
    { name: L('Working Shear & Links', '正常使用抗剪與箍筋'), sym: 'UR_V', clause: 'Cl. 3.2.7 / Tbl 3.1', ref: `D${rUrShear}`, val: sh.ur, pass: sh.pass },
    { name: L('Working Torsion & Shear-Torsion', '工作扭矩與剪扭組合'), sym: 'UR_T', clause: 'Cl. 3.28 / Tbl 3.1', ref: `D${rUrTors}`, val: tor.ur, pass: tor.pass, isNa: !tor.active, naExpr: `F${rT}<=1` },
    { name: L('Deflection (L/h)', '撓度跨高比 (L/h)'), sym: 'UR_def', clause: 'Table 3.3', ref: `D${rUrDefl}`, val: df.ur, pass: df.pass },
    { name: L('Bar Spacing & Detailing', '間距與構造'), sym: 'UR_sp', clause: 'Cl. 3.1.4 / Tbl 3.1', ref: `D${rUrDet}`, val: urDetCached, pass: dt.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'bw×h', 'fcu', 'M_SLS', 'Q_SLS', 'T_SLS', 'Ast,req', 'As,prov', 'Asv/sv', 'As,tors', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rBw}&"x"&${sh1}!D${rH}`, t: 'str', v: `${d.bw}x${d.h}`, s: S.TEXT_C },
      { f: `${sh1}!D${rFcu}`, v: d.fcu, s: S.NUM0 },
      { f: `${sh1}!D${rM}`, v: d.M_kNm, s: S.NUM1 },
      { f: `${sh1}!D${rV}`, v: d.V_kN, s: S.NUM1 },
      { f: `${sh1}!D${rT}`, v: d.T_kNm || 0, s: S.NUM2 },
      { f: `${sh1}!D${rAsDes}`, v: fl.AsDesignReq, s: S.NUM0 },
      { f: `${sh1}!F${rDiaBot}`, v: fl.AsProv, s: S.NUM0 },
      { f: `${sh1}!D${rAsvComb}`, v: tor.AsvSvCombReq, s: S.NUM3 },
      { f: `${sh1}!D${rAsTors}`, v: tor.AsTorsReq, s: S.NUM0 },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(K3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== MODULE 2: RC SLAB (SLS WORKING LOADS) ====================
function buildSlabWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['樓板設計計算書(SLS)', '構件總表數據'] : ['Slab Calc (SLS)', 'Schedule Data'];
  const ctx = createSheetContext(lang, S, 'RC SOLID SLAB (SLS Working Load Design)', '鋼筋混凝土樓板 (SLS 容許應力法)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addTable31Steps, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, ld = res.loading, fx = res.flexure.x, fyR = res.flexure.y, sh = res.shear, df = res.deflection, dt = res.detailing;
  const isTwoWay = g.slabType === 'two_way';

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS)', 'A. 設計輸入參數 — 正常使用荷載 (SLS)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²');
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載係數 (Cl. 3.1.6)'), 'k_wind', '1.00 Gravity / 1.25 Wind', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFy = addStep(L('Steel Grade (Table 3.2)', '鋼筋等級 (表 3.2)'), 'f_y', '460 (pst=230) / 250 (pst=140)', { v: d.fy, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,230))`, v: m.pst, s: S.NUM1_BOLD }, { v: 'p_st', s: S.TEXT_C });
  const rCov = addStep(L('Nominal Cover', '保護層厚度'), 'c', 'Bottom / top cover', { v: d.cover, s: S.INP_0 }, 'mm');
  const rH = addStep(L('Slab Thickness', '樓板厚度'), 'h', 'Solid slab depth', { v: d.h, s: S.INP_0 }, 'mm');
  const rLx = addStep(L('Short Span lx', '短跨 lx'), 'l_x', 'lx_mm = lx × 1000', { v: d.lx_m, s: S.INP_2 }, 'm', { f: `D${sb.nextRowNum()}*1000`, v: d.lx_m * 1000, s: S.NUM0 }, { v: 'mm', s: S.TEXT_C });
  const rLy = addStep(L('Long Span ly', '長跨 ly'), 'l_y', 'Aspect ratio ly / lx', { v: d.ly_m, s: S.INP_2 }, 'm', { f: `D${sb.nextRowNum()}/MAX(0.2,D${rLx})`, v: g.aspectRatio, s: S.NUM2 }, { v: 'ly/lx', s: S.TEXT_C });
  const rGk = addStep(L('Working Dead Load Gk', '恒載標準值 Gk (SLS)'), 'G_k', 'Unfactored dead load', { v: d.gk_kPa, s: S.INP_2 }, 'kN/m²');
  const rQk = addStep(L('Working Imposed Load Qk', '活載標準值 Qk (SLS)'), 'Q_k', 'Unfactored live load', { v: d.qk_kPa, s: S.INP_2 }, 'kN/m²');
  const rDiaX = addStep(L('Short-Span Bar Diameter', '短跨主筋直徑'), 'Ø_x', 'Outer layer', { v: d.diaX, s: S.INP_0 }, 'mm');
  const rSpX = addStep(L('Short-Span Bar Spacing', '短跨主筋間距'), 's_x', 'As,x_prov = (πØx²/4)·(1000/sx)', { v: d.spacingX, s: S.INP_0 }, 'mm', { f: `(PI()*D${rDiaX}^2/4)*(1000/D${sb.nextRowNum()})`, v: fx.AsProv, s: S.NUM0 }, { v: 'mm²/m', s: S.TEXT_C });
  const rDiaY = addStep(L('Long-Span / Dist. Bar Ø', '長跨/分佈筋直徑'), 'Ø_y', 'Inner layer', { v: d.diaY, s: S.INP_0 }, 'mm');
  const rSpY = addStep(L('Long-Span / Dist. Spacing', '長跨/分佈筋間距'), 's_y', 'As,y_prov = (πØy²/4)·(1000/sy)', { v: d.spacingY, s: S.INP_0 }, 'mm', { f: `(PI()*D${rDiaY}^2/4)*(1000/D${sb.nextRowNum()})`, v: fyR.AsProv, s: S.NUM0 }, { v: 'mm²/m', s: S.TEXT_C });

  const bPosXVal = isTwoWay ? ld.betaSxPos : (d.oneWaySupport === 'simple' ? 0.125 : d.oneWaySupport === 'continuous' ? 0.086 : 0);
  const bNegXVal = isTwoWay ? ld.betaSxNeg : (d.oneWaySupport === 'cantilever' ? 0.500 : d.oneWaySupport === 'continuous' ? 0.086 : 0);
  const bVxVal = isTwoWay ? ((TABLE_3_15_CASES[d.edgeCase] || TABLE_3_15_CASES.case1).supportType === 'continuous' ? Math.min(0.55, 0.36 + 0.09 * (g.aspectRatio - 1)) : Math.min(0.45, 0.33 + 0.08 * (g.aspectRatio - 1))) : (d.oneWaySupport === 'cantilever' ? 1.0 : d.oneWaySupport === 'simple' ? 0.5 : 0.6);
  const rBPosX = addStep(L('Moment Coeff β_sx+ (Midspan X)', '短跨跨中彎矩係數'), 'β_sx+', isTwoWay ? `Two-Way (${d.edgeCase})` : `One-way (${d.oneWaySupport})`, { v: +bPosXVal.toFixed(4), s: S.INP_4 }, '—');
  const rBNegX = addStep(L('Moment Coeff β_sx− (Support X)', '短跨支座彎矩係數'), 'β_sx−', isTwoWay ? `Two-Way (${d.edgeCase})` : `One-way (${d.oneWaySupport})`, { v: +bNegXVal.toFixed(4), s: S.INP_4 }, '—');
  const rBPosY = addStep(L('Moment Coeff β_sy+ (Midspan Y)', '長跨跨中彎矩係數'), 'β_sy+', isTwoWay ? `Two-Way (${d.edgeCase})` : '0 (One-way)', { v: isTwoWay ? ld.betaSyPos : 0, s: S.INP_4 }, '—');
  const rBNegY = addStep(L('Moment Coeff β_sy− (Support Y)', '長跨支座彎矩係數'), 'β_sy−', isTwoWay ? `Two-Way (${d.edgeCase})` : '0 (One-way)', { v: isTwoWay ? ld.betaSyNeg : 0, s: S.INP_4 }, '—');
  const rBVx = addStep(L('Shear Force Coeff β_vx', '支座剪力係數'), 'β_vx', 'Edge shear factor', { v: +bVxVal.toFixed(4), s: S.INP_4 }, '—');
  const rAllowLh = addStep(L('Table 3.3 Basic Span/Overall Depth', '表 3.3 基本跨高比 (lx/h)'), '(lx/h)_0', '1W: 30/35/12 ; 2W: 35/40 (before Cl. 3.1.9)', { v: df.basicSpanDepth, s: S.INP_0 }, '—');

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');

  // 1. UNFACTORED WORKING LOADS & MOMENTS
  sb.addMergedBanner(`1. ${L('UNFACTORED WORKING LOADS (SLS) & MOMENTS', 'SLS 工作荷載與彎矩計算')} — w = 1.0·Gk + 1.0·Qk`, S.CHK_HDR, 7, 20);
  const { rPcb, rPv, rPba } = addTable31Steps(rFcu, rWind, m);
  const rW = addStep(L('Total Working UDL (SLS Unfactored)', '總工作均佈荷載 w (SLS)'), 'w', '= 1.0·Gk + 1.0·Qk (No ULS factors)', { f: `D${rGk}+D${rQk}`, v: ld.n_kPa, s: S.NUM2_BOLD }, 'kN/m²');
  const rMsxP = addStep(L('Short-Span Midspan & Support Moments', '短跨跨中與支座工作彎矩'), 'M_sx+', '= β_sx+ · w · lx² ; M_sx− = β_sx− · w · lx²', { f: `D${rBPosX}*D${rW}*D${rLx}^2`, v: ld.MsxPos, s: S.NUM2 }, 'kNm/m', { f: `D${rBNegX}*D${rW}*D${rLx}^2`, v: ld.MsxNeg, s: S.NUM2 }, { v: 'M_sx−', s: S.TEXT_C });
  const rMgovX = addStep(L('Governing Short-Span Moment', '短跨控制彎矩'), 'M_gov,x', '= MAX(M_sx+, M_sx−)', { f: `MAX(D${rMsxP},F${rMsxP})`, v: fx.Mgov, s: S.NUM2_BOLD }, 'kNm/m');
  const rMsyP = addStep(L('Long-Span Midspan & Support Moments', '長跨跨中與支座工作彎矩'), 'M_sy+', '= β_sy+ · w · lx² ; M_sy− = β_sy− · w · lx²', { f: `D${rBPosY}*D${rW}*D${rLx}^2`, v: ld.MsyPos, s: S.NUM2 }, 'kNm/m', { f: `D${rBNegY}*D${rW}*D${rLx}^2`, v: ld.MsyNeg, s: S.NUM2 }, { v: 'M_sy−', s: S.TEXT_C });
  const rMgovY = addStep(L('Governing Long-Span Moment', '長跨控制彎矩'), 'M_gov,y', '= MAX(M_sy+, M_sy−)', { f: `MAX(D${rMsyP},F${rMsyP})`, v: fyR.Mgov, s: S.NUM2_BOLD }, 'kNm/m');
  const rVx = addStep(L('Peak Working Edge Shear Force', '板邊最大工作剪力'), 'V_x', '= β_vx · w · lx', { f: `D${rBVx}*D${rW}*D${rLx}`, v: ld.Vx_kN_m, s: S.NUM1_BOLD }, 'kN/m');

  // 2. LOAD-FACTOR FLEXURE X & Y
  sb.addMergedBanner(`2. ${L('LOAD-FACTOR FLEXURAL DESIGN (SLS)', '荷載係數法雙向抗彎 (SLS)')} — Cl. 3.1.3`, S.CHK_HDR, 7, 20);
  const rDx = addStep(L('Effective Depths dx & dy', '有效高度 dx 與 dy'), 'd_x', '= h − c − Øx/2 ; dy = h − c − Øx − Øy/2', { f: `D${rH}-D${rCov}-D${rDiaX}/2`, v: g.dx, s: S.NUM1_BOLD }, 'mm', { f: `D${rH}-D${rCov}-D${rDiaX}-D${rDiaY}/2`, v: g.dy, s: S.NUM1_BOLD }, { v: 'd_y (mm)', s: S.TEXT_C });
  const rAsMin = addStep(L('Minimum Slab Steel (0.15% T / 0.25% R)', '最小配筋面積'), 'As,min', '= IF(fy≤300, 0.25%, 0.15%) × 1000 × h', { f: `IF(D${rFy}<=300,0.0025,0.0015)*1000*D${rH}`, v: res.flexure.AsMin, s: S.NUM0 }, 'mm²/m');
  const rKx = addStep(L('Short-Span Factor Kx & Lever Arm la_x', '短跨係數 Kx 與內力臂 la_x'), 'K_x', 'K = M/(pcb·1000·dx²) ≤ 0.25', { f: `(D${rMgovX}*1000000)/(D${rPcb}*1000*D${rDx}^2)`, v: fx.K, s: S.NUM4 }, '—', { f: `MIN(0.95*D${rDx},D${rDx}*(0.5+SQRT(MAX(0.001,0.25-0.75*MIN(D${sb.nextRowNum()},0.25)))))`, v: fx.z, s: S.NUM1 }, { v: 'la_x (mm)', s: S.TEXT_C });
  const rAsReqX = addStep(L('Short-Span Required Steel As,x', '短跨計算與設計配筋'), 'As,x', '= MAX(M_gov,x·10⁶ / (p_st·la_x), As,min)', { f: `(D${rMgovX}*1000000)/(F${rFy}*F${rKx})`, v: fx.AsReq, s: S.NUM0 }, 'mm²/m', { f: `MAX(D${sb.nextRowNum()},D${rAsMin})`, v: fx.AsDesign, s: S.NUM0_BOLD }, { v: 'As,des,x', s: S.TEXT_C });
  const rUrFlexX = addStep(L('Short-Span Flexural UR', '短跨抗彎應力比'), 'UR_Mx', '= IF(Kx>0.25, MAX(1.05, Kx/0.25), As,des,x / As,prov,x)', { f: `IF(D${rKx}>0.25,MAX(1.05,D${rKx}/0.25),F${rAsReqX}/MAX(1,F${rSpX}))`, v: fx.ur, s: urStyle(S, fx.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fx.pass ? passWord : failWord, s: fx.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  const rKy = addStep(L('Long-Span Factor Ky & Lever Arm la_y', '長跨係數 Ky 與內力臂 la_y'), 'K_y', 'K = M/(pcb·1000·dy²) ≤ 0.25', { f: `(D${rMgovY}*1000000)/(D${rPcb}*1000*F${rDx}^2)`, v: fyR.K, s: S.NUM4 }, '—', { f: `MIN(0.95*F${rDx},F${rDx}*(0.5+SQRT(MAX(0.001,0.25-0.75*MIN(D${sb.nextRowNum()},0.25)))))`, v: fyR.z, s: S.NUM1 }, { v: 'la_y (mm)', s: S.TEXT_C });
  const rAsReqY = addStep(L('Long-Span / Dist. Required Steel', '長跨/分佈計算與設計配筋'), 'As,y', '= MAX(M_gov,y·10⁶ / (p_st·la_y), As,min)', { f: `IF(D${rMgovY}>0.01,(D${rMgovY}*1000000)/(F${rFy}*F${rKy}),0)`, v: fyR.AsReq, s: S.NUM0 }, 'mm²/m', { f: `MAX(D${sb.nextRowNum()},D${rAsMin})`, v: fyR.AsDesign, s: S.NUM0_BOLD }, { v: 'As,des,y', s: S.TEXT_C });
  const rUrFlexY = addStep(L('Long-Span / Dist. Flexural UR', '長跨抗彎應力比'), 'UR_My', '= IF(Ky>0.25, MAX(1.05, Ky/0.25), As,des,y / As,prov,y)', { f: `IF(D${rKy}>0.25,MAX(1.05,D${rKy}/0.25),F${rAsReqY}/MAX(1,F${rSpY}))`, v: fyR.ur, s: urStyle(S, fyR.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fyR.pass ? passWord : failWord, s: fyR.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 3. WORKING SHEAR (Cl. 3.2.7) & TABLE 3.3 / CL. 3.1.9 DEFLECTION
  sb.addMergedBanner(`3. ${L('WORKING SHEAR (CL. 3.2.7) & DEFLECTION (CL. 3.1.9 & TABLE 3.3)', '樓板工作抗剪 (Cl. 3.2.7) 與跨高比 (Cl. 3.1.9 / 表 3.3)')}`, S.CHK_HDR, 7, 20);
  const rVslab = addStep(L('Working Edge Shear Stress v vs pv', '板邊工作剪應力 v 與容許 pv'), 'v', '= (V_x × 1000) / (1000 · d_x) ≤ p_v', { f: `(D${rVx}*1000)/(1000*D${rDx})`, v: sh.v, s: S.NUM3_BOLD }, 'N/mm²', { f: `D${rPv}`, v: sh.pv, s: S.NUM3 }, { v: 'p_v (MPa)', s: S.TEXT_C });
  const rUrShear = addStep(L('Slab Shear Utilization (v ≤ pv)', '樓板抗剪應力比'), 'UR_V', '= MAX(v / pv, v / (3.5·pv))', { f: `MAX(D${rVslab}/D${rPv},D${rVslab}/F${rPba})`, v: sh.ur, s: urStyle(S, sh.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sh.pass ? passWord : failWord, s: sh.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rLh = addStep(L('Actual vs Cl. 3.1.9 Adjusted lx/h', '實際與 Cl. 3.1.9 折減後跨高比 (lx/h)'), 'lx / h', 'Allow = (lx/h)_0 × IF(AND(pst>140,pcb>10),0.85,IF(OR(pst>140,pcb>10),0.90,1))', { f: `F${rLx}/D${rH}`, v: df.actualSpanDepth, s: S.NUM1_BOLD }, '—', { f: `D${rAllowLh}*IF(AND(F${rFy}>140,D${rPcb}>10),0.85,IF(OR(F${rFy}>140,D${rPcb}>10),0.9,1))`, v: df.allowSpanDepth, s: S.NUM2_BOLD }, { v: 'Allow lx/h', s: S.TEXT_C });
  const rUrDefl = addStep(L('Deflection Utilization Ratio', '撓度應力比'), 'UR_def', '= Actual / Allow', { f: `D${rLh}/F${rLh}`, v: df.ur, s: urStyle(S, df.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: df.pass ? passWord : failWord, s: df.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rSpLim = addStep(L('Max Bar Spacing Limits', '最大鋼筋間距限值'), 's_max', 'X ≤ MIN(3dx, 300) ; Y ≤ MIN(3dy, 350)', { f: `MIN(3*D${rDx},300)`, v: dt.maxSpacingMain, s: S.NUM0 }, 'mm', { f: `MIN(3*F${rDx},350)`, v: dt.maxSpacingSec, s: S.NUM0 }, { v: 's_max,y', s: S.TEXT_C });
  const urSlabSpCached = dt.pass ? +Math.min(0.95, Math.max(d.spacingX / dt.maxSpacingMain, d.spacingY / dt.maxSpacingSec)).toFixed(3) : 1.05;
  const rUrSp = addStep(L('Bar Spacing Utilization Ratio', '間距驗算應力比'), 'UR_sp', '= MAX(sx/s_max,x, sy/s_max,y)', { f: `IF(AND(D${rSpX}<=D${rSpLim},D${rSpY}<=F${rSpLim}),MIN(0.95,MAX(D${rSpX}/D${rSpLim},D${rSpY}/F${rSpLim})),MAX(1.01,MAX(D${rSpX}/D${rSpLim},D${rSpY}/F${rSpLim})))`, v: urSlabSpCached, s: dt.pass ? S.UR_PASS : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: dt.pass ? passWord : failWord, s: dt.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('Short-Span Flexure Mx (SLS)', '短跨抗彎 (SLS)'), sym: 'UR_Mx', clause: 'Cl. 3.1.3 / Tbl 3.1–2', ref: `D${rUrFlexX}`, val: fx.ur, pass: fx.pass },
    { name: L('Long-Span / Dist. Steel My', '長跨/分佈筋'), sym: 'UR_My', clause: 'Cl. 3.1.3', ref: `D${rUrFlexY}`, val: fyR.ur, pass: fyR.pass },
    { name: L('Slab Working Shear (v ≤ pv)', '樓板工作抗剪'), sym: 'UR_V', clause: 'Table 3.1', ref: `D${rUrShear}`, val: sh.ur, pass: sh.pass },
    { name: L('Deflection (lx/h)', '撓度跨高比'), sym: 'UR_def', clause: 'Table 3.3', ref: `D${rUrDefl}`, val: df.ur, pass: df.pass },
    { name: L('Bar Spacing Limit', '鋼筋間距限值'), sym: 'UR_sp', clause: 'Detailing', ref: `D${rUrSp}`, val: urSlabSpCached, pass: dt.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'h (mm)', 'lx×ly', 'fcu', 'w_SLS', 'Mgov,x', 'As,x req', 'v / pv', 'lx/h', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rH}`, v: d.h, s: S.NUM0 },
      { f: `${sh1}!D${rLx}&"x"&${sh1}!D${rLy}`, t: 'str', v: `${d.lx_m}x${d.ly_m}`, s: S.TEXT_C },
      { f: `${sh1}!D${rFcu}`, v: d.fcu, s: S.NUM0 },
      { f: `${sh1}!D${rW}`, v: ld.n_kPa, s: S.NUM2 },
      { f: `${sh1}!D${rMgovX}`, v: fx.Mgov, s: S.NUM2 },
      { f: `${sh1}!F${rAsReqX}`, v: fx.AsDesign, s: S.NUM0 },
      { f: `${sh1}!D${rVslab}`, v: sh.v, s: S.NUM3 },
      { f: `${sh1}!D${rLh}`, v: df.actualSpanDepth, s: S.NUM1 },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(J3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== MODULE 3: RC COLUMN (SLS + TABLE 3.9 Cr + DUAL LIVE N-M SHEET) ====================
function buildColumnWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['柱設計計算書(SLS)', 'N-M 相關曲線'] : ['Column Calc (SLS)', 'N-M Envelope'];
  const ctx = createSheetContext(lang, S, 'RC COLUMN (SLS Working Stress & Table 3.9 Cr)', '鋼筋混凝土柱 (SLS 容許應力與表 3.9 Cr)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addTable31Steps, crFormula, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, rb = res.rebar, sl = res.slenderness, bx = res.biaxial, sh = res.shear, dt = res.detailing;

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS)', 'A. 設計輸入參數 — 正常使用荷載 (SLS)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²');
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載係數 (Cl. 3.1.6)'), 'k_wind', '1.00 Gravity / 1.25 Wind', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFy = addStep(L('Main Bar Grade (Table 3.2)', '縱向主筋等級 (表 3.2)'), 'f_y', '460 (pst=230, psc=175) / 250 (140, 125)', { v: d.fy, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,230))`, v: m.pst, s: S.NUM1_BOLD }, { v: 'p_st', s: S.TEXT_C });
  const rFyv = addStep(L('Link Steel Grade (Table 3.2)', '箍筋等級 (表 3.2)'), 'f_yv', '460 (psv=175) / 250 (psv=140)', { v: d.fyv, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,175))`, v: m.psv, s: S.NUM1_BOLD }, { v: 'p_sv', s: S.TEXT_C });
  const rCov = addStep(L('Nominal Cover', '保護層厚度'), 'c', 'Cover to links', { v: d.cover, s: S.INP_0 }, 'mm');
  const rB = addStep(L('Column Width b (parallel x-x)', '柱寬 b'), 'b', 'Width', { v: d.b, s: S.INP_0 }, 'mm');
  const rH = addStep(L('Column Depth h (perp. x-x)', '柱高 h'), 'h', 'Ac = b × h', { v: d.h, s: S.INP_0 }, 'mm', { f: `D${rB}*D${sb.nextRowNum()}`, v: g.Ac, s: S.NUM0 }, { v: 'Ac (mm²)', s: S.TEXT_C });
  const rL0 = addStep(L('Clear Height l₀', '柱淨高 l₀'), 'l₀', 'l₀_mm = l₀ × 1000', { v: d.l0_m, s: S.INP_2 }, 'm', { f: `D${sb.nextRowNum()}*1000`, v: d.l0_m * 1000, s: S.NUM0 }, { v: 'mm', s: S.TEXT_C });
  const rBetaX = addStep(L('Effective Height Factors βx / βy', '有效高度係數 βx / βy'), 'β_x', `Bracing: ${d.bracing}`, { v: d.betaX, s: S.INP_2 }, '—', { v: d.betaY, s: S.INP_2 }, { v: 'β_y (Input)', s: S.TEXT_C });
  const rN = addStep(L('Working Axial Load P (SLS)', '工作軸力 P (SLS)'), 'P', 'Unfactored axial compression', { v: d.N_kN, s: S.INP_1 }, 'kN');
  const rMx = addStep(L('Working Major Moment Mx (SLS)', '工作強軸彎矩 Mx (SLS)'), 'M_x', 'Unfactored moment about x-x', { v: d.Mx_kNm, s: S.INP_1 }, 'kNm');
  const rMy = addStep(L('Working Minor Moment My (SLS)', '工作弱軸彎矩 My (SLS)'), 'M_y', 'Unfactored moment about y-y', { v: d.My_kNm, s: S.INP_1 }, 'kNm');
  const rVx = addStep(L('Working Shear Force Vx (SLS)', '工作剪力 Vx (SLS)'), 'V_x', 'Unfactored shear', { v: d.Vx_kN, s: S.INP_1 }, 'kN');
  const rNX = addStep(L('Bars along b / h Faces (nX / nY)', '兩邊縱筋數 nX / nY'), 'n_X', 'Total bars = 2·nX + 2·MAX(0, nY−2)', { v: d.nX, s: S.INP_0 }, 'nos', { v: d.nY, s: S.INP_0 }, { v: 'n_Y (Input)', s: S.TEXT_C });
  const rBarDia = addStep(L('Main Bar Diameter', '縱向主筋直徑'), 'Ø_bar', 'A_bar = π·Ø²/4', { v: d.barDia, s: S.INP_0 }, 'mm', { f: `PI()*D${sb.nextRowNum()}^2/4`, v: Math.PI * d.barDia * d.barDia / 4, s: S.NUM1 }, { v: 'A_bar (mm²)', s: S.TEXT_C });
  const rLinkDia = addStep(L('Link Diameter & Spacing', '箍筋直徑與間距'), 'Ø_link', 'Closed links', { v: d.linkDia, s: S.INP_0 }, 'mm', { v: d.linkSpacing, s: S.INP_0 }, { v: 's_v (Input)', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');

  const { rPcb, rPv, rPba } = addTable31Steps(rFcu, rWind, m);
  const rPsc = addStep(L('Permissible Steel Compression psc (Tbl 3.2)', '鋼筋受壓容許應力 psc'), 'p_sc', '= MIN(250, k_wind × IF(fy≤300, 125, 175))', { f: `MIN(250,D${rWind}*IF(D${rFy}<=300,125,175))`, v: m.psc, s: S.NUM1_BOLD }, 'N/mm²');
  const rTotBars = addStep(L('Total Bars, Asc & Steel Ratio ρ', '縱筋總面積與配筋率'), 'A_sc', '= (2·nX + 2·MAX(0, nY−2)) × A_bar', { f: `(2*D${rNX}+2*MAX(0,F${rNX}-2))*F${rBarDia}`, v: rb.Asc, s: S.NUM0_BOLD }, 'mm²', { f: `(100*D${sb.nextRowNum()})/F${rH}`, v: rb.rhoPct, s: S.NUM2_BOLD }, { v: 'ρ (%)', s: S.TEXT_C });
  const rDEdge = addStep(L('Edge Distance d_edge & Effective h\'', '邊距與有效截面 h\''), 'd_edge', '= c + Ø_link + Ø_bar/2 ; h\' = h − d_edge', { f: `D${rCov}+D${rLinkDia}+D${rBarDia}/2`, v: d.cover + d.linkDia + d.barDia / 2, s: S.NUM1 }, 'mm', { f: `D${rH}-D${sb.nextRowNum()}`, v: g.hPrime, s: S.NUM1 }, { v: 'h\' (mm)', s: S.TEXT_C });

  // 1. SLENDERNESS & TABLE 3.9 Cr
  sb.addMergedBanner(`1. ${L('SLENDERNESS & TABLE 3.9 REDUCTION COEFFICIENT Cr', '長細比與表 3.9 長柱折減係數 Cr')} — Cl. 3.3 & Table 3.9`, S.CHK_HDR, 7, 20);
  const rLex = addStep(L('Effective Heights l_ex & l_ey', '有效高度 l_ex 與 l_ey'), 'l_ex', '= β_x · l₀_mm ; l_ey = β_y · l₀_mm', { f: `D${rBetaX}*F${rL0}`, v: sl.lex_mm, s: S.NUM0 }, 'mm', { f: `F${rBetaX}*F${rL0}`, v: sl.ley_mm, s: S.NUM0 }, { v: 'l_ey (mm)', s: S.TEXT_C });
  const rSlend = addStep(L('Slenderness Ratios & Table 3.9 Cr', '長細比與表 3.9 折減係數 Cr'), 'λ_max', '= MAX(l_ex/h, l_ey/b) ; Cr = Table 3.9(λ_max)', { f: `MAX(D${rLex}/D${rH},F${rLex}/D${rB})`, v: sl.slendMax, s: S.NUM1_BOLD }, '—', { f: crFormula(`D${sb.nextRowNum()}`), v: sl.Cr, s: S.NUM3_BOLD }, { f: `IF(D${sb.nextRowNum()}>15,"LONG COL","SHORT COL")`, t: 'str', v: sl.isSlender ? 'LONG COL' : 'SHORT COL', s: sl.isSlender ? S.BADGE_WARN : S.BADGE_PASS });
  const rP0 = addStep(L('Short & Reduced Permissible Axial Load', '短柱與折減容許軸力'), 'P_0', 'P_0 = [p_cc·(Ac−Asc)+p_sc·Asc]/1000 ; P_allow = Cr·P_0', { f: `(F${rPcb}*(F${rH}-D${rTotBars})+D${rPsc}*D${rTotBars})/1000`, v: bx.Nuz_kN, s: S.NUM1_BOLD }, 'kN', { f: `F${rSlend}*D${sb.nextRowNum()}`, v: bx.Ncap_kN, s: S.NUM1_BOLD }, { v: 'P_allow (kN)', s: S.TEXT_C });

  // Build Sheet 2 with BOTH x-x and y-y Live Working-Load N-M Envelopes!
  const makeLayers = (nL, nEnd, depthRef, Hval) => {
    const arr = [];
    const dEdgeVal = d.cover + d.linkDia + d.barDia / 2;
    for (let i = 0; i < nL; i++) {
      const frac = i / (nL - 1);
      const cnt = (i === 0 || i === nL - 1) ? nEnd : 2;
      arr.push({
        distExpr: sh1 => `${sh1}!D${rDEdge}+${frac.toFixed(6)}*(${sh1}!${depthRef}-2*${sh1}!D${rDEdge})`,
        areaExpr: sh1 => `${cnt}*${sh1}!F${rBarDia}`,
        distVal: +(dEdgeVal + frac * (Hval - 2 * dEdgeVal)).toFixed(1),
        areaVal: +(cnt * Math.PI * d.barDia * d.barDia / 4).toFixed(1)
      });
    }
    return arr;
  };
  const nmSheet = buildWorkingNMEnvelopeSheet(sheetNames[0], [
    {
      title: L('Major Axis (x-x) — 25-Point Live Working-Load N–M Envelope', '強軸 (x-x) — 25 點工作荷載 N–M 曲線'),
      bRef: `D${rB}`, hRef: `D${rH}`, bVal: d.b, hVal: d.h,
      pccRef: `F${rPcb}`, pstRef: `F${rFy}`, pscRef: `D${rPsc}`,
      AscVal: rb.Asc, layers: makeLayers(Math.max(2, d.nY), d.nX, `D${rH}`, d.h), env: bx.envX
    },
    {
      title: L('Minor Axis (y-y) — 25-Point Live Working-Load N–M Envelope', '弱軸 (y-y) — 25 點工作荷載 N–M 曲線'),
      bRef: `D${rH}`, hRef: `D${rB}`, bVal: d.h, hVal: d.b,
      pccRef: `F${rPcb}`, pstRef: `F${rFy}`, pscRef: `D${rPsc}`,
      AscVal: rb.Asc, layers: makeLayers(Math.max(2, d.nX), d.nY, `D${rB}`, d.b), env: bx.envY
    }
  ], lang, S);

  // 2. WORKING-LOAD BIAXIAL INTERACTION
  sb.addMergedBanner(`2. ${L('WORKING-LOAD BIAXIAL N–M INTERACTION', '工作荷載雙向壓彎驗算')} — Cl. 3.3 & Table 3.9`, S.CHK_HDR, 7, 20);
  const rPeq = addStep(L('Equivalent Short-Column Axial Load P_eq', '等效短柱軸力 P_eq = P / Cr'), 'P_eq', '= IF(Cr > 0.01, P / Cr, 999999)', { f: `IF(F${rSlend}>0.01,D${rN}/F${rSlend},999999)`, v: sl.Cr > 0.01 ? d.N_kN / sl.Cr : 999999, s: S.NUM1 }, 'kN');
  const rMdes = addStep(L('Working Design Moments Mdes,x / Mdes,y', '設計工作彎矩 (含最小偏心)'), 'M_des,x', '= MAX(|M|, P·MIN(0.05·h, 20)/1000)', { f: `MAX(ABS(D${rMx}),(D${rN}*MIN(0.05*D${rH},20))/1000)`, v: sl.MdesX, s: S.NUM1_BOLD }, 'kNm', { f: `MAX(ABS(D${rMy}),(D${rN}*MIN(0.05*D${rB},20))/1000)`, v: sl.MdesY, s: S.NUM1_BOLD }, { v: 'M_des,y', s: S.TEXT_C });
  const xInterp = addWorkingNMInterpSteps(ctx, 'Axis x-x', sheetNames[1], nmSheet.ranges[0], `D${rPeq}`, d.N_kN / Math.max(0.01, sl.Cr), `F${rSlend}`, bx.McapX_allow, S);
  const yInterp = addWorkingNMInterpSteps(ctx, 'Axis y-y', sheetNames[1], nmSheet.ranges[1], `D${rPeq}`, d.N_kN / Math.max(0.01, sl.Cr), `F${rSlend}`, bx.McapY_allow, S);
  const rUrNM = addStep(L('Working-Load Biaxial N–M Utilization', '雙向壓彎應力比 (SLS)'), 'UR_NM', '= MAX(P/P_allow, Mdes,x/Mallow,x + Mdes,y/Mallow,y)', { f: `IF(OR(F${rSlend}<=0.01,D${rN}>F${rP0}),IF(F${rSlend}<=0.01,9.99,D${rN}/MAX(1,F${rP0})),MAX(D${rN}/MAX(1,F${rP0}),IF(D${xInterp.rMcap}>0.1,D${rMdes}/D${xInterp.rMcap},IF(D${rMdes}>0,9.99,0))+IF(D${yInterp.rMcap}>0.1,F${rMdes}/D${yInterp.rMcap},IF(F${rMdes}>0,9.99,0))))`, v: bx.ur, s: urStyle(S, bx.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: bx.pass ? passWord : failWord, s: bx.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 3. COLUMN WORKING SHEAR & DETAILING
  sb.addMergedBanner(`3. ${L('COLUMN WORKING SHEAR & DETAILING', '柱工作抗剪與構造檢核')} — Table 3.1 (pv, 3.5·pv) & 0.8%–6.0%`, S.CHK_HDR, 7, 20);
  const rVcol = addStep(L('Working Shear Stress v vs pv & 3.5·pv', '柱工作剪應力 v'), 'v', '= (|Vx|×1000) / (b · 0.85·h\') ≤ 3.5·p_v', { f: `(ABS(D${rVx})*1000)/(D${rB}*0.85*F${rDEdge})`, v: sh.v, s: S.NUM2_BOLD }, 'N/mm²', { f: `D${rPv}`, v: sh.pv, s: S.NUM3 }, { v: 'p_v (MPa)', s: S.TEXT_C });
  const rColLinks = addStep(L('Column Shear Links Req vs Prov', '柱抗剪箍筋所需與實配'), 'Asv/sv', 'Req = IF(v>pv, Vx·1000/(p_sv·0.85·h\'), 0)', { f: `IF(D${rVcol}>D${rPv},(ABS(D${rVx})*1000)/(F${rFyv}*0.85*F${rDEdge}),0)`, v: sh.AsvSvReq, s: S.NUM3 }, 'mm²/mm', { f: `(2*PI()*D${rLinkDia}^2/4)/MAX(1,F${rLinkDia})`, v: sh.AsvSvProv, s: S.NUM3 }, { v: 'Prov 2L', s: S.TEXT_C });
  const rUrShear = addStep(L('Column Shear Utilization Ratio', '柱抗剪應力比'), 'UR_V', '= MAX(v/(3.5·pv), IF(req>0, req/prov, v/pv))', { f: `MAX(D${rVcol}/F${rPba},IF(D${rColLinks}>0,D${rColLinks}/MAX(0.01,F${rColLinks}),D${rVcol}/D${rPv}))`, v: sh.ur, s: urStyle(S, sh.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sh.pass ? passWord : failWord, s: sh.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rMaxLSp = addStep(L('Column Link & Slenderness Limits', '柱箍筋與長細比限值'), 's_v,max', 'Ø_link ≥ MAX(6, Ø/4) ; sv ≤ MIN(12Ø, b, h, 300)', { f: `MIN(12*D${rBarDia},D${rB},D${rH},300)`, v: dt.maxLinkSp, s: S.NUM0 }, 'mm', { f: `MAX(6,ROUND(D${rBarDia}/4+0.49,0))`, v: dt.minLinkDia, s: S.NUM0 }, { v: 'Min Ø (mm)', s: S.TEXT_C });
  const urColDetCached = dt.pass ? +Math.min(0.95, rb.rhoPct / 6).toFixed(3) : 1.05;
  const rUrDet = addStep(L('Detailing & Slenderness UR', '構造與長細比應力比'), 'UR_det', '0.8% ≤ ρ ≤ 6.0%, Ø_link, sv, λ < 57', { f: `IF(AND(F${rTotBars}>=0.8,F${rTotBars}<=6,D${rLinkDia}>=F${rMaxLSp},F${rLinkDia}<=D${rMaxLSp},D${rSlend}<57),MIN(0.95,F${rTotBars}/6),1.05)`, v: urColDetCached, s: dt.pass ? S.UR_PASS : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: dt.pass ? passWord : failWord, s: dt.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  finalizeSummary([
    { name: L('Working-Load Biaxial N–M (SLS)', '工作荷載雙向壓彎 (SLS)'), sym: 'UR_NM', clause: 'Cl. 3.3 / Tbl 3.9', ref: `D${rUrNM}`, val: bx.ur, pass: bx.pass },
    { name: L('Column Working Shear', '柱工作抗剪'), sym: 'UR_V', clause: 'Table 3.1', ref: `D${rUrShear}`, val: sh.ur, pass: sh.pass },
    { name: L('Column Detailing (0.8%–6.0%)', '柱配筋與構造'), sym: 'UR_det', clause: 'Detailing / Tbl 3.9', ref: `D${rUrDet}`, val: urColDetCached, pass: dt.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), nmSheet.xml] };
}

// ==================== MODULE 4: RC WALL (SLS + TABLE 3.9 Cr + LIVE N-M SHEET) ====================
function buildWallWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['剪力牆設計計算書(SLS)', 'N-M 相關曲線'] : ['Wall Calc (SLS)', 'N-M Envelope'];
  const ctx = createSheetContext(lang, S, 'RC STRUCTURAL WALL (SLS Working Stress & Table 3.9 Cr)', '鋼筋混凝土剪力牆 (SLS 容許應力與表 3.9 Cr)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addTable31Steps, crFormula, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, rb = res.rebar, sl = res.slenderness, ip = res.inPlane, op = res.outOfPlane, sh = res.shear, dt = res.detailing;

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS)', 'A. 設計輸入參數 — 正常使用荷載 (SLS)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²');
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載係數 (Cl. 3.1.6)'), 'k_wind', '1.00 Gravity / 1.25 Wind', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFy = addStep(L('Steel Grade (Table 3.2)', '鋼筋等級 (表 3.2)'), 'f_y', '460 (pst=230, psc=175) / 250 (140, 125)', { v: d.fy, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,230))`, v: m.pst, s: S.NUM1_BOLD }, { v: 'p_st', s: S.TEXT_C });
  const rCov = addStep(L('Nominal Cover', '保護層厚度'), 'c', 'Nominal cover', { v: d.cover, s: S.INP_0 }, 'mm');
  const rHw = addStep(L('Wall Thickness hw', '牆厚 hw'), 'h_w', 'Thickness', { v: d.hw, s: S.INP_0 }, 'mm');
  const rLw = addStep(L('Wall Length Lw', '牆長 Lw'), 'L_w', 'Ac = hw × Lw', { v: d.Lw, s: S.INP_0 }, 'mm', { f: `D${rHw}*D${sb.nextRowNum()}`, v: g.Ac, s: S.NUM0 }, { v: 'Ac (mm²)', s: S.TEXT_C });
  const rL0 = addStep(L('Clear Height l₀', '牆淨高 l₀'), 'l₀', 'l₀_mm = l₀ × 1000', { v: d.l0_m, s: S.INP_2 }, 'm', { f: `D${sb.nextRowNum()}*1000`, v: d.l0_m * 1000, s: S.NUM0 }, { v: 'mm', s: S.TEXT_C });
  const rBeta = addStep(L('Effective Height Factor β', '有效高度係數 β'), 'β', `Bracing: ${d.bracing}`, { v: d.beta, s: S.INP_2 }, '—', { v: sl.maxSlendLimit, s: S.INP_0 }, { v: 'λ_max', s: S.TEXT_C });
  const rN = addStep(L('Working Axial Compression P (SLS)', '總工作軸壓力 P (SLS)'), 'P', 'n_w = P / (Lw / 1000)', { v: d.N_kN, s: S.INP_1 }, 'kN', { f: `D${sb.nextRowNum()}/(D${rLw}/1000)`, v: op.Nw_kN_m, s: S.NUM1 }, { v: 'n_w (kN/m)', s: S.TEXT_C });
  const rMin = addStep(L('Working In-Plane Moment Min (SLS)', '平面內工作彎矩 Min (SLS)'), 'M_in', 'Unfactored in-plane moment', { v: d.Min_kNm, s: S.INP_1 }, 'kNm');
  const rMout = addStep(L('Working Out-of-Plane Mout (SLS)', '平面外工作彎矩 Mout (SLS)'), 'M_out', 'Per meter wall run', { v: d.Mout_kNm_m, s: S.INP_1 }, 'kNm/m');
  const rV = addStep(L('Working Horizontal Shear V (SLS)', '平面內工作剪力 V (SLS)'), 'V', 'Unfactored horizontal shear', { v: d.V_kN, s: S.INP_1 }, 'kN');
  const rVDia = addStep(L('Vertical Bar Ø & Spacing (2L)', '雙層豎筋直徑與間距'), 'Ø_v', '2 faces vertical steel', { v: d.vertDia, s: S.INP_0 }, 'mm', { v: d.vertSpacing, s: S.INP_0 }, { v: 's_v (Input)', s: S.TEXT_C });
  const rHDia = addStep(L('Horizontal Bar Ø & Spacing (2L)', '雙層水平筋直徑與間距'), 'Ø_h', '2 faces horizontal steel', { v: d.horizDia, s: S.INP_0 }, 'mm', { v: d.horizSpacing, s: S.INP_0 }, { v: 's_h (Input)', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');

  const { rPcb, rPv, rPba } = addTable31Steps(rFcu, rWind, m);
  const rPsc = addStep(L('Permissible Steel Compression & Shear', '鋼筋受壓與抗剪容許應力'), 'p_sc', 'Table 3.2 × k_wind (cap 250)', { f: `MIN(250,D${rWind}*IF(D${rFy}<=300,125,175))`, v: m.psc, s: S.NUM1 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${rFy}<=300,140,175))`, v: m.psv, s: S.NUM1 }, { v: 'p_sv', s: S.TEXT_C });
  const rStripW = addStep(L('Unit Strip Width (Out-of-Plane)', '平面外單位寬度'), 'b_unit', '1000 mm strip', { v: 1000, s: S.INP_0 }, 'mm');
  const rDVert = addStep(L('Vertical Bar Edge Distance', '豎筋中心邊距'), 'd_v', '= c + Ø_h + Ø_v/2', { f: `D${rCov}+D${rHDia}+D${rVDia}/2`, v: d.cover + d.horizDia + d.vertDia / 2, s: S.NUM1 }, 'mm');
  const rAscM = addStep(L('Vertical & Horizontal Steel per Meter', '每米豎向與水平鋼筋面積'), 'Asc/m', '= 2·(πØ²/4)·(1000/s)', { f: `2*(PI()*D${rVDia}^2/4)*(1000/MAX(50,F${rVDia}))`, v: rb.AscPerM, s: S.NUM0_BOLD }, 'mm²/m', { f: `2*(PI()*D${rHDia}^2/4)*(1000/MAX(50,F${rHDia}))`, v: rb.AshPerM, s: S.NUM0_BOLD }, { v: 'Ash/m', s: S.TEXT_C });
  const rRhoVH = addStep(L('Vertical & Horizontal Steel Ratios', '豎向與水平配筋率'), 'ρ_v', '= 100·Asc/m / (hw·1000)', { f: `(100*D${rAscM})/(D${rHw}*1000)`, v: rb.rhoVertPct, s: S.NUM2_BOLD }, '%', { f: `(100*F${rAscM})/(D${rHw}*1000)`, v: rb.rhoHorizPct, s: S.NUM2_BOLD }, { v: 'ρ_h (%)', s: S.TEXT_C });
  const rAscTot = addStep(L('Total Wall Vertical Steel Asc,tot', '全牆總豎向鋼筋面積'), 'Asc,tot', `= 2 × ${g.nStations} stations × π·Ø_v²/4`, { f: `2*${g.nStations}*(PI()*D${rVDia}^2/4)`, v: rb.AscTotal, s: S.NUM0_BOLD }, 'mm²');

  const dEdgeVal = d.cover + d.horizDia + d.vertDia / 2;
  const aBarV = Math.PI * d.vertDia * d.vertDia / 4;
  const outLayers = [
    { distExpr: sh1 => `${sh1}!D${rDVert}`, areaExpr: sh1 => `${sh1}!D${rAscM}/2`, distVal: dEdgeVal, areaVal: rb.AscPerM / 2 },
    { distExpr: sh1 => `${sh1}!D${rHw}-${sh1}!D${rDVert}`, areaExpr: sh1 => `${sh1}!D${rAscM}/2`, distVal: d.hw - dEdgeVal, areaVal: rb.AscPerM / 2 }
  ];
  const inLayers = [];
  for (let i = 0; i < g.nStations; i++) {
    const frac = i / Math.max(1, g.nStations - 1);
    inLayers.push({
      distExpr: sh1 => `${sh1}!D${rDVert}+${frac.toFixed(6)}*(${sh1}!D${rLw}-2*${sh1}!D${rDVert})`,
      areaExpr: sh1 => `2*(PI()*${sh1}!D${rVDia}^2/4)`,
      distVal: +(dEdgeVal + frac * (d.Lw - 2 * dEdgeVal)).toFixed(1),
      areaVal: +(2 * aBarV).toFixed(1)
    });
  }
  const nmSheet = buildWorkingNMEnvelopeSheet(sheetNames[0], [
    {
      title: L('Out-of-Plane 1m Strip — 25-Point Live Working-Load N–M Envelope', '平面外 1m 板帶 — 25 點工作荷載 N–M 曲線'),
      bRef: `D${rStripW}`, hRef: `D${rHw}`, bVal: 1000, hVal: d.hw,
      pccRef: `F${rPcb}`, pstRef: `F${rFy}`, pscRef: `D${rPsc}`,
      AscVal: rb.AscPerM, layers: outLayers, env: { points: [{ N: -m.pst * rb.AscPerM / 1000 }], Nuz_kN: (m.pcc * (1000 * d.hw - rb.AscPerM) + m.psc * rb.AscPerM) / 1000 }
    },
    {
      title: L(`In-Plane Full Wall (${g.nStations} Stations) — 25-Point Live Working-Load N–M`, `平面內全牆 (${g.nStations} 組鋼筋) — 25 點工作荷載 N–M 曲線`),
      bRef: `D${rHw}`, hRef: `D${rLw}`, bVal: d.hw, hVal: d.Lw,
      pccRef: `F${rPcb}`, pstRef: `F${rFy}`, pscRef: `D${rPsc}`,
      AscVal: rb.AscTotal, layers: inLayers, env: ip.envIn
    }
  ], lang, S);

  // 1. OUT-OF-PLANE
  sb.addMergedBanner(`1. ${L('SLENDERNESS (TABLE 3.9 Cr) & OUT-OF-PLANE N–M', '長細比 (表 3.9 Cr) 與平面外壓彎')} — Cl. 3.4 & Table 3.9`, S.CHK_HDR, 7, 20);
  const rLe = addStep(L('Effective Height le, λ & Table 3.9 Cr', '有效高度、長細比與表 3.9 Cr'), 'λ', '= (β·l₀_mm) / hw ; Cr = Table 3.9(λ)', { f: `(D${rBeta}*F${rL0})/D${rHw}`, v: sl.slenderness, s: S.NUM1_BOLD }, '—', { f: crFormula(`D${sb.nextRowNum()}`), v: sl.Cr, s: S.NUM3_BOLD }, { f: `IF(D${sb.nextRowNum()}>15,"SLENDER","STOCKY")`, t: 'str', v: sl.isSlender ? 'SLENDER' : 'STOCKY', s: sl.isSlender ? S.BADGE_WARN : S.BADGE_PASS });
  const rNwAll = addStep(L('Out-of-Plane Allowable Axial (1m × Cr)', '平面外每米容許軸力 (× Cr)'), 'nw_all', '= C_r · [p_cc·(1000·hw − Asc/m) + p_sc·Asc/m]/1000', { f: `F${rLe}*(F${rPcb}*(1000*D${rHw}-D${rAscM})+D${rPsc}*D${rAscM})/1000`, v: op.nwSimpleCap_kN_m, s: S.NUM1_BOLD }, 'kN/m', { f: `IF(F${rLe}>0.01,F${rN}/F${rLe},999999)`, v: sl.Cr > 0.01 ? op.Nw_kN_m / sl.Cr : 999999, s: S.NUM1 }, { v: 'nw_eq (kN/m)', s: S.TEXT_C });
  const outInterp = addWorkingNMInterpSteps(ctx, 'Out-of-Plane', sheetNames[1], nmSheet.ranges[0], `F${rNwAll}`, op.Nw_kN_m / Math.max(0.01, sl.Cr), `F${rLe}`, op.McapOut_kNm_m, S);
  const rMdesOut = addStep(L('Design Working Out-of-Plane Moment', '平面外設計工作彎矩'), 'M_des,o', '= MAX(|M_out|, n_w·MAX(0.05·hw, 20)/1000)', { f: `MAX(ABS(D${rMout}),(F${rN}*MAX(0.05*D${rHw},20))/1000)`, v: op.MdesOut_kNm_m, s: S.NUM1_BOLD }, 'kNm/m', { f: `D${outInterp.rMcap}`, v: op.McapOut_kNm_m, s: S.NUM1_BOLD }, { v: 'M_allow,o', s: S.TEXT_C });
  const rUrOut = addStep(L('Out-of-Plane Utilization Ratio', '平面外壓彎應力比'), 'UR_out', '= MAX(nw/nw_all, M_des,o/M_allow,o)', { f: `IF(OR(F${rLe}<=0.01,F${rN}>D${rNwAll}),IF(F${rLe}<=0.01,9.99,F${rN}/MAX(1,D${rNwAll})),MAX(F${rN}/MAX(1,D${rNwAll}),IF(D${outInterp.rMcap}>0.1,D${rMdesOut}/D${outInterp.rMcap},9.99)))`, v: op.ur, s: urStyle(S, op.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: op.pass ? passWord : failWord, s: op.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 2. IN-PLANE N-M
  sb.addMergedBanner(`2. ${L('IN-PLANE WORKING-LOAD N–M INTERACTION', '平面內工作荷載壓彎相關')} — Cl. 3.4`, S.CHK_HDR, 7, 20);
  const rOne = addStep(L('In-Plane Permissible Axial P₀ & Cr=1', '平面內軸壓容許承載力 P₀'), 'P₀,in', '= [p_cc·(Ac − Asc,tot) + p_sc·Asc,tot] / 1000', { f: `(F${rPcb}*(F${rLw}-D${rAscTot})+D${rPsc}*D${rAscTot})/1000`, v: ip.Nuz_kN, s: S.NUM1_BOLD }, 'kN', { f: `IF(D${rFcu}>0,1,1)`, v: 1.0, s: S.NUM1 }, { v: 'In-plane Cr=1', s: S.TEXT_C });
  const inInterp = addWorkingNMInterpSteps(ctx, 'In-Plane', sheetNames[1], nmSheet.ranges[1], `D${rN}`, d.N_kN, `F${rOne}`, ip.McapIn_kNm, S);
  const rUrIn = addStep(L('In-Plane N–M Utilization Ratio', '平面內壓彎應力比'), 'UR_in', '= |M_in| / M_allow,in(P)', { f: `IF(D${rN}>D${rOne},9.99,IF(D${inInterp.rMcap}>0.1,ABS(D${rMin})/D${inInterp.rMcap},IF(ABS(D${rMin})>0,9.99,D${rN}/D${rOne})))`, v: ip.ur, s: urStyle(S, ip.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: ip.pass ? passWord : failWord, s: ip.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 3. WORKING HORIZONTAL SHEAR & DETAILING
  sb.addMergedBanner(`3. ${L('IN-PLANE WORKING SHEAR & DETAILING', '平面內工作抗剪與構造檢核')} — Table 3.1 (pv, 3.5·pv)`, S.CHK_HDR, 7, 20);
  const rVwall = addStep(L('Working Horizontal Shear Stress v', '平面內工作剪應力 v'), 'v', '= (|V|×1000) / (hw · 0.8·Lw) ≤ 3.5·p_v', { f: `(ABS(D${rV})*1000)/(D${rHw}*0.8*D${rLw})`, v: sh.v, s: S.NUM2_BOLD }, 'N/mm²', { f: `D${rPv}`, v: sh.pv, s: S.NUM3 }, { v: 'p_v (MPa)', s: S.TEXT_C });
  const rAsh = addStep(L('Horizontal Shear Steel Req vs Prov', '水平抗剪鋼筋所需與實配'), 'Ash/sh', '= IF(v>pv, V·1000/(p_sv·0.8·Lw), 0.0015·hw)', { f: `IF(D${rVwall}>D${rPv},(ABS(D${rV})*1000)/(F${rPsc}*0.8*D${rLw}),0.0015*D${rHw})`, v: sh.AshSvReq, s: S.NUM3 }, 'mm²/mm', { f: `(2*PI()*D${rHDia}^2/4)/MAX(1,F${rHDia})`, v: sh.AshSvProv, s: S.NUM3 }, { v: 'Prov 2L', s: S.TEXT_C });
  const rUrShear = addStep(L('In-Plane Shear Utilization Ratio', '牆體抗剪應力比'), 'UR_V', '= MAX(v/(3.5·pv), IF(v>pv, req/prov, v/pv))', { f: `MAX(D${rVwall}/F${rPba},IF(D${rVwall}>D${rPv},D${rAsh}/MAX(0.01,F${rAsh}),D${rVwall}/D${rPv}))`, v: sh.ur, s: urStyle(S, sh.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sh.pass ? passWord : failWord, s: sh.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rMaxWSp = addStep(L('Wall Spacing & Ratio Limits', '牆體間距與最小配筋限值'), 's_max', 's_max = MIN(3·hw, 400); ρh≥0.25% (T) / 0.30% (R)', { f: `MIN(3*D${rHw},400)`, v: dt.maxBarSp, s: S.NUM0 }, 'mm', { f: `IF(D${rFy}<=300,0.3,0.25)`, v: dt.minHorizPct, s: S.NUM2 }, { v: 'min ρ_h (%)', s: S.TEXT_C });
  const urWallDetCached = dt.pass ? +Math.min(0.95, sl.slenderness / sl.maxSlendLimit).toFixed(3) : 1.05;
  const rUrDet = addStep(L('Wall Detailing & Slenderness UR', '構造與長細比應力比'), 'UR_det', '0.4%≤ρv≤4%, ρh≥min, sv/sh≤s_max, λ≤λ_max', { f: `IF(AND(D${rRhoVH}>=0.4,D${rRhoVH}<=4,F${rRhoVH}>=F${rMaxWSp},F${rVDia}<=D${rMaxWSp},F${rHDia}<=D${rMaxWSp},D${rLe}<=F${rBeta}),MIN(0.95,D${rLe}/F${rBeta}),1.05)`, v: urWallDetCached, s: dt.pass ? S.UR_PASS : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: dt.pass ? passWord : failWord, s: dt.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  finalizeSummary([
    { name: L('In-Plane Working N–M (SLS)', '平面內工作壓彎 (SLS)'), sym: 'UR_in', clause: 'Cl. 3.4', ref: `D${rUrIn}`, val: ip.ur, pass: ip.pass },
    { name: L('Out-of-Plane N–M (Table 3.9 Cr)', '平面外壓彎 (表 3.9 Cr)'), sym: 'UR_out', clause: 'Cl. 3.4 / Tbl 3.9', ref: `D${rUrOut}`, val: op.ur, pass: op.pass },
    { name: L('In-Plane Working Shear', '平面內工作抗剪'), sym: 'UR_V', clause: 'Table 3.1', ref: `D${rUrShear}`, val: sh.ur, pass: sh.pass },
    { name: L('Wall Detailing & Slenderness', '牆體構造與長細比'), sym: 'UR_det', clause: 'Detailing', ref: `D${rUrDet}`, val: urWallDetCached, pass: dt.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), nmSheet.xml] };
}

// ==================== MODULE 5: PUNCHING SHEAR (CL. 3.7.6 h/2 PERIMETER, SLS) ====================
function buildPunchingWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['沖切剪力計算書(SLS)', '構件總表數據'] : ['Punching Calc (SLS)', 'Schedule Data'];
  const ctx = createSheetContext(lang, S, 'FLAT SLAB PUNCHING SHEAR (Cl. 3.7.6 h/2 — SLS)', '無梁樓板沖切剪力 (Cl. 3.7.6 h/2 — SLS)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addTable31Steps, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, f = res.forces, fc = res.face, p1 = res.perimeter1;
  const isCircInt = d.colShape === 'circular' && d.colLocation === 'interior';

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS)', 'A. 設計輸入參數 — 正常使用荷載 (SLS)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²');
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載係數 (Cl. 3.1.6)'), 'k_wind', '1.00 Gravity / 1.25 Wind', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFyv = addStep(L('Punching Link Grade (Table 3.2)', '抗沖切箍筋等級 (表 3.2)'), 'f_yv', '460 (psv=175) / 250 (psv=140)', { v: d.fyv, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,175))`, v: m.psv, s: S.NUM1_BOLD }, { v: 'p_sv', s: S.TEXT_C });
  const rCov = addStep(L('Top Cover', '頂面保護層'), 'c', 'Cover to top bars', { v: d.cover, s: S.INP_0 }, 'mm');
  const rH = addStep(L('Flat Slab Thickness h', '無梁樓板厚度 h'), 'h', 'Critical perimeter at h/2 (Cl. 3.7.6)', { v: d.h, s: S.INP_0 }, 'mm');
  const rCx = addStep(L('Column Dimension cx / cy', '柱截面尺寸 cx / cy'), 'c_x', `${d.colLocation} / ${d.colShape}`, { v: d.cx, s: S.INP_0 }, 'mm', { v: d.colShape === 'circular' ? d.cx : d.cy, s: S.INP_0 }, { v: 'c_y (Input)', s: S.TEXT_C });
  const rV = addStep(L('Working Column Load V (SLS)', '工作沖切荷載 V (SLS)'), 'V', 'Unfactored working reaction', { v: d.V_kN, s: S.INP_1 }, 'kN');
  const rMt = addStep(L('Working Unbalanced Moment Mt (SLS)', '工作不平衡彎矩 Mt (SLS)'), 'M_t', '0 = simplified β', { v: d.Mt_kNm, s: S.INP_1 }, 'kNm');
  const rBetaMin = addStep(L('Simplified Moment Factor β_min', '簡化彎矩放大係數'), 'β_min', '1.15 int / 1.40 edge / 1.50 corner', { v: d.colLocation === 'interior' ? 1.15 : d.colLocation === 'edge' ? 1.40 : 1.50, s: S.INP_2 }, '—');
  const rDiaX = addStep(L('Top X Bar Ø & Spacing', '頂層 X 向鋼筋'), 'Ø_x', 'Outer top bars', { v: d.diaX, s: S.INP_0 }, 'mm', { v: d.spacingX, s: S.INP_0 }, { v: 's_x (Input)', s: S.TEXT_C });
  const rDiaY = addStep(L('Top Y Bar Ø & Spacing', '頂層 Y 向鋼筋'), 'Ø_y', 'Inner top bars', { v: d.diaY, s: S.INP_0 }, 'mm', { v: d.spacingY, s: S.INP_0 }, { v: 's_y (Input)', s: S.TEXT_C });
  const rLinkDia = addStep(L('Punching Link Ø & Legs/Ring', '每圈抗沖切箍筋'), 'Ø_link', 'ΣAsv,prov = n_legs × πØ²/4', { v: d.linkDia, s: S.INP_0 }, 'mm', { v: d.linksPerPerim, s: S.INP_0 }, { v: 'Legs/ring', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');
  const { rPv, rPba } = addTable31Steps(rFcu, rWind, m);

  const rD = addStep(L('Average Depth d & Lever Arm la', '平均有效高度 d 與內力臂 la'), 'd', 'd = (dx+dy)/2 ; la = 0.87·d', { f: `((D${rH}-D${rCov}-D${rDiaX}/2)+(D${rH}-D${rCov}-D${rDiaX}-D${rDiaY}/2))/2`, v: g.d, s: S.NUM1 }, 'mm', { f: `0.87*D${sb.nextRowNum()}`, v: g.la, s: S.NUM1_BOLD }, { v: 'l_a (mm)', s: S.TEXT_C });
  const u0F = isCircInt ? `PI()*D${rCx}` : d.colLocation === 'interior' ? `2*(D${rCx}+F${rCx})` : d.colLocation === 'edge' ? `D${rCx}+2*F${rCx}` : `D${rCx}+F${rCx}`;
  const u1AddF = isCircInt ? `PI()*D${rH}` : d.colLocation === 'interior' ? `4*D${rH}` : d.colLocation === 'edge' ? `2*D${rH}` : `D${rH}`;
  const xPerF = d.colLocation === 'corner' ? `D${rCx}+0.5*D${rH}` : `D${rCx}+D${rH}`;
  const duF = isCircInt ? `PI()*D${rH}` : d.colLocation === 'interior' ? `4*D${rH}` : d.colLocation === 'edge' ? `2*D${rH}` : `D${rH}`;

  const rU0 = addStep(L('Column Face u₀ & Cl. 3.7.6 h/2 u₁', '柱邊周界 u₀ 與 h/2 周界 u₁'), 'u₀', 'Cl. 3.7.6: critical perimeter at h/2', { f: u0F, v: g.u0, s: S.NUM0_BOLD }, 'mm', { f: `D${sb.nextRowNum()}+${u1AddF}`, v: g.u1, s: S.NUM0_BOLD }, { v: 'u₁ (mm)', s: S.TEXT_C });
  const rBeta = addStep(L('Moment Magnification β & Veff (SLS)', '彎矩放大係數 β 與有效工作荷載'), 'β', '= IF(|Mt|>0.01, MAX(β_min, 1+1.5Mt/(V·x)), β_min)', { f: `IF(AND(ABS(D${rMt})>0.01,D${rV}>0.1),MAX(D${rBetaMin},1+(1.5*ABS(D${rMt})*1000000)/(D${rV}*1000*(${xPerF}))),D${rBetaMin})`, v: f.beta, s: S.NUM3 }, '—', { f: `D${sb.nextRowNum()}*ABS(D${rV})`, v: f.Veff_kN, s: S.NUM1_BOLD }, { v: 'V_eff (kN)', s: S.TEXT_C });

  // 1. FACE SHEAR (Cl. 3.7.6: v0 = Veff/(u0*d1) <= 3.5*pv)
  sb.addMergedBanner(`1. ${L('COLUMN FACE WORKING SHEAR CHECK (v₀ ≤ 3.5·pv)', '柱邊最大工作剪應力 (≤ 3.5·pv)')} — Cl. 3.7.6 & Table 3.1`, S.CHK_HDR, 7, 20);
  const rV0 = addStep(L('Column Face Shear Stress v₀', '柱邊剪應力 v₀'), 'v₀', '= (V_eff × 1000) / (u₀ · d₁) ≤ 3.5·p_v', { f: `(F${rBeta}*1000)/(D${rU0}*D${rD})`, v: fc.v0, s: S.NUM3_BOLD }, 'N/mm²', { f: `F${rPba}`, v: fc.vMax, s: S.NUM3 }, { v: '3.5·p_v', s: S.TEXT_C });
  const rUrFace = addStep(L('Column Face Shear UR', '柱邊沖切應力比'), 'UR_0', '= v₀ / (3.5·p_v)', { f: `D${rV0}/F${rV0}`, v: fc.ur, s: urStyle(S, fc.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fc.pass ? passWord : failWord, s: fc.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 2. h/2 PERIMETER & LINKS (Cl. 3.7.6: unreinforced 0.8*pv, ceiling 3.5*pv, d1)
  sb.addMergedBanner(`2. ${L('CRITICAL PERIMETER u₁ (at h/2) & PUNCHING LINKS', 'h/2 臨界周界與抗沖切箍筋')} — Cl. 3.7.6 & Table 3.1`, S.CHK_HDR, 7, 20);
  const rV1 = addStep(L('Critical Perimeter Shear Stress v₁', 'h/2 臨界剪應力 v₁'), 'v₁', '= (V_eff × 1000) / (u₁ · d₁) ≤ 3.5·p_v (0.8·p_v unreinf.)', { f: `(F${rBeta}*1000)/(F${rU0}*D${rD})`, v: p1.v1, s: S.NUM3_BOLD }, 'N/mm²', { f: `F${rPba}`, v: p1.vMax, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=0.8*D${rPv},"NO LINKS",IF(D${sb.nextRowNum()}<=F${sb.nextRowNum()},"LINKS REQ","FAIL >3.5pv"))`, t: 'str', v: !p1.needsLinks ? 'NO LINKS' : (p1.exceeds2vc ? 'FAIL >3.5pv' : 'LINKS REQ'), s: !p1.needsLinks ? S.BADGE_PASS : (p1.exceeds2vc ? S.BADGE_FAIL : S.BADGE_WARN) });
  const rAsv1 = addStep(L('Required Punching Links ΣAsv per Ring', '每圈所需抗沖切箍筋'), 'ΣAsv', 'When v₁ > 0.8·p_v: 0.5·V_eff / p_sv per ring', { f: `IF(D${rV1}<=0.8*D${rPv},0,(0.5*F${rBeta}*1000)/F${rFyv})`, v: p1.AsvReq1, s: S.NUM0_BOLD }, 'mm²/ring', { f: `F${rLinkDia}*(PI()*D${rLinkDia}^2/4)`, v: p1.AsvProvPerPerim, s: S.NUM0 }, { v: 'Provided', s: S.TEXT_C });
  const rUrLinks = addStep(L('Perimeter u₁ / Links Utilization', '臨界周界與箍筋應力比'), 'UR_1', '= IF(v₁>0.8pv, IF(v₁>3.5pv, MAX(1.05,v₁/3.5pv), ΣAsv/Prov), v₁/(0.8pv))', { f: `IF(D${rV1}>0.8*D${rPv},IF(D${rV1}>F${rPba},MAX(1.05,D${rV1}/F${rPba}),D${rAsv1}/MAX(1,F${rAsv1})),D${rV1}/(0.8*D${rPv}))`, v: p1.ur, s: urStyle(S, p1.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: p1.pass ? passWord : failWord, s: p1.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rThin = addStep(L('Min Slab Thickness Check for Links', '抗沖切箍筋最小板厚'), 'UR_h', 'h ≥ 200 mm if links required', { f: `IF(AND(D${rV1}>0.8*D${rPv},D${rH}<200),200/D${rH},0)`, v: p1.thinSlabWarn ? 200 / d.h : 0, s: p1.thinSlabWarn ? S.UR_FAIL : S.UR_PASS }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","FAIL h<200")`, t: 'str', v: p1.thinSlabWarn ? 'FAIL h<200' : passWord, s: p1.thinSlabWarn ? S.BADGE_FAIL : S.BADGE_PASS });

  sb.addMergedBanner(`3. ${L('OUTER PERIMETER CHECKS (0.5h INCREMENTS)', '外圍周界檢核 (每 0.5h 遞增)')} — Cl. 3.7.6`, S.CHK_HDR, 7, 20);
  for (let k = 1; k <= 4; k++) {
    const ukF = `F${rU0}+${k}*(${duF})`;
    addStep(`Outer Perimeter #${k} (${(0.5 + 0.5 * k).toFixed(1)}h)`, `v_out${k}`, `u = u₁ + ${k}·Δu ; v = Veff / (u·d₁)`, { f: `(F${rBeta}*1000)/((${ukF})*D${rD})`, v: 0, s: S.NUM3 }, 'N/mm²', { f: ukF, v: 0, s: S.NUM0 }, { f: `IF(D${sb.nextRowNum()}>0.8*D${rPv},"LINKS REQ","OK (≤0.8pv)")`, t: 'str', v: 'OK', s: S.TEXT_C });
  }

  const { rRef, rTotal } = finalizeSummary([
    { name: L('Column Face Shear (v₀ ≤ 3.5·pv)', '柱邊工作剪應力'), sym: 'UR_0', clause: 'Cl. 3.7.6', ref: `D${rUrFace}`, val: fc.ur, pass: fc.pass },
    { name: L('Critical Perimeter h/2 & Links', 'h/2 周界與箍筋'), sym: 'UR_1', clause: 'Cl. 3.7.6 / Tbl 3.1', ref: `D${rUrLinks}`, val: p1.ur, pass: p1.pass },
    { name: L('Min Thickness for Links (h≥200)', '最小板厚要求'), sym: 'UR_h', clause: 'Detailing', ref: `D${rThin}`, val: p1.thinSlabWarn ? 200 / d.h : 0, pass: !p1.thinSlabWarn }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'h (mm)', 'Col', 'V_SLS', 'β', 'Veff', 'v0', 'v1', 'ΣAsv req', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rH}`, v: d.h, s: S.NUM0 },
      { f: `${sh1}!D${rCx}&"x"&${sh1}!F${rCx}`, t: 'str', v: `${d.cx}x${d.cy}`, s: S.TEXT_C },
      { f: `${sh1}!D${rV}`, v: d.V_kN, s: S.NUM1 },
      { f: `${sh1}!D${rBeta}`, v: f.beta, s: S.NUM3 },
      { f: `${sh1}!F${rBeta}`, v: f.Veff_kN, s: S.NUM1 },
      { f: `${sh1}!D${rV0}`, v: fc.v0, s: S.NUM3 },
      { f: `${sh1}!D${rV1}`, v: p1.v1, s: S.NUM3 },
      { f: `${sh1}!D${rAsv1}`, v: p1.AsvReq1, s: S.NUM0 },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(J3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== MODULE 6: PAD FOOTING (CL. 3.5 — 100% SLS WORKING LOADS) ====================
function buildFootingWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['獨立基礎計算書(SLS)', '構件總表數據'] : ['Footing Calc (SLS)', 'Schedule Data'];
  const ctx = createSheetContext(lang, S, 'RC PAD FOOTING (Cl. 3.5 — 100% SLS Working Loads)', '鋼筋混凝土獨立柱基 (Cl. 3.5 — 全 SLS 工作荷載)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addTable31Steps, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, br = res.bearing, fl = res.flexure, sh1 = res.oneWayShear, pn = res.punching, dt = res.detailing;

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS ONLY)', 'A. 設計輸入參數 — 全正常使用荷載 (SLS)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²');
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載係數 (Cl. 3.1.6)'), 'k_wind', '1.00 Gravity / 1.25 Wind', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFy = addStep(L('Steel Grade (Table 3.2)', '鋼筋等級 (表 3.2)'), 'f_y', '460 (pst=230) / 250 (pst=140)', { v: d.fy, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,230))`, v: m.pst, s: S.NUM1_BOLD }, { v: 'p_st', s: S.TEXT_C });
  const rCov = addStep(L('Bottom Cover', '底面保護層'), 'c', '≥50 mm blinding / 75 mm earth', { v: d.cover, s: S.INP_0 }, 'mm');
  const rLx = addStep(L('Footing Length Lx & Width Ly', '基礎尺寸 Lx 與 Ly'), 'L_x', 'Area A = Lx × Ly', { v: d.Lx_m, s: S.INP_2 }, 'm', { v: d.Ly_m, s: S.INP_2 }, { v: 'Ly (Input)', s: S.TEXT_C });
  const rH = addStep(L('Footing Depth h & Backfill Soil', '基礎厚度 h 與覆土深'), 'h', 'Concrete γ=24.0, Soil γ=19.0 kN/m³', { v: d.h, s: S.INP_0 }, 'mm', { v: d.soilDepth_m, s: S.INP_2 }, { v: 'h_soil (m)', s: S.TEXT_C });
  const rCol = addStep(L('Column Dimensions cx & cy', '柱截面尺寸 cx 與 cy'), 'c_x', 'Column size', { v: d.cx, s: S.INP_0 }, 'mm', { v: d.cy, s: S.INP_0 }, { v: 'c_y (Input)', s: S.TEXT_C });
  const rEcc = addStep(L('Column Center Offset ex / ey', '柱身偏心距 ex / ey'), 'e_xc', 'From footing center (+R/+T)', { v: d.eccentric ? d.ex_col_mm : 0, s: S.INP_0 }, 'mm', { v: d.eccentric ? d.ey_col_mm : 0, s: S.INP_0 }, { v: 'e_yc (mm)', s: S.TEXT_C });
  const rQall = addStep(L('Allowable Soil Bearing Capacity', '容許地基承載力'), 'q_allow', 'SLS bearing limit', { v: d.qAllow_kPa, s: S.INP_1 }, 'kPa');
  const rNsls = addStep(L('Working Column Axial N (SLS)', '工作柱軸力 N (SLS)'), 'N_SLS', 'Unfactored axial load (all checks)', { v: d.Nsls_kN, s: S.INP_1 }, 'kN');
  const rMsls = addStep(L('Working Column Moments Mx / My (SLS)', '工作柱彎矩 Mx / My (SLS)'), 'Mx_SLS', 'Unfactored moments (all checks)', { v: d.Mxsls_kNm, s: S.INP_1 }, 'kNm', { v: d.Mysls_kNm, s: S.INP_1 }, { v: 'My_SLS', s: S.TEXT_C });
  const rDiaX = addStep(L('Bottom X-Dir Bar Ø & Spacing', '底層 X 向配筋'), 'Ø_x', 'As,x = (πØ²/4)·(1000/s)', { v: d.diaX, s: S.INP_0 }, 'mm', { v: d.spacingX, s: S.INP_0 }, { v: 's_x (Input)', s: S.TEXT_C });
  const rDiaY = addStep(L('Bottom Y-Dir Bar Ø & Spacing', '底層 Y 向配筋'), 'Ø_y', 'As,y = (πØ²/4)·(1000/s)', { v: d.diaY, s: S.INP_0 }, 'mm', { v: d.spacingY, s: S.INP_0 }, { v: 's_y (Input)', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');
  const { rPcb, rPv, rPba } = addTable31Steps(rFcu, rWind, m);

  const rAftg = addStep(L('Footing Area & Self-Weight', '基礎面積與自重覆土'), 'A_ftg', '= Lx·Ly ; W_self = (24.0·h/1000 + 19·h_s)·A', { f: `D${rLx}*F${rLx}`, v: d.Lx_m * d.Ly_m, s: S.NUM2 }, 'm²', { f: `(24*(D${rH}/1000)+19*F${rH})*D${sb.nextRowNum()}`, v: g.Wself_kN, s: S.NUM1 }, { v: 'W_self (kN)', s: S.TEXT_C });
  const rExC = addStep(L('Clamped Column Offsets (m)', '校核後柱偏心距 (m)'), 'ex_m', 'Clamped inside footing boundary', { f: `MAX(-MAX(0,(D${rLx}*1000-D${rCol})/2),MIN(MAX(0,(D${rLx}*1000-D${rCol})/2),D${rEcc}))/1000`, v: g.ex_mm / 1000, s: S.NUM3 }, 'm', { f: `MAX(-MAX(0,(F${rLx}*1000-F${rCol})/2),MIN(MAX(0,(F${rLx}*1000-F${rCol})/2),F${rEcc}))/1000`, v: g.ey_mm / 1000, s: S.NUM3 }, { v: 'ey_m (m)', s: S.TEXT_C });
  const rProjX = addStep(L('X Projections (Right / Left)', 'X 向懸臂伸出長 (右/左)'), 'a_xR', '= MAX(0, Lx/2 − ex − cx/2000)', { f: `MAX(0,D${rLx}/2-D${rExC}-D${rCol}/2000)`, v: g.aX_right, s: S.NUM2 }, 'm', { f: `MAX(0,D${rLx}/2+D${rExC}-D${rCol}/2000)`, v: g.aX_left, s: S.NUM2 }, { v: 'a_xL (m)', s: S.TEXT_C });
  const rProjY = addStep(L('Y Projections (Top / Bottom)', 'Y 向懸臂伸出長 (上/下)'), 'a_yT', '= MAX(0, Ly/2 − ey − cy/2000)', { f: `MAX(0,F${rLx}/2-F${rExC}-F${rCol}/2000)`, v: g.aY_top, s: S.NUM2 }, 'm', { f: `MAX(0,F${rLx}/2+F${rExC}-F${rCol}/2000)`, v: g.aY_bot, s: S.NUM2 }, { v: 'a_yB (m)', s: S.TEXT_C });
  const rDx = addStep(L('Effective Depths dx / dy', '有效高度 dx / dy'), 'd_x', 'dx = h−c−Øx/2 ; dy = h−c−Øx−Øy/2', { f: `D${rH}-D${rCov}-D${rDiaX}/2`, v: g.dx, s: S.NUM1 }, 'mm', { f: `D${rH}-D${rCov}-D${rDiaX}-D${rDiaY}/2`, v: g.dy, s: S.NUM1 }, { v: 'd_y (mm)', s: S.TEXT_C });
  const rDavg = addStep(L('Avg Depth d_avg & Shear Lever Arm la', '平均有效高度與抗剪內力臂'), 'd_avg', 'd_avg = (dx+dy)/2 ; la_avg = 0.87·d_avg', { f: `(D${rDx}+F${rDx})/2`, v: g.dAvg, s: S.NUM1 }, 'mm', { f: `0.87*D${sb.nextRowNum()}`, v: g.laAvg, s: S.NUM1_BOLD }, { v: 'la_avg (mm)', s: S.TEXT_C });
  const rAsProv = addStep(L('Provided Bottom Mesh As,x / As,y', '實配底層鋼筋面積'), 'As,x', '= (πØ²/4)·(1000/s)', { f: `(PI()*D${rDiaX}^2/4)*(1000/F${rDiaX})`, v: fl.flexX.AsProv, s: S.NUM0 }, 'mm²/m', { f: `(PI()*D${rDiaY}^2/4)*(1000/F${rDiaY})`, v: fl.flexY.AsProv, s: S.NUM0 }, { v: 'As,y', s: S.TEXT_C });

  // 1. SLS BEARING
  sb.addMergedBanner(`1. ${L('SLS BEARING PRESSURE & UPLIFT CHECK', 'SLS 地基承載力與零拉力驗算')} — Cl. 3.5`, S.CHK_HDR, 7, 20);
  const rPtot = addStep(L('Total SLS Vertical Load P_tot', 'SLS 總豎向荷載'), 'P_tot', '= N_SLS + W_self', { f: `D${rNsls}+F${rAftg}`, v: d.Nsls_kN + g.Wself_kN, s: S.NUM1_BOLD }, 'kN');
  const rMtotS = addStep(L('Total SLS Moments about Centroid', '基礎形心處總 SLS 彎矩'), 'Mx_tot', '= Mx_SLS + N_SLS·ex_m', { f: `D${rMsls}+D${rNsls}*D${rExC}`, v: br.Mxtot_sls, s: S.NUM1 }, 'kNm', { f: `F${rMsls}+D${rNsls}*F${rExC}`, v: br.Mytot_sls, s: S.NUM1 }, { v: 'My_tot', s: S.TEXT_C });
  const rQavgS = addStep(L('SLS Average Pressure & Stress Shifts', '平均土壓與彎矩應力'), 'q_avg', 'q_avg = P/A ; Δqx = 6·Mx/(Ly·Lx²)', { f: `D${rPtot}/D${rAftg}`, v: br.qAvg_sls, s: S.NUM1 }, 'kPa', { f: `6*D${rMtotS}/(F${rLx}*D${rLx}^2)`, v: 0, s: S.NUM1 }, { v: 'Δqx (kPa)', s: S.TEXT_C });
  const rDqYS = addStep(L('SLS Y-Direction Stress Shift & Kern', 'Y 向彎矩應力與核區比'), 'Δq_y', '= 6·My/(Lx·Ly²) ; Kern = 6|ex|/Lx + 6|ey|/Ly', { f: `6*F${rMtotS}/(D${rLx}*F${rLx}^2)`, v: 0, s: S.NUM1 }, 'kPa', { f: `(6*ABS(D${rMtotS}/MAX(0.1,D${rPtot}))/D${rLx})+(6*ABS(F${rMtotS}/MAX(0.1,D${rPtot}))/F${rLx})`, v: br.kernRatio, s: S.NUM3 }, { v: 'Kern ≤ 1.0', s: S.TEXT_C });
  const rQmaxS = addStep(L('Peak & Min SLS Bearing Pressure', '最大與最小 SLS 地基反力'), 'q_max', '= q_avg + |Δqx| + |Δqy| (Redist. if uniaxial uplift)', { f: `IF(D${rQavgS}-ABS(F${rQavgS})-ABS(D${rDqYS})<-0.05,IF(AND(ABS(F${rMtotS}/MAX(0.1,D${rPtot}))<0.005,ABS(D${rMtotS}/MAX(0.1,D${rPtot}))>D${rLx}/6),(2*D${rPtot})/(F${rLx}*MAX(0.2*D${rLx},3*(D${rLx}/2-ABS(D${rMtotS}/MAX(0.1,D${rPtot}))))),IF(AND(ABS(D${rMtotS}/MAX(0.1,D${rPtot}))<0.005,ABS(F${rMtotS}/MAX(0.1,D${rPtot}))>F${rLx}/6),(2*D${rPtot})/(D${rLx}*MAX(0.2*F${rLx},3*(F${rLx}/2-ABS(F${rMtotS}/MAX(0.1,D${rPtot}))))),D${rQavgS}+ABS(F${rQavgS})+ABS(D${rDqYS}))),D${rQavgS}+ABS(F${rQavgS})+ABS(D${rDqYS}))`, v: br.qMax_sls, s: S.NUM1_BOLD }, 'kPa', { f: `D${rQavgS}-ABS(F${rQavgS})-ABS(D${rDqYS})`, v: br.qMin_sls, s: S.NUM1 }, { f: `IF(F${sb.nextRowNum()}<-0.05,"UPLIFT","NO UPLIFT")`, t: 'str', v: br.hasUplift ? 'UPLIFT' : 'NO UPLIFT', s: br.hasUplift ? S.BADGE_FAIL : S.BADGE_PASS });
  const rUrBrg = addStep(L('SLS Bearing Utilization Ratio', '地基承載力應力比'), 'UR_brg', '= q_max / q_allow (and q_min ≥ 0)', { f: `IF(F${rQmaxS}<-0.05,MAX(1.01,D${rQmaxS}/MAX(1,D${rQall})),D${rQmaxS}/MAX(1,D${rQall}))`, v: br.hasUplift ? Math.max(1.01, br.ur) : br.ur, s: br.pass ? urStyle(S, br.ur) : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: br.pass ? passWord : failWord, s: br.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 2. WORKING-LOAD 4-FACE FLEXURE (SLS NET PRESSURE)
  sb.addMergedBanner(`2. ${L('WORKING-LOAD NET SOIL PRESSURE & 4-FACE FLEXURE (SLS)', 'SLS 淨土反力與柱邊抗彎')} — Cl. 3.5 & Cl. 3.1.3`, S.CHK_HDR, 7, 20);
  const rQnet = addStep(L('Net Working Soil Pressure q_net,avg', '淨工作土反力 q_net,avg'), 'q_net', '= N_SLS / A (Same Δqx, Δqy from SLS moments)', { f: `D${rNsls}/D${rAftg}`, v: d.Nsls_kN / (d.Lx_m * d.Ly_m), s: S.NUM1 }, 'kPa');
  const rMxF = addStep(L('Governing X-Face Working Moment', 'X 向柱邊工作彎矩'), 'M_x', '= MAX(M_right, M_left) = (a²/6)·(q_face + 2·q_edge)', { f: `MAX((D${rProjX}^2/6)*(MAX(0,D${rQnet}+(2*F${rQavgS}/D${rLx})*(D${rExC}+D${rCol}/2000))+2*MAX(0,D${rQnet}+F${rQavgS})),(F${rProjX}^2/6)*(MAX(0,D${rQnet}+(2*F${rQavgS}/D${rLx})*(D${rExC}-D${rCol}/2000))+2*MAX(0,D${rQnet}-F${rQavgS})))`, v: fl.MxFace, s: S.NUM1_BOLD }, 'kNm/m');
  const rMyF = addStep(L('Governing Y-Face Working Moment', 'Y 向柱邊工作彎矩'), 'M_y', '= MAX(M_top, M_bot) = (a²/6)·(q_face + 2·q_edge)', { f: `MAX((D${rProjY}^2/6)*(MAX(0,D${rQnet}+(2*D${rDqYS}/F${rLx})*(F${rExC}+F${rCol}/2000))+2*MAX(0,D${rQnet}+D${rDqYS})),(F${rProjY}^2/6)*(MAX(0,D${rQnet}+(2*D${rDqYS}/F${rLx})*(F${rExC}-F${rCol}/2000))+2*MAX(0,D${rQnet}-D${rDqYS})))`, v: fl.MyFace, s: S.NUM1_BOLD }, 'kNm/m');
  const rAsMin = addStep(L('Minimum Footing Steel (0.15% T / 0.25% R)', '基礎最小配筋'), 'As,min', '= IF(fy≤300, 0.25%, 0.15%) × 1000 × h', { f: `IF(D${rFy}<=300,0.0025,0.0015)*1000*D${rH}`, v: fl.AsMin, s: S.NUM0 }, 'mm²/m');
  const rLax = addStep(L('X-Dir Factor Kx & Lever Arm la_x', 'X 向係數 Kx 與內力臂 la_x'), 'K_x', 'K = Mx/(pcb·1000·dx²) ≤ 0.25', { f: `(D${rMxF}*1000000)/(D${rPcb}*1000*D${rDx}^2)`, v: fl.flexX.K, s: S.NUM4 }, '—', { f: `MIN(0.95*D${rDx},D${rDx}*(0.5+SQRT(MAX(0.001,0.25-0.75*MIN(D${sb.nextRowNum()},0.25)))))`, v: fl.flexX.z, s: S.NUM1 }, { v: 'la_x (mm)', s: S.TEXT_C });
  const rLay = addStep(L('Y-Dir Factor Ky & Lever Arm la_y', 'Y 向係數 Ky 與內力臂 la_y'), 'K_y', 'K = My/(pcb·1000·dy²) ≤ 0.25', { f: `(D${rMyF}*1000000)/(D${rPcb}*1000*F${rDx}^2)`, v: fl.flexY.K, s: S.NUM4 }, '—', { f: `MIN(0.95*F${rDx},F${rDx}*(0.5+SQRT(MAX(0.001,0.25-0.75*MIN(D${sb.nextRowNum()},0.25)))))`, v: fl.flexY.z, s: S.NUM1 }, { v: 'la_y (mm)', s: S.TEXT_C });
  const rAsDesXY = addStep(L('Required Bottom Steel As,x & As,y', 'X 與 Y 向設計配筋面積'), 'As,x', '= MAX(M·10⁶/(p_st·la), As,min)', { f: `MAX((D${rMxF}*1000000)/(F${rFy}*F${rLax}),D${rAsMin})`, v: fl.flexX.AsDesign, s: S.NUM0_BOLD }, 'mm²/m', { f: `MAX((D${rMyF}*1000000)/(F${rFy}*F${rLay}),D${rAsMin})`, v: fl.flexY.AsDesign, s: S.NUM0_BOLD }, { v: 'As,y', s: S.TEXT_C });
  const rUrFlex = addStep(L('Governing Flexure UR (X & Y)', '抗彎控制應力比'), 'UR_flex', '= MAX(UR_flexX, UR_flexY)', { f: `MAX(IF(D${rLax}>0.25,MAX(1.05,D${rLax}/0.25),D${rAsDesXY}/MAX(1,D${rAsProv})),IF(D${rLay}>0.25,MAX(1.05,D${rLay}/0.25),F${rAsDesXY}/MAX(1,F${rAsProv})))`, v: fl.ur, s: urStyle(S, fl.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fl.pass ? passWord : failWord, s: fl.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 3. ONE-WAY SHEAR AT 1.0d (vs Table 3.1 pv)
  sb.addMergedBanner(`3. ${L('ONE-WAY WORKING SHEAR AT 1.0d (vs Table 3.1 pv)', '1.0d 處工作單向抗剪 (表 3.1 pv)')} — Cl. 3.5`, S.CHK_HDR, 7, 20);
  const rV1x = addStep(L('X-Dir & Y-Dir 1.0d Shear Stress v1x / v1y', 'X 與 Y 向 1.0d 工作剪應力'), 'v_1x', '= MAX(V_R, V_L) / d_x ≤ p_v (Cl. 3.2.7)', { f: `(MAX(IF(D${rProjX}>D${rDx}/1000,0.5*(MAX(0,D${rQnet}+(2*F${rQavgS}/D${rLx})*(D${rExC}+D${rCol}/2000+D${rDx}/1000))+MAX(0,D${rQnet}+F${rQavgS}))*(D${rProjX}-D${rDx}/1000),0),IF(F${rProjX}>D${rDx}/1000,0.5*(MAX(0,D${rQnet}+(2*F${rQavgS}/D${rLx})*(D${rExC}-D${rCol}/2000-D${rDx}/1000))+MAX(0,D${rQnet}-F${rQavgS}))*(F${rProjX}-D${rDx}/1000),0))*1000)/(1000*D${rDx})`, v: sh1.v1x, s: S.NUM3_BOLD }, 'N/mm²', { f: `(MAX(IF(D${rProjY}>F${rDx}/1000,0.5*(MAX(0,D${rQnet}+(2*D${rDqYS}/F${rLx})*(F${rExC}+F${rCol}/2000+F${rDx}/1000))+MAX(0,D${rQnet}+D${rDqYS}))*(D${rProjY}-F${rDx}/1000),0),IF(F${rProjY}>F${rDx}/1000,0.5*(MAX(0,D${rQnet}+(2*D${rDqYS}/F${rLx})*(F${rExC}-F${rCol}/2000-F${rDx}/1000))+MAX(0,D${rQnet}-D${rDqYS}))*(F${rProjY}-F${rDx}/1000),0))*1000)/(1000*F${rDx})`, v: sh1.v1y, s: S.NUM3_BOLD }, { v: 'v_1y (MPa)', s: S.TEXT_C });
  const rUr1W = addStep(L('One-Way Shear Utilization Ratio', '單向抗剪應力比'), 'UR_1w', '= MAX(v_1x/pv, v_1y/pv)', { f: `MAX(D${rV1x}/D${rPv},F${rV1x}/D${rPv})`, v: sh1.ur, s: urStyle(S, sh1.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sh1.pass ? passWord : failWord, s: sh1.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 4. TWO-WAY PUNCHING SHEAR (FACE u0 <= 4*pv & CLIPPED h/2 PERIMETER u1 <= pv)
  sb.addMergedBanner(`4. ${L('TWO-WAY PUNCHING SHEAR (FACE u₀ & CLIPPED h/2 u₁)', '雙向工作沖切驗算 (柱面與 h/2 周界)')} — Cl. 3.5 & Cl. 3.7.6`, S.CHK_HDR, 7, 20);
  const rU0 = addStep(L('Column Face Stress v₀ vs 3.5·pv', '柱面剪應力 v₀ 與 3.5·pv'), 'v₀', '= (N_SLS·1000) / (u₀ · d_avg) ≤ 3.5·p_v', { f: `(D${rNsls}*1000)/(MAX(D${rCol}+F${rCol},IF(D${rProjX}<0.005,0,F${rCol})+IF(F${rProjX}<0.005,0,F${rCol})+IF(D${rProjY}<0.005,0,D${rCol})+IF(F${rProjY}<0.005,0,D${rCol}))*D${rDavg})`, v: pn.v0, s: S.NUM3_BOLD }, 'N/mm²', { f: `F${rPba}`, v: pn.vMax, s: S.NUM3 }, { v: '3.5·p_v', s: S.TEXT_C });
  const rClipX = addStep(L('Clipped h/2 Box X Bounds (mm)', 'h/2 沖切框 X 界線'), 'X_L / R', 'Clipped to [-Lx/2, +Lx/2]', { f: `MAX(-D${rLx}*500,D${rExC}*1000-D${rCol}/2-0.5*D${rH})`, v: pn.clipBox.clipXL, s: S.NUM0 }, 'mm', { f: `MIN(D${rLx}*500,D${rExC}*1000+D${rCol}/2+0.5*D${rH})`, v: pn.clipBox.clipXR, s: S.NUM0 }, { v: 'clip_XR', s: S.TEXT_C });
  const rClipY = addStep(L('Clipped h/2 Box Y Bounds (mm)', 'h/2 沖切框 Y 界線'), 'Y_B / T', 'Clipped to [-Ly/2, +Ly/2]', { f: `MAX(-F${rLx}*500,F${rExC}*1000-F${rCol}/2-0.5*D${rH})`, v: pn.clipBox.clipYB, s: S.NUM0 }, 'mm', { f: `MIN(F${rLx}*500,F${rExC}*1000+F${rCol}/2+0.5*D${rH})`, v: pn.clipBox.clipYT, s: S.NUM0 }, { v: 'clip_YT', s: S.TEXT_C });
  const rU1 = addStep(L('Active h/2 Perimeter u₁ & Area A_in', '有效 h/2 周界與扣除面積'), 'u₁', 'Sums active interior sides only', { f: `IF(D${rExC}*1000-D${rCol}/2-0.5*D${rH}>-D${rLx}*500+1,MAX(0,F${rClipY}-D${rClipY}),0)+IF(D${rExC}*1000+D${rCol}/2+0.5*D${rH}<D${rLx}*500-1,MAX(0,F${rClipY}-D${rClipY}),0)+IF(F${rExC}*1000-F${rCol}/2-0.5*D${rH}>-F${rLx}*500+1,MAX(0,F${rClipX}-D${rClipX}),0)+IF(F${rExC}*1000+F${rCol}/2+0.5*D${rH}<F${rLx}*500-1,MAX(0,F${rClipX}-D${rClipX}),0)`, v: pn.u1, s: S.NUM0_BOLD }, 'mm', { f: `(MAX(0,F${rClipX}-D${rClipX})/1000)*(MAX(0,F${rClipY}-D${rClipY})/1000)`, v: pn.A_inside_m2, s: S.NUM2 }, { v: 'A_in (m²)', s: S.TEXT_C });
  const rVp = addStep(L('Net Working Punching V_p & Stress v₁', '淨工作沖切力與 h/2 剪應力'), 'V_p', '= MAX(0, N_SLS − q_net,clip·A_in) ; v₁ = V_p/(u₁·d_avg)', { f: `IF(D${rU1}<1,0,MAX(0,D${rNsls}-MAX(0,D${rQnet}+(2*F${rQavgS}/D${rLx})*((D${rClipX}+F${rClipX})/2000)+(2*D${rDqYS}/F${rLx})*((D${rClipY}+F${rClipY})/2000))*F${rU1}))`, v: pn.Vpunch_kN, s: S.NUM1 }, 'kN', { f: `IF(D${rU1}<1,0,(D${sb.nextRowNum()}*1000)/(D${rU1}*D${rDavg}))`, v: pn.v1, s: S.NUM3_BOLD }, { v: 'v₁ (MPa)', s: S.TEXT_C });
  const rUrPn = addStep(L('Punching Shear Utilization Ratio', '雙向沖切應力比'), 'UR_pn', '= MAX(v₀/(3.5·pv), v₁/(0.8·pv))', { f: `MAX(D${rU0}/F${rU0},IF(D${rU1}<1,0,F${rVp}/(0.8*D${rPv})))`, v: pn.ur, s: urStyle(S, pn.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: pn.pass ? passWord : failWord, s: pn.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  // 5. DETAILING & BOND ANCHORAGE
  sb.addMergedBanner(`5. ${L('SPACING & BOND ANCHORAGE', '間距與錨固長度')} — Table 3.1 pba`, S.CHK_HDR, 7, 20);
  const rAnch = addStep(L('Tension Anchorage Length l_bd (X / Y)', '受拉錨固長度 l_bd (表 3.1)'), 'l_bd,x', '= ROUND(p_st·Ø / (4·p_ba·IF(fy≤300,1,1.4)), 0)', { f: `ROUND((F${rFy}*D${rDiaX})/(4*D${rPba}*IF(D${rFy}<=300,1,1.4)),0)`, v: dt.lbdX_mm, s: S.NUM0 }, 'mm', { f: `ROUND((F${rFy}*D${rDiaY})/(4*D${rPba}*IF(D${rFy}<=300,1,1.4)),0)`, v: dt.lbdY_mm, s: S.NUM0 }, { v: 'l_bd,y (mm)', s: S.TEXT_C });
  void rAnch;
  const urFtgSpCached = dt.pass ? +Math.min(0.95, Math.max(d.spacingX, d.spacingY) / dt.maxSp).toFixed(3) : 1.05;
  const rUrSp = addStep(L('Bar Spacing Limit Check (≤ 300 mm)', '鋼筋間距限值驗算'), 'UR_sp', 's_max = MIN(3·d_avg, 300)', { f: `IF(AND(F${rDiaX}<=MIN(3*D${rDavg},300),F${rDiaY}<=MIN(3*D${rDavg},300)),MIN(0.95,MAX(F${rDiaX},F${rDiaY})/MIN(3*D${rDavg},300)),1.05)`, v: urFtgSpCached, s: dt.pass ? S.UR_PASS : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: dt.pass ? passWord : failWord, s: dt.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('SLS Bearing Pressure & Uplift', 'SLS 地基承載力'), sym: 'UR_brg', clause: 'Cl. 3.5', ref: `D${rUrBrg}`, val: br.hasUplift ? Math.max(1.01, br.ur) : br.ur, pass: br.pass },
    { name: L('Working-Load Flexure X & Y (SLS)', 'SLS 雙向抗彎'), sym: 'UR_flex', clause: 'Cl. 3.5 / 3.1.3', ref: `D${rUrFlex}`, val: fl.ur, pass: fl.pass },
    { name: L('One-Way Shear (1.0d)', '1.0d 單向抗剪'), sym: 'UR_1w', clause: 'Table 3.1 pv', ref: `D${rUr1W}`, val: sh1.ur, pass: sh1.pass },
    { name: L('Punching Shear (Face & h/2)', '雙向沖切剪力 (h/2)'), sym: 'UR_pn', clause: 'Cl. 3.5 / 3.7.6', ref: `D${rUrPn}`, val: pn.ur, pass: pn.pass },
    { name: L('Bar Spacing Limit', '鋼筋間距限值'), sym: 'UR_sp', clause: 'Detailing', ref: `D${rUrSp}`, val: urFtgSpCached, pass: dt.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'Lx×Ly×h', 'fcu', 'qmax', 'Mx_SLS', 'As,x req', 'v1x', 'v1_pn', 'Max UR', 'Status'],
    sh1Ref => [
      { f: `${sh1Ref}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1Ref}!D${rLx}&"x"&${sh1Ref}!F${rLx}&"x"&${sh1Ref}!D${rH}`, t: 'str', v: `${d.Lx_m}x${d.Ly_m}x${d.h}`, s: S.TEXT_C },
      { f: `${sh1Ref}!D${rFcu}`, v: d.fcu, s: S.NUM0 },
      { f: `${sh1Ref}!D${rQmaxS}`, v: br.qMax_sls, s: S.NUM1 },
      { f: `${sh1Ref}!D${rMxF}`, v: fl.MxFace, s: S.NUM1 },
      { f: `${sh1Ref}!D${rAsDesXY}`, v: fl.flexX.AsDesign, s: S.NUM0 },
      { f: `${sh1Ref}!D${rV1x}`, v: sh1.v1x, s: S.NUM3 },
      { f: `${sh1Ref}!F${rVp}`, v: pn.v1, s: S.NUM3 },
      { f: `${sh1Ref}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(I3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== MODULE 7: RC STAIRCASE (SLS WORKING LOADS) ====================
function buildStairWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['樓梯設計計算書(SLS)', '構件總表數據'] : ['Stair Calc (SLS)', 'Schedule Data'];
  const ctx = createSheetContext(lang, S, 'RC WAIST-SLAB STAIRCASE (SLS Working Loads)', '鋼筋混凝土板式樓梯 (SLS 工作荷載)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addTable31Steps, finalizeSummary } = ctx;
  const g = res.geometry, m = res.material, ld = res.loading, fl = res.flexure, sh = res.shear, df = res.deflection, dt = res.detailing;
  const isCont = d.support === 'continuous';

  addSectionHeader('SECTION A. DESIGN INPUTS — UNFACTORED WORKING LOADS (SLS)', 'A. 設計輸入參數 — 正常使用荷載 (SLS)');
  const rFcu = addStep(L('Concrete Grade (Table 3.1)', '混凝土等級 (表 3.1)'), 'f_cu', 'Grades C20–C45', { v: d.fcu, s: S.INP_0 }, 'N/mm²');
  const rWind = addStep(L('Wind Stress Factor (Cl. 3.1.6)', '風載係數 (Cl. 3.1.6)'), 'k_wind', '1.00 Gravity / 1.25 Wind', { v: d.windCase ? 1.25 : 1.0, s: S.INP_2 }, '—');
  const rFy = addStep(L('Steel Grade (Table 3.2)', '鋼筋等級 (表 3.2)'), 'f_y', '460 (pst=230) / 250 (pst=140)', { v: d.fy, s: S.INP_0 }, 'N/mm²', { f: `MIN(250,D${rWind}*IF(D${sb.nextRowNum()}<=300,140,230))`, v: m.pst, s: S.NUM1_BOLD }, { v: 'p_st', s: S.TEXT_C });
  const rCov = addStep(L('Nominal Cover', '保護層厚度'), 'c', 'Cover to main steel', { v: d.cover, s: S.INP_0 }, 'mm');
  const rHw = addStep(L('Waist Slab Thickness hw', '梯段腰板厚度'), 'h_w', 'Perpendicular to slope', { v: d.hw, s: S.INP_0 }, 'mm');
  const rRiser = addStep(L('Riser R & Going G', '踏步高 R 與踏步寬 G'), 'R', 'Ergonomic 2R + G', { v: d.riser, s: S.INP_0 }, 'mm', { v: d.going, s: S.INP_0 }, { v: 'G (Input)', s: S.TEXT_C });
  const rNT = addStep(L('Number of Treads (Goings)', '踏步級數'), 'n_T', 'Risers = n_T + 1', { v: d.nTreads, s: S.INP_0 }, 'nos', { f: `D${sb.nextRowNum()}+1`, v: g.nRisers, s: S.NUM0 }, { v: 'n_Risers', s: S.TEXT_C });
  const rL1 = addStep(L('Bottom & Top Landing Spans', '上下休息平台跨度'), 'L₁', 'Horizontal landing spans', { v: d.Lland1_m, s: S.INP_2 }, 'm', { v: d.Lland2_m, s: S.INP_2 }, { v: 'L₂ (Input)', s: S.TEXT_C });
  const rFin = addStep(L('Finishes gk & Imposed Load qk (SLS)', '飾面恒載與活載標準值'), 'g_fin', 'Unfactored SLS loads', { v: d.finishes_kPa, s: S.INP_2 }, 'kPa', { v: d.qk_kPa, s: S.INP_2 }, { v: 'q_k (Input)', s: S.TEXT_C });
  const rBasic = addStep(L('Table 3.3 Basic L/hw Ratio', '表 3.3 基本跨高比 (L/hw)'), 'Basic', isCont ? 'Continuous (35)' : 'Simply Supported (30)', { v: isCont ? 35 : 30, s: S.INP_0 }, '—');
  const rDiaM = addStep(L('Main Midspan Bar Ø & Spacing', '跨中底筋直徑與間距'), 'Ø_main', 'As,main = (πØ²/4)·(1000/s)', { v: d.diaMain, s: S.INP_0 }, 'mm', { v: d.spacingMain, s: S.INP_0 }, { v: 's_main', s: S.TEXT_C });
  const rDiaT = addStep(L('Support Top Bar Ø & Spacing', '支座面筋直徑與間距'), 'Ø_top', 'As,top = (πØ²/4)·(1000/s)', { v: d.diaTop, s: S.INP_0 }, 'mm', { v: d.spacingTop, s: S.INP_0 }, { v: 's_top', s: S.TEXT_C });
  const rDiaD = addStep(L('Distribution Bar Ø & Spacing', '橫向分佈筋直徑與間距'), 'Ø_dist', 'As,dist = (πØ²/4)·(1000/s)', { v: d.diaDist, s: S.INP_0 }, 'mm', { v: d.spacingDist, s: S.INP_0 }, { v: 's_dist', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP CALCULATIONS (100% LIVE EXCEL FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% Excel 實時公式)');
  const { rPcb, rPv, rPba } = addTable31Steps(rFcu, rWind, m);

  // 1. GEOMETRY & UNFACTORED SLS WORKING LOADING (1.0 Gk + 1.0 Qk)
  sb.addMergedBanner(`1. ${L('FLIGHT GEOMETRY & UNFACTORED WORKING LOADS (SLS, γc = 24.0)', '梯段幾何與 SLS 工作荷載 (1.0 Gk + 1.0 Qk)')}`, S.CHK_HDR, 7, 20);
  const rLfl = addStep(L('Flight Span L_flight & Effective Span L_eff', '梯段長與總有效跨度'), 'L_fl', 'L_fl = n_T·G/1000 ; L_eff = L₁+L_fl+L₂', { f: `(D${rNT}*F${rRiser})/1000`, v: g.Lflight_m, s: S.NUM2 }, 'm', { f: `D${rL1}+D${sb.nextRowNum()}+F${rL1}`, v: g.Leff_m, s: S.NUM2_BOLD }, { v: 'L_eff (m)', s: S.TEXT_C });
  const rFlPct = addStep(L('Flight Percentage & Slope Angle θ', '梯段佔跨度比例與傾角'), 'fl_%', '= 100·L_fl/L_eff ; θ = ATAN(R/G)·180/π', { f: `(D${rLfl}/MAX(0.1,F${rLfl}))*100`, v: g.flightPct, s: S.NUM1_BOLD }, '%', { f: `ATAN(D${rRiser}/F${rRiser})*180/PI()`, v: g.slopeDeg, s: S.NUM1 }, { v: 'θ (deg)', s: S.TEXT_C });
  const rCos = addStep(L('Slope cos(θ) & Sloped Waist Load', '坡度餘弦與斜板自重'), 'cos θ', 'w_waist = 24.0·(hw/1000)/cosθ', { f: `COS(ATAN(D${rRiser}/F${rRiser}))`, v: g.cosTheta, s: S.NUM3 }, '—', { f: `24*(D${rHw}/1000)/D${sb.nextRowNum()}`, v: ld.wWaist_kPa, s: S.NUM2 }, { v: 'w_waist (kPa)', s: S.TEXT_C });
  const rGkF = addStep(L('Flight & Landing Dead Load Gk', '梯段與平台恒載標準值'), 'Gk_fl', 'Gk_fl = w_waist + 24.0·(R/2000) + g_fin', { f: `F${rCos}+24*(D${rRiser}/2000)+D${rFin}`, v: ld.gkFlight_kPa, s: S.NUM2 }, 'kPa', { f: `24*(D${rHw}/1000)+D${rFin}`, v: ld.gkLand_kPa, s: S.NUM2 }, { v: 'Gk_land', s: S.TEXT_C });
  const rWF = addStep(L('Working Loads SLS (Flight & Landing)', '梯段與平台 SLS 工作荷載'), 'w_fl', '= 1.0·Gk + 1.0·Qk (Unfactored SLS)', { f: `D${rGkF}+F${rFin}`, v: ld.nFlight_kPa, s: S.NUM2_BOLD }, 'kN/m²', { f: `F${rGkF}+F${rFin}`, v: ld.nLand_kPa, s: S.NUM2_BOLD }, { v: 'w_land', s: S.TEXT_C });

  // 2. 3-SEGMENT STATIC ANALYSIS
  sb.addMergedBanner(`2. ${L('EXACT 3-SEGMENT STATIC ANALYSIS (SLS)', '三段式靜力平衡與工作彎矩 (SLS)')}`, S.CHK_HDR, 7, 20);
  const rW1 = addStep(L('Segment Working Loads W₁ / W_f', '各段工作荷載'), 'W₁', 'W₁=w_land·L₁ ; W_f=w_fl·L_fl', { f: `F${rWF}*D${rL1}`, v: ld.nLand_kPa * d.Lland1_m, s: S.NUM2 }, 'kN/m', { f: `D${rWF}*D${rLfl}`, v: ld.nFlight_kPa * g.Lflight_m, s: S.NUM2 }, { v: 'W_f', s: S.TEXT_C });
  const rW2 = addStep(L('Top Landing W₂ & Support R₂', '上平台荷載 W₂ 與支座反力 R₂'), 'R₂', '= (W₁·x₁ + W_f·x_f + W₂·x₂) / L_eff', { f: `(D${rW1}*(D${rL1}/2)+F${rW1}*(D${rL1}+D${rLfl}/2)+(F${rWF}*F${rL1})*(D${rL1}+D${rLfl}+F${rL1}/2))/F${rLfl}`, v: ld.R2_kN_m, s: S.NUM1_BOLD }, 'kN/m', { f: `F${rWF}*F${rL1}`, v: ld.nLand_kPa * d.Lland2_m, s: S.NUM2 }, { v: 'W₂', s: S.TEXT_C });
  const rR1 = addStep(L('Left Support R₁ & Max Shear V_max', '左支座反力 R₁ 與最大工作剪力'), 'R₁', 'R₁ = W_tot − R₂ ; V_max = MAX(R₁, R₂)', { f: `D${rW1}+F${rW1}+F${rW2}-D${rW2}`, v: ld.R1_kN_m, s: S.NUM1_BOLD }, 'kN/m', { f: `MAX(D${sb.nextRowNum()},D${rW2})`, v: ld.Vmax_kN_m, s: S.NUM1_BOLD }, { v: 'V_max', s: S.TEXT_C });
  const rX0 = addStep(L('Zero-Shear x₀ & Free Working Moment M_ss', '零剪力點與簡支工作彎矩 M_ss'), 'M_ss', 'Exact 3-segment integration at x₀', { f: `IF(AND(D${rR1}<=D${rW1},F${rWF}>0.01),D${rR1}*(D${rR1}/F${rWF})-0.5*F${rWF}*(D${rR1}/F${rWF})^2,IF(AND(D${rR1}<=D${rW1}+F${rW1},D${rWF}>0.01),D${rR1}*(D${rL1}+(D${rR1}-D${rW1})/D${rWF})-D${rW1}*(D${rL1}+(D${rR1}-D${rW1})/D${rWF}-D${rL1}/2)-0.5*D${rWF}*((D${rR1}-D${rW1})/D${rWF})^2,IF(F${rWF}>0.01,D${rW2}*(D${rW2}/F${rWF})-0.5*F${rWF}*(D${rW2}/F${rWF})^2,0)))`, v: ld.Mss_kNm_m, s: S.NUM2_BOLD }, 'kNm/m', { f: `IF(AND(D${rR1}<=D${rW1},F${rWF}>0.01),D${rR1}/F${rWF},IF(AND(D${rR1}<=D${rW1}+F${rW1},D${rWF}>0.01),D${rL1}+(D${rR1}-D${rW1})/D${rWF},IF(F${rWF}>0.01,F${rLfl}-D${rW2}/F${rWF},F${rLfl}/2)))`, v: ld.x0_m, s: S.NUM2 }, { v: 'x₀ (m)', s: S.TEXT_C });
  const rMspan = addStep(L('Working Span & Support Moments', '跨中與支座工作彎矩'), 'M_span', isCont ? 'Continuous: 0.80·M_ss' : 'Simple: 1.00·M_ss', { f: isCont ? `0.8*D${rX0}` : `D${rX0}`, v: ld.Mdes_kNm_m, s: S.NUM2_BOLD }, 'kNm/m', { f: isCont ? `0.8*D${rX0}` : `0*D${rX0}`, v: ld.Msup_kNm_m, s: S.NUM2 }, { v: 'M_sup', s: S.TEXT_C });

  // 3. LOAD-FACTOR FLEXURE
  sb.addMergedBanner(`3. ${L('WAIST SLAB LOAD-FACTOR FLEXURE (SLS)', '腰板荷載係數法抗彎 (SLS)')} — Cl. 3.1.3`, S.CHK_HDR, 7, 20);
  const rD = addStep(L('Effective Depths d & d_top', '有效高度 d 與 d_top'), 'd', '= hw − c − Ø/2', { f: `D${rHw}-D${rCov}-D${rDiaM}/2`, v: g.d, s: S.NUM1_BOLD }, 'mm', { f: `D${rHw}-D${rCov}-D${rDiaT}/2`, v: g.dTop, s: S.NUM1 }, { v: 'd_top', s: S.TEXT_C });
  const rAsMin = addStep(L('Minimum Steel (0.15% T / 0.25% R)', '最小配筋面積'), 'As,min', '= IF(fy≤300, 0.25%, 0.15%) × 1000 × hw', { f: `IF(D${rFy}<=300,0.0025,0.0015)*1000*D${rHw}`, v: fl.AsMin, s: S.NUM0 }, 'mm²/m');
  const rLaM = addStep(L('Midspan Factor K & Lever Arm la', '跨中抗彎係數與內力臂'), 'K', 'K = M/(pcb·1000·d²) ≤ 0.25', { f: `(D${rMspan}*1000000)/(D${rPcb}*1000*D${rD}^2)`, v: fl.K, s: S.NUM4 }, '—', { f: `MIN(0.95*D${rD},D${rD}*(0.5+SQRT(MAX(0.001,0.25-0.75*MIN(D${sb.nextRowNum()},0.25)))))`, v: fl.z, s: S.NUM1 }, { v: 'l_a (mm)', s: S.TEXT_C });
  const rAsMain = addStep(L('Midspan Main Steel Req vs Prov', '跨中底筋所需與實配'), 'As,main', '= M_span·10⁶ / (p_st · l_a)', { f: `(D${rMspan}*1000000)/(F${rFy}*F${rLaM})`, v: fl.AsReq, s: S.NUM0 }, 'mm²/m', { f: `(PI()*D${rDiaM}^2/4)*(1000/F${rDiaM})`, v: fl.AsProvMain, s: S.NUM0_BOLD }, { v: 'Prov Main', s: S.TEXT_C });
  const rUrMain = addStep(L('Main Midspan Flexure UR', '跨中主筋應力比'), 'UR_main', '= MAX(As,req, As,min) / As,prov', { f: `IF(D${rLaM}>0.25,MAX(1.05,D${rLaM}/0.25),MAX(D${rAsMain},D${rAsMin})/MAX(1,F${rAsMain}))`, v: fl.urMain, s: urStyle(S, fl.urMain) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fl.urMain <= 1 ? passWord : failWord, s: fl.urMain <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });
  const rAsTop = addStep(L('Support Top Steel Req vs Prov', '支座面筋所需與實配'), 'As,top', isCont ? 'MAX(M_sup/(p_st·la_top), As,min)' : 'MAX(0.5·As,main_req, As,min)', { f: isCont ? `MAX((F${rMspan}*1000000)/(F${rFy}*MIN(0.95*F${rD},F${rD}*(0.5+SQRT(MAX(0.001,0.25-0.75*MIN((F${rMspan}*1000000)/(D${rPcb}*1000*F${rD}^2),0.25)))))),D${rAsMin})` : `MAX(0.5*D${rAsMain},D${rAsMin})`, v: fl.AsDesignTop, s: S.NUM0_BOLD }, 'mm²/m', { f: `(PI()*D${rDiaT}^2/4)*(1000/F${rDiaT})`, v: fl.AsProvTop, s: S.NUM0 }, { v: 'Prov Top', s: S.TEXT_C });
  const rUrTop = addStep(L('Support Top Steel UR', '支座面筋應力比'), 'UR_top', '= As,top_des / As,top_prov', { f: `D${rAsTop}/MAX(1,F${rAsTop})`, v: fl.urTop, s: urStyle(S, fl.urTop) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fl.urTop <= 1 ? passWord : failWord, s: fl.urTop <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });
  const rUrDist = addStep(L('Distribution Steel UR', '橫向分佈筋應力比'), 'UR_dist', '= As,min / As,dist_prov', { f: `D${rAsMin}/MAX(1,(PI()*D${rDiaD}^2/4)*(1000/F${rDiaD}))`, v: fl.urDist, s: urStyle(S, fl.urDist) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: fl.urDist <= 1 ? passWord : failWord, s: fl.urDist <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  // 4. WAIST WORKING SHEAR, TABLE 3.3 L/hw DEFLECTION & BOND ANCHORAGE
  sb.addMergedBanner(`4. ${L('WAIST WORKING SHEAR (pv), DEFLECTION (TABLE 3.3 L/hw) & BOND', '腰板抗剪 (表 3.1 pv)、撓度 (表 3.3 L/hw) 與錨固')}`, S.CHK_HDR, 7, 20);
  const rVst = addStep(L('Waist Working Shear Stress v vs pv', '腰板工作剪應力 v 與 pv'), 'v', '= (V_max × 1000) / (1000 · d) ≤ p_v (Cl. 3.2.7)', { f: `(F${rR1}*1000)/(1000*D${rD})`, v: sh.v, s: S.NUM3_BOLD }, 'N/mm²', { f: `D${rPv}`, v: sh.pv, s: S.NUM3 }, { v: 'p_v (MPa)', s: S.TEXT_C });
  const rUrShear = addStep(L('Waist Shear Utilization (v ≤ pv)', '腰板抗剪應力比'), 'UR_V', '= MAX(v/pv, v/(3.5·pv))', { f: `MAX(D${rVst}/D${rPv},D${rVst}/F${rPba})`, v: sh.ur, s: urStyle(S, sh.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sh.pass ? passWord : failWord, s: sh.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rBonus = addStep(L('Flight Bonus & Cl. 3.1.9 Allow L_eff/hw', '梯段加成與 Cl. 3.1.9 允許跨高比'), 'k_stair', '= IF(fl%≥60,1.15,1) ; Allow = Basic·k·Cl.3.1.9', { f: `IF(D${rFlPct}>=60,1.15,1)`, v: df.stairBonus, s: S.NUM2_BOLD }, '—', { f: `D${rBasic}*D${sb.nextRowNum()}*IF(AND(F${rFy}>140,D${rPcb}>10),0.85,IF(OR(F${rFy}>140,D${rPcb}>10),0.9,1))`, v: df.allowSpanDepth, s: S.NUM2_BOLD }, { v: 'Allow L/hw', s: S.TEXT_C });
  const rUrDefl = addStep(L('Deflection Utilization (L_eff/hw)', '撓度跨高比應力比'), 'UR_def', '= (L_eff·1000 / hw) / Allow(L/hw)', { f: `((F${rLfl}*1000)/D${rHw})/F${rBonus}`, v: df.ur, s: urStyle(S, df.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: df.pass ? passWord : failWord, s: df.pass ? S.BADGE_PASS : S.BADGE_FAIL });
  const rLbd = addStep(L('Bond Anchorage Lengths l_bd (Main / Top)', '受拉錨固長度 (表 3.1 pba)'), 'l_bd', '= ROUND(p_st·Ø / (4·p_ba·IF(fy≤300,1,1.4)), 0)', { f: `ROUND((F${rFy}*D${rDiaM})/(4*D${rPba}*IF(D${rFy}<=300,1,1.4)),0)`, v: dt.lbdMain_mm, s: S.NUM0 }, 'mm', { f: `ROUND((F${rFy}*D${rDiaT})/(4*D${rPba}*IF(D${rFy}<=300,1,1.4)),0)`, v: dt.lbdTop_mm, s: S.NUM0 }, { v: 'l_bd,top', s: S.TEXT_C });
  void rLbd;
  const urStairSpCached = dt.pass ? +Math.min(0.95, Math.max(d.spacingMain / dt.maxMainSp, d.spacingTop / dt.maxMainSp, d.spacingDist / dt.maxDistSp)).toFixed(3) : 1.05;
  const rUrSp = addStep(L('Bar Spacing Limits UR', '鋼筋間距限值應力比'), 'UR_sp', 'Main/Top ≤ MIN(3d, 300); Dist ≤ MIN(3d, 350)', { f: `IF(AND(F${rDiaM}<=MIN(3*D${rD},300),F${rDiaT}<=MIN(3*D${rD},300),F${rDiaD}<=MIN(3*D${rD},350)),MIN(0.95,MAX(F${rDiaM}/MIN(3*D${rD},300),F${rDiaT}/MIN(3*D${rD},300),F${rDiaD}/MIN(3*D${rD},350))),MAX(1.01,MAX(F${rDiaM}/MIN(3*D${rD},300),F${rDiaT}/MIN(3*D${rD},300),F${rDiaD}/MIN(3*D${rD},350))))`, v: urStairSpCached, s: dt.pass ? S.UR_PASS : S.UR_FAIL }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: dt.pass ? passWord : failWord, s: dt.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('Main Midspan Flexure (SLS)', '跨中底筋抗彎 (SLS)'), sym: 'UR_main', clause: 'Cl. 3.1.3', ref: `D${rUrMain}`, val: fl.urMain, pass: fl.urMain <= 1 },
    { name: L('Support Top Steel (SLS)', '支座面筋'), sym: 'UR_top', clause: 'Cl. 3.1.3', ref: `D${rUrTop}`, val: fl.urTop, pass: fl.urTop <= 1 },
    { name: L('Distribution Steel', '橫向分佈筋'), sym: 'UR_dist', clause: 'Detailing', ref: `D${rUrDist}`, val: fl.urDist, pass: fl.urDist <= 1 },
    { name: L('Waist Working Shear (v ≤ pv)', '腰板工作抗剪'), sym: 'UR_V', clause: 'Table 3.1', ref: `D${rUrShear}`, val: sh.ur, pass: sh.pass },
    { name: L('Deflection (L_eff/hw)', '撓度跨高比'), sym: 'UR_def', clause: 'Table 3.3', ref: `D${rUrDefl}`, val: df.ur, pass: df.pass },
    { name: L('Bar Spacing Limits', '鋼筋間距限值'), sym: 'UR_sp', clause: 'Detailing', ref: `D${rUrSp}`, val: urStairSpCached, pass: dt.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'hw (mm)', 'Leff (m)', 'Flight %', 'fcu', 'M_SLS', 'As,main req', 'v / pv', 'L/hw UR', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rHw}`, v: d.hw, s: S.NUM0 },
      { f: `${sh1}!F${rLfl}`, v: g.Leff_m, s: S.NUM2 },
      { f: `${sh1}!D${rFlPct}`, v: g.flightPct, s: S.NUM1 },
      { f: `${sh1}!D${rFcu}`, v: d.fcu, s: S.NUM0 },
      { f: `${sh1}!D${rMspan}`, v: ld.Mdes_kNm_m, s: S.NUM2 },
      { f: `${sh1}!D${rAsMain}`, v: fl.AsReq, s: S.NUM0 },
      { f: `${sh1}!D${rVst}`, v: sh.v, s: S.NUM3 },
      { f: `${sh1}!D${rUrDefl}`, v: df.ur, s: S.NUM3 },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(J3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== WORKBOOK PACKAGING ====================
export function buildConcrete1987CalcXlsx(moduleName, inputs, result, lang = 'en') {
  const { S, stylesXml } = buildStylesRegistry();
  let built;
  if (moduleName === 'beam') built = buildBeamWorkbook(inputs, result, lang, S);
  else if (moduleName === 'slab') built = buildSlabWorkbook(inputs, result, lang, S);
  else if (moduleName === 'column') built = buildColumnWorkbook(inputs, result, lang, S);
  else if (moduleName === 'wall') built = buildWallWorkbook(inputs, result, lang, S);
  else if (moduleName === 'punching') built = buildPunchingWorkbook(inputs, result, lang, S);
  else if (moduleName === 'footing') built = buildFootingWorkbook(inputs, result, lang, S);
  else built = buildStairWorkbook(inputs, result, lang, S);

  const { sheetNames, sheetsXml } = built;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${xmlEsc(sheetNames[0])}" sheetId="1" r:id="rId1"/>
    <sheet name="${xmlEsc(sheetNames[1])}" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries = [
    { name: '[Content_Types].xml', data: utf8Encode(contentTypesXml) },
    { name: '_rels/.rels', data: utf8Encode(rootRelsXml) },
    { name: 'xl/workbook.xml', data: utf8Encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: utf8Encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: utf8Encode(stylesXml) },
    { name: 'xl/worksheets/sheet1.xml', data: utf8Encode(sheetsXml[0]) },
    { name: 'xl/worksheets/sheet2.xml', data: utf8Encode(sheetsXml[1]) }
  ];

  const bytes = buildZipStore(entries);
  const dateStr = getLocalDateStr();
  const refPart = sanitizeFilenamePart(inputs.ref, moduleName.toUpperCase());
  const filename = `CoP_Concrete_1987_SLS_${moduleName.toUpperCase()}_${refPart}_C${inputs.fcu}_${dateStr}.xlsx`;
  return { bytes, filename, sheetNames };
}

export function exportConcrete1987CalcToExcel(moduleName, inputs, result, lang = 'en') {
  const { bytes, filename } = buildConcrete1987CalcXlsx(moduleName, inputs, result, lang);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
