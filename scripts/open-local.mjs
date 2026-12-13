import {spawn} from 'node:child_process';
import {createHmac,randomBytes} from 'node:crypto';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseEnv} from 'node:util';
import {setTimeout} from 'node:timers/promises';
const port=Number(process.argv[2]??3000);
if(!Number.isInteger(port)||port<3000||port>3010)throw new Error('Invalid local preview port.');
const origin=`http://127.0.0.1:${port}`;
const admin=process.argv.includes('--admin');
const route=admin?'/admin/login':'/';
const browserPath=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
 .filter(Boolean).map(folder=>join(folder,'Google','Chrome','Application','chrome.exe')).find(existsSync);
for(let i=0;i<40;i++){
 try{
  const result=await fetch(origin+route,{signal:AbortSignal.timeout(3000)});
  await result.body?.cancel();
  if(result.ok){
   let url=origin+route;
   if(admin){
    const local=parseEnv(await readFile(new URL('../.env.local',import.meta.url),'utf8'));
    if(local.SHASPER_DEMO==='1'&&local.SHASPER_SECRET&&local.SHASPER_ADMIN_PASSWORD){
     const challenge=`${Date.now()+180000}.${randomBytes(16).toString('hex')}`;
     const signature=createHmac('sha256',local.SHASPER_SECRET).update(`owner-launch:${origin}:${challenge}:${local.SHASPER_ADMIN_PASSWORD}`).digest('base64url');
     url+='#launch='+challenge+'.'+signature;
    }
   }
   const browser=spawn(browserPath??'rundll32.exe',browserPath?['--new-tab',url]:['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore'});
   browser.on('error',()=>console.log('Open the preview manually at '+origin+route));
   browser.unref();
   break;
  }
 }catch{/* Wait for the local server to finish initializing. */}
 await setTimeout(1500);
}
