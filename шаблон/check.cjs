const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const context={window:{},Intl};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'config.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),context);
const {estimate}=context.window.AutoCalculator;
assert.equal(estimate(['oil','filters']).low,2000);
assert.equal(estimate(['oil','filters']).high,2400);
assert.equal(estimate(['oil','filters'],'suv').low,2500);
assert.equal(estimate(['oil','filters'],'van').low,2800);
assert.equal(estimate(['oil','filters'],'car',true).low,8700);
assert.equal(estimate(['oil','filters'],'car',true).high,10450);
assert.equal(estimate([]).low,0);
assert.equal(estimate([],'car',true).high,0);
assert.equal(estimate(['unknown']).low,0);
assert.equal(estimate(['oil','oil']).low,1200);
assert.equal(estimate(['computer'],'suv',true).parts,0);
assert.equal(estimate(['computer'],'suv',true).low,2250);
for(const name of ['index.html','services.html','service.html','works.html','contacts.html']){
  const html=fs.readFileSync(path.join(__dirname,name),'utf8');
  for(const [,asset]of html.matchAll(/(?:src|href)="([^"#]+)"/g)){
    if(!asset.startsWith('http'))assert.ok(fs.existsSync(path.join(__dirname,asset)),`${name}: missing ${asset}`);
  }
  assert.ok(html.includes('name="viewport"'),name);
}
const ids=new Set(context.window.SITE.jobs.map(j=>j.id));
for(const service of context.window.SITE.services)for(const job of service.jobs)assert.ok(ids.has(job));
assert.ok(fs.existsSync(path.join(__dirname,'assets','hero.webp')),'Hero image missing');
console.log('PASS: calculator arithmetic, classes, materials, empty selection, deduplication, service data and local assets.');
