// «نور الوقت» must read a mosque account's times the same way as a guest's.
// Run: bun tests/prayer-keys.mjs
import assert from 'node:assert/strict';
import {computePrayers,fromSchedule} from '../lib/prayer-calc.ts';

const FARD=['fajr','dhuhr','asr','maghrib','isha'];
const day='2026-12-28';
const guest=computePrayers(day,33.5571,35.3729);
// The server sends the mosque's times with capitalised keys and 24-hour clocks.
const server=guest.map(p=>{const d=new Date(p.at);const hh=String((d.getUTCHours()+2)%24).padStart(2,'0'),mm=String(d.getUTCMinutes()).padStart(2,'0');
 return {key:p.key[0].toUpperCase()+p.key.slice(1),name:p.name,time:hh+':'+mm,at:p.at}});
const to12=t=>{const [h,m]=t.split(':').map(Number);return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'ص':'م'}`};
const account=fromSchedule(server,to12);

const entered=(list,now)=>FARD.filter(k=>{const t=list.find(p=>p.key===k)?.at;return t!==undefined&&t<=now});
const at=(list,k)=>list.find(p=>p.key===k)?.at;
for(const now of [at(guest,'fajr')+60000,at(guest,'asr')+60000,at(guest,'isha')+3600000]){
 assert.deepEqual(entered(account,now),entered(guest,now),'same prayers due at '+new Date(now).toISOString());
}
assert.deepEqual(account.map(p=>p.key),guest.map(p=>p.key),'same keys');
assert.equal(at(account,'maghrib'),at(guest,'maghrib'),'maghrib known for accounts');
// Before the fix the account's keys did not match, so nothing was ever due.
assert.deepEqual(entered(server,at(guest,'isha')+3600000),[],'raw server keys match nothing');
console.log('prayer-keys: guest and account agree');
