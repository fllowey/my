const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
const {createApplication}=require('../server.cjs');
const http=require('node:http');
const vm=require('node:vm');

test('Демо требует подключённый Telegram и согласие; сбой доставки не теряет заявку',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'tochka-demo-tests-')),apps=[],messages=[];let failTelegram=false;
  const ctx={window:{}};vm.runInNewContext(await fs.readFile(path.join(__dirname,'..','config.js'),'utf8'),ctx);
  const settings=JSON.parse(JSON.stringify(ctx.window.SITE));settings.bookingEnabled=true;settings.demo=true;
  await fs.writeFile(path.join(dir,'settings.json'),JSON.stringify(settings));
  t.after(async()=>{for(const app of apps)if(app.server.listening)await new Promise(resolve=>app.server.close(resolve));if(!path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep))throw new Error('Unsafe test cleanup');await fs.rm(dir,{recursive:true,force:true});});
  async function start(){const app=createApplication({dataDir:dir,fetch:async(url,options)=>{if(failTelegram)throw new Error('Offline');messages.push(JSON.parse(options.body));return {ok:true,json:async()=>({ok:true,result:{message_id:1}})};}});apps.push(app);await app.ready;await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));return {app,base:'http://127.0.0.1:'+app.server.address().port};}
  const input={method:'email',contact:'demo@example.com',consent:true,message:'Только тестовые данные',demo:false,jobIds:['oil']};
  function send(base,body){return fetch(base+'/api/leads',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});}
  let running=await start();assert.equal((await send(running.base,input)).status,503);await assert.rejects(fs.access(path.join(dir,'leads.json')),{code:'ENOENT'});
  await new Promise(resolve=>running.app.server.close(resolve));
  await fs.writeFile(path.join(dir,'telegram.json'),JSON.stringify({token:'123456789:MockTokenForTestsOnly_1234567890',chatId:'-1001234567890',username:'demo_bot'}));
  running=await start();assert.equal((await send(running.base,{...input,consent:false})).status,400);assert.equal(messages.length,0);
  failTelegram=true;const failed=await send(running.base,input);assert.equal(failed.status,201);const accepted=await failed.json();assert.equal(accepted.received,true);assert.equal(accepted.telegramDelivered,false);
  let saved=JSON.parse(await fs.readFile(path.join(dir,'leads.json'),'utf8'));assert.equal(saved[0].demo,true);assert.equal(saved[0].delivery,'failed');
  failTelegram=false;const sent=await send(running.base,input);assert.equal(sent.status,201);assert.equal((await sent.json()).telegramDelivered,true);assert.match(messages.at(-1).text,/ДЕМО · Тестовая заявка/);assert.match(messages.at(-1).text,/demo@example.com/);
  saved=JSON.parse(await fs.readFile(path.join(dir,'leads.json'),'utf8'));assert.equal(saved.length,2);assert.equal(saved[1].delivery,'sent');
});
test('Render автоматически принимает свой домен; первый вход за прокси требует ключ',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'tochka-proxy-tests-'));
  const app=createApplication({dataDir:dir,env:{RENDER:'true',PORT:'10000',RENDER_EXTERNAL_URL:'https://panel.example/'}});await app.ready;
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));if(!path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep))throw new Error('Unsafe test cleanup');await fs.rm(dir,{recursive:true,force:true});});
  const local='http://127.0.0.1:'+app.server.address().port;
  const request=(resource,options={})=>new Promise((resolve,reject)=>{const req=http.request(local+resource,{method:options.method||'GET',headers:options.headers},res=>{res.resume();res.on('end',()=>resolve({status:res.statusCode}));});req.on('error',reject);req.end(options.body);});
  assert.equal((await request('/admin',{headers:{Host:'panel.example'}})).status,200);
  assert.equal((await request('/api/admin/session',{headers:{Host:'untrusted.example'}})).status,421);
  const login={method:'POST',headers:{Host:'panel.example',Origin:'https://panel.example','Content-Type':'application/json'},body:JSON.stringify({username:'owner',password:'TestPassword-2026!'})};
  assert.equal((await request('/api/admin/login',login)).status,401);
  assert.equal((await request('/api/admin/login',{...login,headers:{...login.headers,Origin:'https://untrusted.example'}})).status,403);
  const response=await request('/api/admin/setup',{method:'POST',headers:{Host:'panel.example',Origin:'https://panel.example','Content-Type':'application/json'},body:JSON.stringify({username:'owner',password:'TestPassword-2026!'})});
  assert.equal(response.status,403);
  await assert.rejects(fs.access(path.join(dir,'credentials.json')),{code:'ENOENT'});
});
test('Админ-панель, сохранение настроек и серверные заявки',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'tochka-tests-'));let failTelegram=false;const messages=[];
  const fakeFetch=async(url,options)=>{const method=new URL(url).pathname.split('/').pop();if(failTelegram)throw new Error('Offline');if(method==='sendMessage')messages.push(JSON.parse(options.body));return {ok:true,json:async()=>({ok:true,result:method==='getMe'?{username:'example_service_bot'}:{message_id:1}})};};
  const app=createApplication({dataDir:dir,uploadDir:path.join(dir,'uploads'),fetch:fakeFetch});await app.ready;await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+app.server.address().port;let cookie='',csrf='';
  async function req(url,method='GET',body,extra={}){const response=await fetch(base+url,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(csrf?{'X-CSRF-Token':csrf}:{}),'Content-Type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body)});return response;}
  async function login(password='TestPassword-2026!'){const response=await req('/api/admin/login','POST',{username:'owner',password});assert.equal(response.status,200);cookie=response.headers.get('set-cookie').split(';')[0];csrf=(await response.json()).csrf;}
  t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));if(!path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep))throw new Error('Unsafe test cleanup');await fs.rm(dir,{recursive:true,force:true});});
  await t.test('Закрытые данные недоступны без входа; первый пароль хранится хешем',async()=>{
    assert.equal((await req('/api/admin/settings')).status,401);
    const response=await req('/api/admin/setup','POST',{username:'owner',password:'TestPassword-2026!'});assert.equal(response.status,201);cookie=response.headers.get('set-cookie').split(';')[0];assert.match(response.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);csrf=(await response.json()).csrf;
    const saved=await fs.readFile(path.join(dir,'credentials.json'),'utf8');assert.ok(!saved.includes('TestPassword-2026!'));assert.ok(JSON.parse(saved).hash.length===128);
    assert.equal((await req('/api/admin/setup','POST',{username:'intruder',password:'AnotherPassword-2026'})).status,409);
  });
  let settings;
  await t.test('CSRF и подмена Origin отклоняются; настройки сохраняются для публичного сайта',async()=>{
    settings=(await (await req('/api/admin/settings')).json()).settings;
    assert.equal((await req('/api/admin/settings','PUT',settings,{'X-CSRF-Token':'wrong'})).status,403);
    assert.equal((await req('/api/admin/settings','PUT',settings,{Origin:'https://other.invalid'})).status,403);
    settings.name='Синий Гараж "Тест"';settings.jobs.find(j=>j.id==='oil').price=3100;settings.address='Тестовая улица, 10';settings.phone='+7 (000) 000-00-00';settings.latitude='55.7558';settings.longitude='37.6176';
    const updated=await req('/api/admin/settings','PUT',settings);assert.equal(updated.status,200);settings=(await updated.json()).settings;
    assert.equal(JSON.parse(await fs.readFile(path.join(dir,'settings.json'),'utf8')).name,settings.name);
    const script=await (await fetch(base+'/config.js')).text();assert.ok(script.includes('Синий Гараж'));assert.ok(script.includes('3100'));
    const invalid=structuredClone(settings);invalid.mapEmbed='javascript:alert(1)';assert.equal((await req('/api/admin/settings','PUT',invalid)).status,400);
    invalid.mapEmbed='';invalid.jobs[0].price=null;assert.equal((await req('/api/admin/settings','PUT',invalid)).status,400);
  });
  const token='123456789:MockTokenForTestsOnly_1234567890';
  await t.test('Токен хранится только на сервере; тест Telegram использует согласованный чат',async()=>{
    const response=await req('/api/admin/telegram','PUT',{token,chatId:'-1001234567890'});assert.equal(response.status,200);const payload=await response.text();assert.ok(!payload.includes(token));assert.ok(payload.includes('example_service_bot'));
    const publicSite=await (await fetch(base+'/api/site')).text();assert.ok(!publicSite.includes(token));assert.ok(!publicSite.includes('-1001234567890'));
    for(const url of ['/data/telegram.json','/data/credentials.json','/server.cjs','/lib/core.cjs','/.gitignore'])assert.equal((await fetch(base+url)).status,404,url);
    assert.equal((await req('/api/admin/telegram/test','POST')).status,200);assert.equal(messages.at(-1).chat_id,'-1001234567890');
  });
  await t.test('Загрузка принимает изображения, но не SVG с исполняемым содержимым',async()=>{
    const headers={Origin:base,Cookie:cookie,'X-CSRF-Token':csrf,'Content-Type':'image/svg+xml'};
    assert.equal((await fetch(base+'/api/admin/upload',{method:'POST',headers,body:'<svg onload="alert(1)"></svg>'})).status,400);
    const image=await fs.readFile(path.join(__dirname,'..','assets','hero.webp'));const uploaded=await fetch(base+'/api/admin/upload',{method:'POST',headers:{...headers,'Content-Type':'image/webp'},body:image});assert.equal(uploaded.status,201);const data=await uploaded.json();assert.match(data.url,/^assets\/uploads\/[a-f0-9-]+\.webp$/);assert.equal((await fs.stat(path.join(dir,'uploads',path.basename(data.url)))).size,image.length);
  });
  const request={car:'Тестовый автомобиль',message:'Тестовая заявка',contact:'+7 916 234-56-78',method:'phone',consent:true,jobIds:['oil','filters'],classId:'suv',materials:false,quote:{low:1}};let leadId;
  await t.test('Демо отправляет только по переключателю и помечает тестовую заявку на сервере',async()=>{
    settings.demo=true;settings.bookingEnabled=true;assert.equal((await req('/api/admin/settings','PUT',settings)).status,200);
    const response=await req('/api/leads','POST',{...request,demo:false});assert.equal(response.status,201);const result=await response.json();assert.equal(result.telegramDelivered,true);
    const items=(await (await req('/api/admin/leads')).json()).leads;const item=items.find(l=>l.id===result.id);assert.equal(item.demo,true);assert.equal(item.delivery,'sent');assert.match(messages.at(-1).text,/ДЕМО · Тестовая заявка/);assert.match(messages.at(-1).text,/Это не запись на обслуживание/);
    settings.bookingEnabled=false;assert.equal((await req('/api/admin/settings','PUT',settings)).status,200);
  });
  await t.test('Демо не принимает заявки, рабочая форма проверяет согласие и пересчитывает цену',async()=>{
    assert.equal((await req('/api/leads','POST',request)).status,409);settings.demo=false;settings.bookingEnabled=true;assert.equal((await req('/api/admin/settings','PUT',settings)).status,200);
    assert.equal((await req('/api/leads','POST',{...request,consent:false})).status,400);
    const response=await req('/api/leads','POST',request);assert.equal(response.status,201);const result=await response.json();assert.equal(result.telegramDelivered,true);leadId=result.id;
    const items=(await (await req('/api/admin/leads')).json()).leads;assert.equal(items[0].quote.low,4900);assert.equal(items[0].quote.high,5900);assert.equal(items[0].delivery,'sent');assert.equal(items[0].demo,false);assert.ok(messages.at(-1).text.includes('Тестовый автомобиль'));
  });
  await t.test('Сбой Telegram не теряет заявку; повторная отправка и смена статуса работают',async()=>{
    failTelegram=true;const response=await req('/api/leads','POST',{...request,message:'Заявка при сбое'});assert.equal(response.status,201);const result=await response.json();assert.equal(result.telegramDelivered,false);
    let items=(await (await req('/api/admin/leads')).json()).leads;assert.equal(items.find(l=>l.id===result.id).delivery,'failed');failTelegram=false;
    assert.equal((await req('/api/admin/leads/'+result.id+'/retry','POST')).status,200);assert.equal((await req('/api/admin/leads/'+leadId,'PATCH',{status:'contacted'})).status,200);
    items=(await (await req('/api/admin/leads')).json()).leads;assert.equal(items.find(l=>l.id===result.id).delivery,'sent');assert.equal(items.find(l=>l.id===leadId).status,'contacted');
  });
  await t.test('Смена пароля завершает старые сеансы',async()=>{
    const oldCookie=cookie;const response=await req('/api/admin/password','POST',{currentPassword:'TestPassword-2026!',password:'NewTestPassword-2026!'});assert.equal(response.status,200);
    assert.equal((await fetch(base+'/api/admin/settings',{headers:{Cookie:oldCookie}})).status,401);
    cookie='';csrf='';assert.equal((await req('/api/admin/login','POST',{username:'owner',password:'TestPassword-2026!'})).status,401);await login('NewTestPassword-2026!');assert.equal((await req('/api/admin/settings')).status,200);
  });
});
