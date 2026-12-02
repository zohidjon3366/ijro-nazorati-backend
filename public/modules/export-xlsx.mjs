// Small, offline Office Open XML writer for simple tabular exports.
// Treat user-provided data as literal text, never as spreadsheet formulae.
const enc = new TextEncoder();
function xml(value) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function col(i) {
  let c = '';
  for (i += 1; i; i = Math.floor((i - 1) / 26)) c = String.fromCharCode(65 + (i - 1) % 26) + c;
  return c;
}
function crc32(data) {
  let crc = 0xFFFFFFFF;
  for (const x of data) {
    crc ^= x;
    for (let i=0;i<8;i++) crc = ((crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0)) >>> 0;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function zip(files) {
  const blocks=[], directory=[];
  let offset=0,total=0;
  for (const [name,value] of Object.entries(files)) {
    const key=enc.encode(name), data=enc.encode(value), crc=crc32(data);
    const head=new Uint8Array(30+key.length), h=new DataView(head.buffer);
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);
    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,key.length,true);head.set(key,30);
    const dir=new Uint8Array(46+key.length), d=new DataView(dir.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);
    d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,key.length,true);d.setUint32(42,offset,true);dir.set(key,46);
    blocks.push(head,data);directory.push(dir);offset+=head.length+data.length;total+=dir.length;
  }
  const end=new Uint8Array(22), e=new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,directory.length,true);e.setUint16(10,directory.length,true);e.setUint32(12,total,true);e.setUint32(16,offset,true);
  return new Blob([...blocks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relDoc='http://schemas.openxmlformats.org/package/2006/relationships';
const prefix='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export function makeWorkbook({sheetName='Nazorat jadvali', rows, widths=[]}) {
  if (!Array.isArray(rows) || !rows.length || rows.length>100001 || !rows[0].length || rows[0].length>300 || rows.some(r=>r.length!==rows[0].length)) throw new Error('Eksport jadvali bo‘sh yoki juda katta.');
  const dim='A1:'+col(rows[0].length-1)+rows.length;
  const fmt=v=>Array.from(String(v??'')).slice(0,32767).join('');
  const grid=rows.map((r,y)=>'<row r="'+(y+1)+'">'+r.map((v,x)=>{
    const p=col(x)+(y+1), st=y===0?' s="1"':'';
    return typeof v==='number'&&Number.isFinite(v)&&y>0?'<c r="'+p+'"'+st+'><v>'+v+'</v></c>':
    '<c r="'+p+'"'+st+' t="inlineStr"><is><t xml:space="preserve">'+xml(fmt(v))+'</t></is></c>';
  }).join('')+'</row>').join('');
  const cols=rows[0].map((_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(70,Math.max(13,Number(widths[i])||23))+'" customWidth="1"/>').join('');
  const files={
    '[Content_Types].xml':prefix+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':prefix+'<Relationships xmlns="'+relDoc+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/_rels/workbook.xml.rels':prefix+'<Relationships xmlns="'+relDoc+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
    'xl/workbook.xml':prefix+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="'+xml(sheetName.slice(0,31))+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/styles.xml':prefix+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF244A71"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':prefix+'<worksheet xmlns="'+ns+'"><dimension ref="'+dim+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>'+cols+'</cols><sheetData>'+grid+'</sheetData><autoFilter ref="'+dim+'"/></worksheet>'
  };
  return zip(files);
}
