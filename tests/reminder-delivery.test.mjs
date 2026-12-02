import test from 'node:test';
import assert from 'node:assert/strict';
import {makeReminderDelivery,isExistingReminder} from '../lib/reminder-delivery.mjs';
test('dedupe separates recipients and survives a restart with a shared reserve store',async()=>{
 const seen=new Set(), sent=[];
 const reserve=async id=>{if(seen.has(id))return false;seen.add(id);return true;};
 const build=()=>makeReminderDelivery({reserve,send:async id=>{sent.push(id);return{ok:true};}});
 const old=build();
 assert.equal(await old('daily:09:00',['A','B','A'],'text'),2);
 assert.equal(await build()('daily:09:00',['A','B'],'text'),0);
 assert.deepEqual(sent,['A','B']);
 assert.equal(await build()('daily:17:30',['A'],'text'),1);
});
test('uncertain sends are not replayed automatically; duplicate storage errors differ from unavailable',async()=>{
 let attempts=0;
 const d=makeReminderDelivery({send:async()=>{attempts++;throw Error('timeout');}});
 assert.equal(await d('daily',['A'],'text'),0);
 assert.equal(await d('daily',['A'],'text'),0);
 assert.equal(attempts,1);
 assert.equal(isExistingReminder({message:'The resource already exists'}),true);
 assert.equal(isExistingReminder({message:'Network unavailable'}),false);
});
