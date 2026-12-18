// Same bundle as build-edge.mjs, built with Bun so no node_modules are needed.
// Usage: SIRAJ_BACKEND_KEY_HASH=<64 hex> bun deployment/supabase/build-edge-bun.mjs
import {mkdir} from 'node:fs/promises';
const hash=process.env.SIRAJ_BACKEND_KEY_HASH||'';
if(!/^[0-9a-f]{64}$/.test(hash))throw new Error('Set SIRAJ_BACKEND_KEY_HASH to the SHA256 hash of the backend key.');
const root=new URL('../../',import.meta.url).pathname;
const entry=(await Bun.file(root+'deployment/supabase/edge-entry.ts').text()).replace('__SIRAJ_BRIDGE_KEY_HASH__',hash);
await Bun.write(root+'deployment/supabase/.edge-entry.build.ts',entry);
const result=await Bun.build({
 entrypoints:[root+'deployment/supabase/.edge-entry.build.ts'],target:'browser',format:'esm',minify:false,
 external:['npm:postgres@3.4.7'],
 plugins:[{name:'no-cloudflare-runtime',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'cloudflare',namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const env={}',loader:'js'}))}}],
});
if(!result.success){console.error(result.logs.map(String).join('\n'));process.exit(1)}
await mkdir(root+'outputs/supabase-edge',{recursive:true});
await Bun.write(root+'outputs/supabase-edge/index.js',result.outputs[0]);
console.log('Built Supabase backend with Bun. Only the key hash is embedded.');
