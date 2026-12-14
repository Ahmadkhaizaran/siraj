import {SERVICES,type Service,type ServiceFlags} from './service-controls';
/** Per-person exceptions the platform owner sets. 'on' opens a service for one person even when it is off
 * for everyone else (early access); 'off' closes it for that person only. Stored as one settings row. */
export const GRANTS_KEY='access-grants:v1';
/** Saving stays closed until the owner approves keeping this row in the database. */
export const GRANTS_WRITES=false;
export type Grant={on?:Service[];off?:Service[]};
export type Grants={users:Record<string,Grant>};
export const emptyGrants=():Grants=>({users:{}});
const KEYS=new Set<string>(SERVICES.map(s=>s[0]));
export function parseGrants(raw?:string|null):Grants{
 try{const g=raw?JSON.parse(raw):null;return g&&typeof g==='object'&&g.users&&typeof g.users==='object'?g:emptyGrants()}catch{return emptyGrants()}
}
export function applyGrants(flags:ServiceFlags,grants:Grants,uid?:string):ServiceFlags{
 const g=uid?grants.users[uid]:undefined;if(!g)return flags;
 const out={...flags};for(const k of g.on||[])out[k]=true;for(const k of g.off||[])out[k]=false;return out;
}
export function validGrants(v:any):v is Grants{
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>k!=='users'))return false;
 if(!v.users||typeof v.users!=='object'||Array.isArray(v.users))return false;
 return Object.values(v.users).every((g:any)=>g&&typeof g==='object'&&!Array.isArray(g)&&Object.keys(g).every(k=>k==='on'||k==='off')
  &&['on','off'].every(k=>g[k]===undefined||Array.isArray(g[k])&&g[k].every((s:any)=>typeof s==='string'&&KEYS.has(s))));
}
export type GrantState='default'|'on'|'off';
export function grantState(grants:Grants,uid:string,key:Service):GrantState{const g=grants.users[uid];return g?.on?.includes(key)?'on':g?.off?.includes(key)?'off':'default'}
export function setGrant(grants:Grants,uid:string,key:Service,state:GrantState):Grants{
 const g=grants.users[uid]||{},on=(g.on||[]).filter(k=>k!==key),off=(g.off||[]).filter(k=>k!==key);
 if(state==='on')on.push(key);if(state==='off')off.push(key);
 const users={...grants.users};if(on.length||off.length)users[uid]={...(on.length?{on}:{}),...(off.length?{off}:{})};else delete users[uid];
 return {users};
}
