import { createHash } from 'node:crypto';

export function reminderDeliveryKey(key, recipient) {
  return createHash('sha256').update(JSON.stringify([String(key), String(recipient)])).digest('hex');
}

export function makeReminderDelivery({reserve,send,now=Date.now,warn=()=>{}}) {
  const active = new Map();
  const lifetime = 14 * 86400000;
  return async (key, recipients, body) => {
    const started = now();
    for (const [id,ts] of active) if (ts!==null && started-ts>lifetime) active.delete(id);
    let sent = 0;
    for (const recipient of new Set(recipients.filter(Boolean).map(String))) {
      const id = reminderDeliveryKey(key,recipient);
      if (active.has(id)) continue;
      active.set(id,null);
      let claimed = false;
      try {
        if (reserve && !(await reserve(id))) {
          active.set(id,started);
          continue;
        }
        claimed = true;
        const result = await send(recipient,body);
        if (result?.ok) sent++;
        else warn('Telegram delivery not confirmed',id);
      } catch {
        warn(claimed?'Telegram delivery outcome unknown':'Reminder reservation unavailable',id);
      } finally {
        // Without a successful claim, a later scan may retry the reservation.
        // After a send attempt, never resend automatically when outcome is uncertain.
        if (claimed) active.set(id,started);
        else if (active.get(id)===null) active.delete(id);
      }
    }
    return sent;
  };
}

export function isExistingReminder(error) {
  if (!error) return false;
  return /^(?:Duplicate|ResourceAlreadyExists|KeyAlreadyExists)$/i.test(String(error.error||error.code||'')) ||
    /already exists|duplicate/i.test(String(error.message||''));
}
