const crypto=require('node:crypto');
class AppError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(message)=>{throw new AppError(400,message);};
function text(value,name,max=500,required=false){
  if(typeof value!=='string')fail(`Поле «${name}» должно быть текстом.`);
  const result=value.trim();if(result.length>max||required&&!result)fail(`Проверьте поле «${name}» (до ${max} символов).`);
  if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(result))fail(`Недопустимые символы: ${name}.`);return result;
}
function number(value,name,min=0,max=10000000){if(value===null||typeof value==='boolean'||value===''||value===undefined)fail(`Заполните число: ${name}.`);const n=Number(value);if(!Number.isFinite(n)||n<min||n>max)fail(`Проверьте число: ${name}.`);return n;}
function image(value){const s=text(value||'','Фотография',1000);if(!s)return '';
  if(/^assets\/uploads\/[a-f0-9-]+\.(?:png|jpe?g|webp)$/.test(s))return s;
  try{const u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}fail('Для фото загрузите файл или укажите HTTPS-ссылку.');
}
function mapEmbed(value){const s=text(value||'','Ссылка карты',1500);if(!s)return '';
  try{const u=new URL(s);if(u.protocol==='https:'&&['yandex.ru','yandex.com','www.openstreetmap.org'].includes(u.hostname)&&!u.username&&!u.password&&(/^\/map-widget\/v1\//.test(u.pathname)||u.pathname==='/export/embed.html'))return u.href;}catch{}
  fail('Укажите ссылку src виджета Яндекс Карт или OpenStreetMap, а не HTML-код.');
}
function lines(value,name,max=20){if(!Array.isArray(value)||value.length>max)fail(`Проверьте список «${name}».`);return value.map(v=>text(v,name,250,true));}
const id=value=>{if(typeof value!=='string'||!/^[a-z][a-z0-9_-]{0,50}$/.test(value))fail('Некорректный идентификатор.');return value;};
function validateSettings(input){
  if(!input||typeof input!=='object'||Array.isArray(input))fail('Настройки должны быть объектом.');
  const out={};
  for(const [key,label,max,required] of [['name','Название',60,true],['city','Город',100,true],['tagline','Подпись',160,true],['phone','Телефон',80],['address','Адрес',300],['hours','График',200,true],['heroTitle','Заголовок',100,true],['heroSubtitle','Вторая строка заголовка',100],['heroDescription','Описание',600,true],['privacyText','Обработка обращения',2000,true]])out[key]=text(input[key]??'',label,max,required);
  for(const [key,fallback]of [['aboutTitle','Вы знаете, за что платите.'],['aboutDescription','Понятный подход к обслуживанию вашего автомобиля.'],['ctaTitle','Обсудим ваш автомобиль.'],['ctaText','Расскажите, что нужно сделать.']])out[key]=text(input[key]??fallback,key,600,true);
  if(input.faqs!==undefined&&!Array.isArray(input.faqs))fail('Проверьте список вопросов.');
  if((input.faqs||[]).length>20)fail('Допускается до 20 вопросов.');
  out.faqs=(input.faqs||[]).map(f=>({question:text(f.question,'Вопрос',250,true),answer:text(f.answer,'Ответ',2000,true)}));
  if(out.phone&&!/^[+\d\s()\-]+$/.test(out.phone))fail('Телефон: используйте цифры, пробелы, +, скобки и дефис.');
  out.telegram=text(input.telegram||'','Telegram',100);
  if(out.telegram&&!/^https:\/\/t\.me\/[A-Za-z0-9_+]{5,64}$/.test(out.telegram))fail('Контакт Telegram: https://t.me/username.');
  out.demo=input.demo===true;out.copyProtection=input.copyProtection!==false;out.bookingEnabled=input.bookingEnabled===true;
  if(out.bookingEnabled&&!out.demo&&(!out.phone||!out.address))fail('Перед приёмом заявок заполните телефон и адрес сервиса.');
  out.heroPhoto=image(input.heroPhoto);out.workshopPhoto=image(input.workshopPhoto);out.mapEmbed=mapEmbed(input.mapEmbed);
  for(const [key,min,max]of [['latitude',-90,90],['longitude',-180,180]])out[key]=input[key]===''||input[key]===undefined?'':String(number(input[key],key,min,max));
  if((out.latitude==='')!==(out.longitude===''))fail('Заполните обе координаты или оставьте обе пустыми.');
  if(!Array.isArray(input.classes)||input.classes.length<1||input.classes.length>8)fail('Нужно от 1 до 8 классов автомобилей.');
  out.classes=input.classes.map(c=>({id:id(c.id),name:text(c.name,'Класс',60,true),label:text(c.label||'','Описание класса',150),multiplier:number(c.multiplier,'Коэффициент',.1,10)}));
  if(!Array.isArray(input.services)||input.services.length<1||input.services.length>40)fail('Нужно от 1 до 40 направлений услуг.');
  out.services=input.services.map(s=>({id:id(s.id),category:text(s.category,'Категория',60,true),title:text(s.title,'Услуга',120,true),short:text(s.short,'Краткое описание',400,true),description:text(s.description,'Описание услуги',2000,true),icon:['oil','scan','wheel','brake','engine','climate','car'].includes(s.icon)?s.icon:'car',tags:lines(s.tags||[],'Теги',5),includes:lines(s.includes||[],'Состав работ',15),symptoms:lines(s.symptoms||[],'Признаки',15),jobs:lines(s.jobs||[],'Работы услуги',100).map(id),photo:image(s.photo)}));
  if(!Array.isArray(input.jobs)||input.jobs.length<1||input.jobs.length>150)fail('Нужно от 1 до 150 работ в прайсе.');
  out.jobs=input.jobs.map(j=>({id:id(j.id),service:id(j.service),name:text(j.name,'Название работы',180,true),price:number(j.price,'Стоимость работы'),parts:number(j.parts,'Стоимость материалов'),unit:text(j.unit||'за работу','Единица расчёта',100,true)}));
  if(!Array.isArray(input.works)||input.works.length>20)fail('Допускается до 20 примеров работ.');
  out.works=input.works.map(w=>({id:id(w.id),type:text(w.type||'Ремонт','Тип работы',80),car:text(w.car,'Автомобиль',160,true),title:text(w.title,'Заголовок работы',180,true),text:text(w.text,'Описание работы',2000,true),tasks:lines(w.tasks||[],'Этапы работы',20),icon:['oil','scan','wheel','brake','engine','climate','car'].includes(w.icon)?w.icon:'car',photo:image(w.photo),demo:w.demo!==false}));
  for(const collection of [out.classes,out.services,out.jobs,out.works])if(new Set(collection.map(x=>x.id)).size!==collection.length)fail('Идентификаторы не должны повторяться.');
  const services=new Set(out.services.map(s=>s.id)),jobs=new Map(out.jobs.map(j=>[j.id,j]));
  for(const j of out.jobs)if(!services.has(j.service))fail('Работа связана с отсутствующей услугой.');
  for(const s of out.services){s.jobs=out.jobs.filter(j=>j.service===s.id).map(j=>j.id);if(!s.jobs.length)fail(`Добавьте хотя бы одну работу для услуги «${s.title}».`);}
  return out;
}
function estimate(settings,ids=[],classId='car',materials=false){
  const jobs=settings.jobs.filter(j=>ids.includes(j.id));const vehicle=settings.classes.find(c=>c.id===classId)||settings.classes[0];
  const labor=Math.ceil(jobs.reduce((sum,j)=>sum+j.price,0)*vehicle.multiplier/50)*50;
  const parts=materials?jobs.reduce((sum,j)=>sum+j.parts,0):0;const low=labor+parts;
  return {jobs:jobs.map(j=>({id:j.id,name:j.name,price:j.price})),vehicle:vehicle.name,labor,parts,low,high:low?Math.ceil(low*1.2/50)*50:0};
}
function lead(input,settings){
  if(!input||typeof input!=='object')fail('Некорректная заявка.');
  const method=['phone','telegram','email'].includes(input.method)?input.method:fail('Выберите способ связи.');
  const contact=text(input.contact,'Контакт',150,true);
  const valid=method==='phone'?/^\+?[\d\s()\-]+$/.test(contact)&&contact.replace(/\D/g,'').length>=10&&contact.replace(/\D/g,'').length<=15:method==='email'?/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact):/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(contact)||/^\+?\d{10,15}$/.test(contact);
  if(!valid)fail('Проверьте контакт для обратной связи.');if(input.consent!==true)fail('Подтвердите согласие на обработку обращения.');
  const jobIds=Array.isArray(input.jobIds)?input.jobIds.filter(x=>typeof x==='string').slice(0,150):[];
  return {id:crypto.randomUUID(),createdAt:new Date().toISOString(),status:'new',car:text(input.car||'','Автомобиль',200),message:text(input.message||'','Задача',2000),method,contact,consent:true,quote:estimate(settings,jobIds,input.classId,input.materials===true),delivery:'pending'};
}
function hashPassword(password){if(typeof password!=='string'||password.length<12||password.length>256)fail('Пароль должен содержать от 12 до 256 символов.');const salt=crypto.randomBytes(16).toString('hex');return {salt,hash:crypto.scryptSync(password,salt,64).toString('hex')};}
function checkPassword(password,record){if(typeof password!=='string'||password.length>256||!record)return false;const hash=crypto.scryptSync(password,record.salt,64);const expected=Buffer.from(record.hash,'hex');return hash.length===expected.length&&crypto.timingSafeEqual(hash,expected);}
module.exports={AppError,validateSettings,estimate,lead,hashPassword,checkPassword,text};
