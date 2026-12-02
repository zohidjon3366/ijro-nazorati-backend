import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorkbook} from '../public/modules/export-xlsx.mjs';

test('Excel export creates real XLSX and writes literal user-entered formulas',async()=>{
 const b=makeWorkbook({rows:[['STIR','Holat','Miqdor'],['001234567','=1+2 & <izoh>',300]]});
 const bytes=Buffer.from(await b.arrayBuffer());
 assert.equal(bytes.readUInt32LE(0),0x04034b50);
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
 const parts=new Map();
 for(let i=0;bytes.readUInt32LE(i)===0x04034b50;){
   const sz=bytes.readUInt32LE(i+18), n=bytes.readUInt16LE(i+26), at=i+30+n;
   parts.set(bytes.toString('utf8',i+30,at),bytes.toString('utf8',at,at+sz));
   i=at+sz;
 }
 const sheet=parts.get('xl/worksheets/sheet1.xml');
 assert.match(sheet,/t="inlineStr"[\s\S]*001234567/);
 assert.match(sheet,/>=1\+2 &amp; &lt;izoh&gt;</);
 assert.match(sheet,/<c r="C2"><v>300<\/v><\/c>/);
 assert.doesNotMatch(sheet,/<f[\s>]/);
 assert.match(sheet,/<autoFilter ref="A1:C2"/);
 assert.match(sheet,/<pane ySplit="1"/);
});
test('unsafe dimensions and unequal rows fail clearly',()=>{
 assert.throws(()=>makeWorkbook({rows:[]}));
 assert.throws(()=>makeWorkbook({rows:[['a','b'],['c']]}));
});
