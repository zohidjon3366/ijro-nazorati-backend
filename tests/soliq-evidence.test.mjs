import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import * as evidence from '../soliq-evidence.js';

test('valid calendar and consistent Tashkent month across offsets/formats', () => {
  const {readEvidenceTime:t} = evidence;
  assert.deepEqual(t('2026-08-31T20:00:00Z'), {instant:'2026-08-31T20:00:00.000Z',localDate:'2026-09-01',month:'2026-09'});
  assert.equal(t('1.9.2026 1:00:00').instant, '2026-08-31T20:00:00.000Z');
  assert.equal(t('2026-09-01T01:00').month, '2026-09');
  assert.equal(t('2026-09-01').localDate, '2026-09-01');
  assert.ok(t('2028-02-29T00:00+05:00'));
  for (const value of ['','2026-02-31','2026-02-29','2026-08-32','2026-08-01T24:01:00','01.09.2026 12:00:61','2026-05-01T10:00+00:79']) assert.equal(t(value),null,value);
});

test('status conflicts and missing external status stay in review; known old unknown still works', () => {
  const r=(raw,observed)=>evidence.reconcileEvidenceStatus(raw,observed,['accepted','accepted_on_time','accepted_late','problem','pending']);
  assert.equal(r('accepted','problem').reason,'review_status_conflict');
  assert.equal(r('accepted','unknown').reason,'review_status_unknown');
  assert.equal(r('accepted_on_time','accepted_late').reason,'review_status_conflict');
  assert.equal(r('accepted','accepted_late').group,'accepted_late');
  assert.equal(r('unknown','accepted_on_time').group,'accepted_on_time');
});

test('ranking rejects ties, same-company queue survives errors, stable digest ignores key order', async () => {
  const {uniqueAtBestRank,serialByKey,evidenceDigest}=evidence;
  assert.deepEqual(uniqueAtBestRank([2,2,1],x=>x),{item:null,ambiguous:true});
  assert.deepEqual(uniqueAtBestRank([2,1,1],x=>x),{item:2,ambiguous:false});
  const run=serialByKey(),calls=[];
  const a=run('one',async()=>{calls.push(1); throw Error('synthetic');});
  const b=run('one',async()=>{calls.push(2); return 'next';});
  await assert.rejects(a,/synthetic/);
  assert.equal(await b,'next');
  assert.deepEqual(calls,[1,2]);
  assert.equal(evidenceDigest({b:0,a:[1,4]}),evidenceDigest({a:[1,4],b:0}));
});

test('only received/failed processing is replayable automatically',()=>{
  assert.equal(evidence.shouldRetryImport({processed_at:null,auto_action:'received'}),true);
  assert.equal(evidence.shouldRetryImport({processed_at:'t',auto_action:'error'}),true);
  assert.equal(evidence.shouldRetryImport({processed_at:'t',auto_action:'auto_approved'}),false);
  assert.equal(evidence.shouldRetryImport({processed_at:'t',auto_action:'bank_executed_review'}),false);
});

function fakeDb(tables){
  return {from(table) {
    const rows=tables[table]||[];
    let mode='select',payload, filters=[];
    const execute=()=> {
      const chosen=rows.filter(row=>filters.every(([k,value])=>row[k]===value));
      if (mode==='update'){for(const r of chosen)Object.assign(r,payload);return {data:chosen,error:null};}
      if (mode==='insert'){const r={id:table+'-'+(rows.length+1),...payload};rows.push(r);return {data:[r],error:null};}
      return {data:chosen,error:null};
    };
    const q={
      select(){return q;},eq(k,v){filters.push([k,v]);return q;},order(){return q;},
      insert(p){mode='insert';payload=p;return q;},update(p){mode='update';payload=p;return q;},
      single:async()=>{const r=execute();return {...r,data:r.data[0]||null};},
      maybeSingle:async()=>{const r=execute();return {...r,data:r.data[0]||null};},
      then:(done,fail)=>Promise.resolve(execute()).then(done,fail)
    };
    return q;
  }};
}

