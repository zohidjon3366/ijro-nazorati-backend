import { createHash } from 'node:crypto';

const TASHKENT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit'
});

export function validMonth(value) {
  return /^20\d{2}-(0[1-9]|1[0-2])$/.test(String(value || ''));
}
export function validDate(value) {
  const s = String(value || '');
  if (!/^(20\d{2})-\d{2}-\d{2}$/.test(s)) return false;
  const n = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === s;
}

// Both date-only and timestamp sources use the same execution calendar. ISO
// without an offset and the desktop dd.mm.yyyy form are local Tashkent values.
export function readEvidenceTime(value) {
  const s = String(value ?? '').trim();
  let date, hour, minute, second, milli, zone;
  let m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/i.exec(s);
  if (m) {
    [,date,hour,minute,second,milli,zone] = m;
  } else {
    m = /^(\d{1,2})([.\/-])(\d{1,2})\2(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (!m) return null;
    date = m[4] + '-' + m[3].padStart(2,'0') + '-' + m[1].padStart(2,'0');
    [, , , , , hour, minute, second] = m;
  }
  if (!validDate(date) || Number(hour || 0) > 23 || Number(minute || 0) > 59 || Number(second || 0) > 59) return null;
  if (zone && zone.toUpperCase() !== 'Z' && (Number(zone.slice(1,3)) > 23 || Number(zone.slice(4)) > 59)) return null;
  const timestamp = date + 'T' + String(hour || '00').padStart(2,'0') + ':' + (minute || '00') + ':' + (second || '00') + (milli || '') + (zone?.toUpperCase() || '+05:00');
  const instant = new Date(timestamp);
  if (!Number.isFinite(+instant)) return null;
  const parts = Object.fromEntries(TASHKENT.formatToParts(instant).map(p => [p.type,p.value]));
  const localDate = parts.year + '-' + parts.month + '-' + parts.day;
  return { instant: instant.toISOString(), localDate, month: localDate.slice(0,7) };
}

const ACCEPTED = new Set(['accepted','accepted_on_time','accepted_late']);
export function reconcileEvidenceStatus(supplied, observed, allowed) {
  const incoming = String(supplied || '').trim();
  if (!observed || observed === 'unknown' || !allowed.includes(observed)) return { group:'unknown', reason:'review_status_unknown' };
  if (incoming && incoming !== 'unknown' && (!allowed.includes(incoming) ||
      (incoming !== observed && !(ACCEPTED.has(incoming) && ACCEPTED.has(observed) && (incoming === 'accepted' || observed === 'accepted'))))) {
    return { group:'unknown', reason:'review_status_conflict' };
  }
  return { group:observed, reason:null };
}

export function uniqueAtBestRank(candidates, score, minimum = 1) {
  let top = -Infinity;
  let matches = [];
  for (const item of candidates) {
    const n = score(item);
    if (n < minimum || !Number.isFinite(n)) continue;
    if (n > top) { top = n; matches = [item]; }
    else if (n === top) matches.push(item);
  }
  return { item:matches.length === 1 ? matches[0] : null, ambiguous:matches.length > 1 };
}

export function serialByKey() {
  const locks = new Map();
  return async (key, fn) => {
    const previous = locks.get(key) || Promise.resolve();
    const next = previous.catch(()=>{}).then(fn);
    locks.set(key, next);
    try { return await next; }
    finally { if (locks.get(key) === next) locks.delete(key); }
  };
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}
export function evidenceDigest(value) {
  return createHash('sha256').update(JSON.stringify(canonical(value ?? null))).digest('hex');
}

export function shouldRetryImport(row) {
  return !!row && (!row.processed_at || row.auto_action === 'received' || row.auto_action === 'error');
}

// Bank orders are observations of execution, not settlement of an assessed
// liability, even when a payment uses every required code. The current import
// schema has no authoritative liability amount or confirmed allocation.
export function bankEvidenceAction(group) {
  if (group === 'paid') return 'bank_executed_review';
  if (group === 'rejected') return 'review_payment_rejected';
  if (group === 'pending') return 'payment_pending';
  return 'review_status_unknown';
}
