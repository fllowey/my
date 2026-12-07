const test=require('node:test');const assert=require('node:assert/strict');
const {resolveRuntime}=require('../lib/runtime.cjs');
test('Локальный запуск остаётся на loopback',()=>{
  assert.deepEqual(resolveRuntime({}),{host:'127.0.0.1',port:4173,publicOrigin:'',cookieSecure:false});
  assert.equal(resolveRuntime({HOST:'192.0.2.1',PORT:'5000'}).host,'192.0.2.1');
});
test('Render автоматически слушает публичный интерфейс и порт платформы',()=>{
  const config=resolveRuntime({RENDER:'true',PORT:'10000',HOST:'127.0.0.1',RENDER_EXTERNAL_URL:'https://demo.onrender.com'});
  assert.deepEqual(config,{host:'0.0.0.0',port:10000,publicOrigin:'https://demo.onrender.com',cookieSecure:true});
});
test('Свой домен имеет приоритет; завершающий слеш нормализуется',()=>{
  const config=resolveRuntime({RENDER:'true',PORT:'10000',PUBLIC_ORIGIN:'https://garage.example/',RENDER_EXTERNAL_URL:'https://demo.onrender.com'});
  assert.equal(config.publicOrigin,'https://garage.example');assert.equal(config.cookieSecure,true);
});
test('Некорректные адрес и порт отклоняются до запуска',()=>{
  for(const origin of ['not-a-url','https://garage.example/admin','https://garage.example?key=value','ftp://garage.example','https://user:pass@garage.example'])assert.throws(()=>resolveRuntime({PUBLIC_ORIGIN:origin}),/PUBLIC_ORIGIN/);
  for(const port of ['-1','65536','abc','0'])assert.throws(()=>resolveRuntime({PORT:port}),/PORT/);
});