async function fixture(){
  const source = await readFile(new URL('../server.js',import.meta.url),'utf8');
  const tables={
    tasks:[], monitoring_imports:[], app_users:[],
    companies:[{id:'company',tin:'100000001',name:'Test'}],
    monitoring_report_mappings:[{id:'report-map',report_pattern:'QQS',match_mode:'exact',control_item_id:'report-item',is_active:true}],
    monitoring_tax_mappings:[{id:'payment-map',tax_code:'1',control_item_id:'payment-item',is_active:true}]
  };
  const items=[{id:'report-item',name:'QQS hisobot'},{id:'payment-item',name:'QQS to‘lov'}];
  const history=[];
  const ctx=vm.createContext({
    ...evidence, createHash, console,
    app:{get(){},post(){},delete(){},listen(){}},
    supabase:fakeDb(tables),
    cleanText:x=>String(x??'').trim(),
    readControlItems:async()=>items, fetchAllRows:async(t,_x,opts)=>tables[t].filter(r=>opts.eq.every(([k,v])=>r[k]===v)),
    getById:async()=>null, defaultActorId:async()=>null,
    extractControlMarkerParts:x=>{const m=/Oy: (\S+)[\s\S]*?BandID: ([^\r\n]+)/.exec(x);return m?{month:m[1],bandId:m[2]}:null;},
    extractControlMarkerBlockFromTask:()=>'', appendControlMarkerIfMissing:x=>x,
    addTaskHistory:async(...a)=>{history.push(a);}, invalidateBootstrapCache:()=>{},
    isTaskDoneServer:x=>x==='Direktor tasdiqladi'||x==='Bajarildi',
    SOLIQ_MONITOR_CREATE_MISSING_TASK:true, SOLIQ_MONITOR_AUTO_ASSIGNEE_IDS:[], SOLIQ_MONITOR_AUTO_ASSIGNEE_NAMES:[],
    SOLIQ_MONITOR_AUTO_STATUS:'Direktor tasdiqladi', SOLIQ_MONITOR_NOTIFY_CUSTOMER:false, SOLIQ_MONITOR_ACCEPTED_SYNC_ANY_ASSIGNEE:true,
    SOLIQ_MONITOR_NOTIFY_PROBLEMS:false, PORT:0
  });
  vm.runInContext(source.slice(source.indexOf('const UZ_CYR_TO_LAT =')),ctx);
  return { tables, history, process:vm.runInContext('processDirectSoliqEvent',ctx) };
}

const company={tin:'100000001',name:'Test'};
const report=(id,data={})=>({event_id:id,event_type:'accepted_report',company,observed_at:'2026-09-02T11:00Z',data:{
  name:'QQS',period:'2026-08',sent_at:'2026-08-31T20:30:00Z',status_group:'unknown',external_status:'Қабул қилинган ўз вақтида',...data
}});
const payment=(id,data={})=>({event_id:id,event_type:'tax_payment',company,observed_at:'2026-09-02T11:00Z',data:{
  tax_code:'001',payment_no:'00101',payment_date:'2026-08-31T20:30:00Z',external_status:'Bank tomonidan to‘langan',amount:600000,liability_period:'2026-08',...data
}});

test('report month/date/status, ambiguous tasks and identical replay against the actual orchestrator',async()=>{
  const f=await fixture();
  let r=(await f.process(report('r1'))).result;
  assert.equal(r.import.report_period,'2026-08');
  assert.equal(r.import.control_month,'2026-09');
  assert.equal(r.import.checked_at,'2026-09-02T11:00:00.000Z');
  assert.equal(r.import.auto_action,'created_auto_approved');
  assert.equal((await f.process(report('r1'))).result.duplicate,true);
  assert.equal(f.tables.tasks.length,1);
  assert.equal(f.history.length,2);
  r=(await f.process(report('r2',{sent_at:null}))).result;
  assert.equal(r.import.auto_action,'review_execution_date');
  assert.equal(r.import.control_month,null);
  r=(await f.process(report('r3',{status_group:'accepted',external_status:'Rad etildi'}))).result;
  assert.equal(r.import.auto_action,'review_status_conflict');
  f.tables.tasks.push({...f.tables.tasks[0],id:'another'});
  r=(await f.process(report('r4'))).result;
  assert.equal(r.import.auto_action,'review_task_ambiguous');
  assert.equal(f.tables.tasks.length,2);
});

test('separate orders and liability periods preserve bank evidence without completing taxes',async()=>{
  const f=await fixture();
  const a=(await f.process(payment('p1'))).result;
  assert.equal(a.import.report_period,'2026-08');
  assert.equal(a.import.control_month,'2026-09');
  assert.equal(a.import.amount,600000);
  assert.equal(a.import.payment_date,'2026-09-01');
  assert.equal(a.import.auto_action,'bank_executed_review');
  assert.equal(a.settlement,'unverified');
  const b=(await f.process(payment('p2',{payment_no:'00102',amount:400000,external_status:'Not paid'}))).result;
  assert.equal(b.import.auto_action,'payment_pending');
  const c=(await f.process(payment('p3',{payment_no:'00102',amount:400000}))).result;
  assert.equal(c.import.auto_action,'bank_executed_review');
  const d=(await f.process(payment('p4',{payment_no:'00101',amount:700000,liability_period:'2026-07'}))).result;
  assert.equal(d.import.report_period,'2026-07');
  assert.equal((await f.process(payment('p1'))).result.duplicate,true);
  assert.equal(f.tables.monitoring_imports.length,4);
  assert.equal(f.tables.tasks.length,0);
  assert.equal(f.history.length,0);
  const conflict=(await f.process(payment('p1',{amount:1}))).result;
  assert.equal(conflict.import.auto_action,'review_event_conflict');
  assert.equal(conflict.import.amount,600000);
});
