'use strict';
// GitHub Actions token reads only this repository's release; the service token can
// import only an artifact whose manifest verifies with the publisher key on VPS.
const fs=require('node:fs');
async function main(){
    const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));let release=event.release;
    if(!release){
        const tag=process.env.RELEASE_TAG;
        if(!tag)throw Error('Release event or RELEASE_TAG is required');
        const repository=process.env.GITHUB_REPOSITORY;
        const response=await fetch(`https://api.github.com/repos/${repository}/releases/tags/${encodeURIComponent(tag)}`,{headers:{authorization:'Bearer '+process.env.GITHUB_TOKEN,accept:'application/vnd.github+json','x-github-api-version':'2022-11-28'},signal:AbortSignal.timeout(60000)});
        if(!response.ok)throw Error('GitHub release lookup failed '+response.status);
        release=await response.json();
    }
    if(!release||release.draft||release.prerelease)throw Error('Publish a stable GitHub Release with signed assets');
    const origin=process.env.CPS_UPDATE_ORIGIN||'https://api.codex-2d7103cc.168-222-254-10.sslip.io';
    if(new URL(origin).protocol!=='https:')throw Error('HTTPS required');
    const assets=release.assets||[],manifest=assets.find(a=>a.name==='release.json');if(!manifest)throw Error('Signed release.json is required');
    async function asset(a){const r=await fetch(a.url,{headers:{authorization:'Bearer '+process.env.GITHUB_TOKEN,accept:'application/octet-stream','x-github-api-version':'2022-11-28'},signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('GitHub asset download failed '+r.status);return Buffer.from(await r.arrayBuffer());}
    const signed=JSON.parse((await asset(manifest)).toString('utf8')),payload=JSON.parse(signed.signedPayload),binary=assets.find(a=>a.name===payload.file);
    if(!binary||binary.size!==payload.bytes||payload.bytes>100*1024*1024)throw Error('Release executable missing or wrong size');
    const raw=await asset(binary),hash=require('node:crypto').createHash('sha256').update(raw).digest('hex');if(hash!==payload.sha256||raw.length!==payload.bytes)throw Error('GitHub artifact hash mismatch');
    async function post(path,body){const r=await fetch(origin+'/updates/import/'+path,{method:'POST',redirect:'error',headers:{authorization:'Bearer '+process.env.CPS_RELEASE_IMPORT_TOKEN,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});const result=await r.json();if(!r.ok)throw Error('Release import failed '+r.status+' '+result.error?.code);return result;}
    const result=await post('start',{...signed,notes:(release.body||'').slice(0,4000)});
    if(!result.published){try{for(let offset=result.uploaded||0;offset<raw.length;offset+=16000)await post(result.id+'/upload',{offset,data:raw.subarray(offset,offset+16000).toString('base64')});await post(result.id+'/publish',{});}catch(error){const current=await post('start',signed);if(!current.published)throw error;}}
    process.stdout.write(JSON.stringify({version:payload.version,edition:payload.edition||payload.channel,mandatory:payload.mandatory,id:result.id})+'\n');
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exit(1);});
module.exports={main};
