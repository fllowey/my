const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const {AppError,validateSettings,lead,hashPassword,checkPassword,text}=require('./lib/core.cjs');
const {resolveRuntime}=require('./lib/runtime.cjs');
const ROOT=__dirname;
function createApplication(options={}){
  const env=options.env||process.env;
  const runtime=resolveRuntime({...env,PUBLIC_ORIGIN:options.publicOrigin||env.PUBLIC_ORIGIN});
  const publicOrigin=runtime.publicOrigin;
  const dataDir=options.dataDir||env.DATA_DIR||path.join(ROOT,'data');const sessions=new Map(),limits=new Map();let queue=Promise.resolve();
  const fetcher=options.fetch||global.fetch;let settings,credentials=null,integration={token:'',chatId:'',username:''},leads=[];
  const ready=(async()=>{
    await fs.mkdir(dataDir,{recursive:true,mode:0o700});
    const ctx={window:{}};vm.runInNewContext(await fs.readFile(path.join(ROOT,'config.js'),'utf8'),ctx);const defaults=validateSettings(JSON.parse(JSON.stringify(ctx.window.SITE)));
    async function read(name,fallback){try{return JSON.parse(await fs.readFile(path.join(dataDir,name+'.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
    settings=validateSettings({...defaults,...await read('settings',{})});credentials=await read('credentials',null);integration=await read('telegram',integration);leads=await read('leads',[]);
  })();
  function write(name,data){const serialized=JSON.stringify(data,null,2);const operation=queue.then(async()=>{const tmp=path.join(dataDir,`${name}.${crypto.randomUUID()}.tmp`);await fs.writeFile(tmp,serialized,{mode:0o600});await fs.rename(tmp,path.join(dataDir,name+'.json'));});queue=operation.catch(()=>{});return operation;}
  function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
  function limited(key,max,windowMs){const now=Date.now();if(limits.size>10000){for(const [k,v]of limits)if(v.reset<now)limits.delete(k);}let entry=limits.get(key);if(!entry||entry.reset<now){entry={count:0,reset:now+windowMs};limits.set(key,entry);}if(++entry.count>max)throw new AppError(429,'Слишком много попыток. Попробуйте позже.');}
  async function body(req,max=2000000,raw=false){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>max)throw new AppError(413,'Файл или запрос слишком большой.');chunks.push(chunk);}const buffer=Buffer.concat(chunks);if(raw)return buffer;try{return JSON.parse(buffer.toString('utf8'));}catch{throw new AppError(400,'Некорректный JSON.');}}
  function session(req){const match=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('tochka_session='));const token=match?.slice(15);const item=sessions.get(token);if(!item)return null;if(item.expires<Date.now()){sessions.delete(token);return null;}return {token,...item};}
  function auth(req){const s=session(req);if(!s)throw new AppError(401,'Войдите в админ-панель.');return s;}
  function origin(req){const supplied=req.headers.origin;const expected=publicOrigin||`http://${req.headers.host}`;if(supplied!==expected||req.headers['sec-fetch-site']==='cross-site')throw new AppError(403,'Запрос с другого сайта отклонён.');}
  function csrf(req){origin(req);const s=auth(req);if(req.headers['x-csrf-token']!==s.csrf)throw new AppError(403,'Обновите страницу и повторите действие.');return s;}
  function issue(res){const token=crypto.randomBytes(32).toString('hex'),csrf=crypto.randomBytes(24).toString('hex');sessions.set(token,{csrf,expires:Date.now()+8*3600000});res.setHeader('Set-Cookie',`tochka_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${runtime.cookieSecure?'; Secure':''}`);return csrf;}
  async function telegram(method,payload,config=integration){
    let response,result;
    try{response=await fetcher(`https://api.telegram.org/bot${config.token}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});result=await response.json();}catch{throw new AppError(502,'Telegram не ответил. Проверьте соединение и повторите.');}
    if(!response.ok||!result.ok)throw new AppError(502,'Telegram отклонил запрос. Проверьте токен, Chat ID и доступ бота к чату.');return result.result;
  }
  const integrationStatus=()=>({configured:Boolean(integration.token&&integration.chatId),chatId:integration.chatId,username:integration.username});
  async function deliver(item){
    if(!integration.token||!integration.chatId){item.delivery='not_configured';await write('leads',leads);return false;}
    const q=item.quote;const message=[`${item.demo?'ДЕМО · Тестовая заявка':'Новая заявка'} — ${settings.name}`,item.demo?'Проверка формы. Это не запись на обслуживание.':'',`Номер: ${item.id.slice(0,8)}`,`Автомобиль: ${item.car||'Не указан'}`,`Задача: ${item.message||'Не описана'}`,`Связь (${item.method}): ${item.contact}`,q.jobs.length?`Работы: ${q.jobs.map(j=>j.name).join(', ')}`:'',q.jobs.length?`Расчёт: ${q.low.toLocaleString('ru-RU')}–${q.high.toLocaleString('ru-RU')} ₽ (${q.vehicle})`:'',`Время: ${new Date(item.createdAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК`].filter(Boolean).join('\n').slice(0,4000);
    try{await telegram('sendMessage',{chat_id:integration.chatId,text:message});item.delivery='sent';item.deliveredAt=new Date().toISOString();await write('leads',leads);return true;}catch{item.delivery='failed';await write('leads',leads);return false;}
  }
  const handler=async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; frame-src https://yandex.ru https://yandex.com https://www.openstreetmap.org; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    try{
      await ready;
      const actualHost=req.headers.host||'';const allowed=publicOrigin;
      if(!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(actualHost)&&(!allowed||new URL(allowed).host!==actualHost))throw new AppError(421,'Недопустимый адрес сайта. Настройте PUBLIC_ORIGIN.');
      const url=new URL(req.url,'http://localhost');const pathname=decodeURIComponent(url.pathname);const ip=req.socket.remoteAddress||'unknown';
      if(req.method==='GET'&&pathname==='/api/site')return json(res,200,{settings,telegramReady:integrationStatus().configured});
      if(req.method==='GET'&&pathname==='/api/admin/session'){const s=session(req);return json(res,200,{authenticated:Boolean(s),setupRequired:!credentials,csrf:s?.csrf||null});}
      if(req.method==='POST'&&pathname==='/api/admin/setup'){
        origin(req);limited('setup:'+ip,6,15*60000);if(credentials)throw new AppError(409,'Доступ уже создан. Войдите с паролем.');
        const input=await body(req,4000);const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip);const setupKey=env.ADMIN_SETUP_KEY;
        const visibleHost=new URL(publicOrigin||`http://${req.headers.host}`).hostname;
        const localSetup=loopback&&['localhost','127.0.0.1','[::1]','::1'].includes(visibleHost);
        if(!localSetup&&(!setupKey||input.setupKey!==setupKey))throw new AppError(403,'Для первого запуска используйте локальный доступ или ADMIN_SETUP_KEY.');
        if(credentials)throw new AppError(409,'Доступ уже создан.');
        const next={username:text(input.username||'admin','Логин',60,true),...hashPassword(input.password)};
        credentials=next;await write('credentials',credentials);return json(res,201,{csrf:issue(res)});
      }
      if(req.method==='POST'&&pathname==='/api/admin/login'){
        origin(req);limited('login:'+ip,10,15*60000);const input=await body(req,4000);
        if(!credentials||input.username!==credentials.username||!checkPassword(input.password,credentials))throw new AppError(401,'Неверный логин или пароль.');
        return json(res,200,{csrf:issue(res)});
      }
      if(pathname.startsWith('/api/admin/')){
        const s=req.method==='GET'?auth(req):csrf(req);
        if(req.method==='POST'&&pathname==='/api/admin/logout'){sessions.delete(s.token);res.setHeader('Set-Cookie','tochka_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true});}
        if(req.method==='GET'&&pathname==='/api/admin/settings')return json(res,200,{settings,telegram:integrationStatus(),leadCount:leads.length,newLeadCount:leads.filter(l=>l.status==='new').length});
        if(req.method==='PUT'&&pathname==='/api/admin/settings'){const next=validateSettings(await body(req));await write('settings',next);settings=next;return json(res,200,{settings});}
        if(req.method==='POST'&&pathname==='/api/admin/password'){
          const input=await body(req,4000);if(!checkPassword(input.currentPassword,credentials))throw new AppError(400,'Текущий пароль неверен.');
          credentials={username:credentials.username,...hashPassword(input.password)};await write('credentials',credentials);sessions.clear();return json(res,200,{csrf:issue(res)});
        }
        if(req.method==='PUT'&&pathname==='/api/admin/telegram'){
          const input=await body(req,4000);const token=text(input.token||integration.token,'Токен',200,true),chatId=text(input.chatId||'','Chat ID',100,true);
          if(!/^\d{5,20}:[A-Za-z0-9_-]{20,100}$/.test(token)||!/^(-?\d{1,20}|@[A-Za-z][A-Za-z0-9_]{4,31})$/.test(chatId))throw new AppError(400,'Проверьте формат токена и Chat ID.');
          const bot=await telegram('getMe',{}, {token,chatId});const next={token,chatId,username:bot.username||''};await write('telegram',next);integration=next;return json(res,200,{telegram:integrationStatus()});
        }
        if(req.method==='DELETE'&&pathname==='/api/admin/telegram'){integration={token:'',chatId:'',username:''};await write('telegram',integration);return json(res,200,{telegram:integrationStatus()});}
        if(req.method==='POST'&&pathname==='/api/admin/telegram/test'){
          if(!integrationStatus().configured)throw new AppError(400,'Сначала сохраните подключение Telegram.');await telegram('sendMessage',{chat_id:integration.chatId,text:`Проверка подключения: ${settings.name}. Новые заявки будут приходить в этот чат.`});return json(res,200,{ok:true});
        }
        if(req.method==='GET'&&pathname==='/api/admin/leads')return json(res,200,{leads:[...leads].reverse()});
        const leadMatch=pathname.match(/^\/api\/admin\/leads\/([a-f0-9-]+)(\/retry)?$/);
        if(leadMatch){const item=leads.find(l=>l.id===leadMatch[1]);if(!item)throw new AppError(404,'Заявка не найдена.');
          if(req.method==='PATCH'&&!leadMatch[2]){const input=await body(req,2000);if(!['new','contacted','done'].includes(input.status))throw new AppError(400,'Неизвестный статус.');item.status=input.status;await write('leads',leads);return json(res,200,{lead:item});}
          if(req.method==='POST'&&leadMatch[2]){limited('retry:'+ip,10,60000);const ok=await deliver(item);return json(res,ok?200:502,{ok,message:ok?'Отправлено.':'Не удалось отправить в Telegram. Заявка сохранена.'});}
        }
        if(req.method==='POST'&&pathname==='/api/admin/upload'){
          const buffer=await body(req,6*1024*1024,true);let ext;
          if(buffer.length>12&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))ext='png';
          else if(buffer[0]===255&&buffer[1]===216&&buffer[2]===255)ext='jpg';
          else if(buffer.subarray(0,4).toString()==='RIFF'&&buffer.subarray(8,12).toString()==='WEBP')ext='webp';
          if(!ext)throw new AppError(400,'Загрузите изображение JPEG, PNG или WebP до 6 МБ.');
          const file=crypto.randomUUID()+'.'+ext;const folder=options.uploadDir||path.join(ROOT,'assets','uploads');await fs.mkdir(folder,{recursive:true});await fs.writeFile(path.join(folder,file),buffer);return json(res,201,{url:'assets/uploads/'+file});
        }
        throw new AppError(404,'Метод админ-панели не найден.');
      }
      if(req.method==='POST'&&pathname==='/api/leads'){
        origin(req);limited('lead:'+ip,5,10*60000);const input=await body(req,16000);
        if(input.website)throw new AppError(400,'Не удалось принять обращение.');
        if(!settings.bookingEnabled)throw new AppError(409,'Отправка заявок сейчас отключена.');
        if(settings.demo&&!integrationStatus().configured)throw new AppError(503,'Для тестовых заявок сначала подключите Telegram в админ-панели.');
        const item=lead(input,settings);leads.push(item);await write('leads',leads);const sent=await deliver(item);return json(res,201,{received:true,id:item.id,telegramDelivered:sent});
      }
      if(pathname.startsWith('/api/'))throw new AppError(404,'Метод не найден.');
      if(!['GET','HEAD'].includes(req.method))throw new AppError(405,'Метод не поддерживается.');
      if(pathname==='/admin/'){res.writeHead(302,{Location:'/admin','Cache-Control':'no-store'});return res.end();}
      if(pathname==='/config.js'){
        const script='window.SITE = '+JSON.stringify(settings).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+';';res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});return res.end(req.method==='HEAD'?'':script);
      }
      let filePath=pathname==='/'?'index.html':pathname.replace(/^\//,'');if(filePath==='admin'||filePath==='admin/')filePath='admin.html';
      const allowedFiles=new Set(['index.html','services.html','service.html','works.html','contacts.html','admin.html','styles.css','app.js','contact-validation.js','admin.css','admin.js']);
      if(!allowedFiles.has(filePath)&&!/^assets\/[a-zA-Z0-9_./-]+$/.test(filePath))throw new AppError(404,'Страница не найдена.');
      const full=path.resolve(ROOT,filePath);if(!full.startsWith(ROOT+path.sep)||filePath.split('/').some(s=>s.startsWith('.')))throw new AppError(404,'Страница не найдена.');
      let buffer;try{buffer=await fs.readFile(full);}catch{throw new AppError(404,'Файл не найден.');}
      const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'}[path.extname(full)]||'application/octet-stream';
      res.writeHead(200,{'Content-Type':mime,'Cache-Control':filePath.startsWith('assets/')?'public, max-age=3600':'no-store'});res.end(req.method==='HEAD'?'':buffer);
    }catch(error){if(!res.headersSent)json(res,error.status||500,{message:error.status?error.message:'Не удалось выполнить действие. Повторите позже.'});else res.end();}
  };
  return {handler,ready,server:http.createServer(handler)};
}
if(require.main===module){
  try{
    const {host,port,publicOrigin}=resolveRuntime();
    const app=createApplication();
    app.server.on('error',error=>{console.error(`Не удалось запустить сервер: ${error.message}`);process.exitCode=1;});
    app.ready.then(()=>app.server.listen(port,host,()=>{
      const address=publicOrigin||`http://${host==='0.0.0.0'?'127.0.0.1':host}:${port}`;
      console.log(`Прослушивание: ${host}:${port}\nСайт: ${address}\nАдмин-панель: ${address}/admin\nПервый вход: создайте логин и пароль. Остановка: Ctrl+C.`);
    })).catch(()=>{console.error('Не удалось прочитать данные сайта. Проверьте папку data.');process.exitCode=1;});
  }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={createApplication};
