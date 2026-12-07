(function () {
  'use strict';
  const site = window.SITE;
  const money = n => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  function estimate(ids, classId = 'car', materials = false) {
    const jobs = site.jobs.filter(j => ids.includes(j.id));
    const vehicle = site.classes.find(c => c.id === classId) || site.classes[0];
    const labor = Math.ceil(jobs.reduce((sum, j) => sum + j.price, 0) * vehicle.multiplier / 50) * 50;
    const parts = materials ? jobs.reduce((sum, j) => sum + j.parts, 0) : 0;
    const low = labor + parts;
    return {jobs, vehicle, labor, parts, low, high: low ? Math.ceil(low * 1.2 / 50) * 50 : 0};
  }
  window.AutoCalculator = {estimate};
  if (typeof document === 'undefined') return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const esc = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const liveBooking=site.bookingEnabled&&location.protocol!=='file:';
  const demoBooking=liveBooking&&site.demo;
  const safePhoto=value=>{if(typeof value!=='string')return '';if(/^assets\/uploads\/[a-f0-9-]+\.(?:png|jpe?g|webp)$/.test(value))return value;try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}};
  function photo(value,label,kind=''){
    const url=safePhoto(value);
    return url?`<img class="client-photo ${kind}" src="${esc(url)}" alt="${esc(label)}" ${kind==='hero-image'?'fetchpriority="high"':'loading="lazy"'}>`:`<div class="photo-placeholder ${kind}" role="img" aria-label="Здесь будет ваше фото"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="5" y="12" width="54" height="42" rx="7"/><circle cx="23" cy="27" r="6"/><path d="m7 48 16-13 12 9 10-17 13 19"/></svg><span>Здесь будет ваше фото</span><small>${esc(label)}</small><i aria-hidden="true"></i></div>`;
  }
  function mapBlock(compact=false){
    const query=[site.city,site.address].filter(Boolean).join(', ');
    let url='';
    if(site.mapEmbed){try{const parsed=new URL(site.mapEmbed);if(parsed.protocol==='https:'&&['yandex.ru','yandex.com','www.openstreetmap.org'].includes(parsed.hostname))url=parsed.href;}catch{}}
    if(!url){const p=new URLSearchParams({text:query,z:site.address?'16':'11'});if(site.latitude!==''&&site.longitude!==''&&Number.isFinite(Number(site.latitude))&&Number.isFinite(Number(site.longitude))){p.set('ll',site.longitude+','+site.latitude);p.set('pt',site.longitude+','+site.latitude+',pm2blm');}url='https://yandex.ru/map-widget/v1/?'+p;}
    return `<section class="${compact?'contact-map-section':'section location-section'}"><div class="${compact?'':'container'}"><div class="location-layout"><div class="location-copy"><p class="eyebrow">РЯДОМ С ВАМИ</p><h2>До нас<br>легко добраться.</h2><p class="location-address">${esc(site.address?query:site.city)}</p><p>${esc(site.hours)}</p>${site.address?'':'<p class="map-demo-note">Пока показан город. Здесь будет точный адрес вашего сервиса.</p>'}${site.address?`<a class="button button-outline" href="https://yandex.ru/maps/?rtext=~${encodeURIComponent(query)}&rtt=auto" target="_blank" rel="noopener">Построить маршрут</a>`:''}</div><div class="embedded-map"><iframe src="${esc(url)}" title="Карта: ${esc(query)}" width="700" height="420" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe><a class="map-external" href="https://yandex.ru/maps/?text=${encodeURIComponent(query)}" target="_blank" rel="noopener">Открыть карту отдельно</a></div></div></div></section>`;
  }
  const icon = (name, cls = '') => {
    const paths = {
      oil:'<path d="M10 15h18l7 7h8v24H10z"/><path d="M15 15V8h12v7M16 26h12M16 32h12M47 8s-7 9-7 13a7 7 0 0 0 14 0c0-4-7-13-7-13z"/>',
      scan:'<path d="M12 22V10h12M40 10h12v12M52 42v12H40M24 54H12V42M7 32h13l6-12 11 25 7-13h13"/>',
      wheel:'<circle cx="32" cy="32" r="24"/><circle cx="32" cy="32" r="13"/><circle cx="32" cy="32" r="3"/><path d="m32 19 0 10m12-1-9 3m5 11-6-8m-10 8 6-8m-10-6 9 3M32 8v5m24 19h-5M32 56v-5M8 32h5"/>',
      brake:'<circle cx="30" cy="32" r="23"/><circle cx="30" cy="32" r="9"/><path d="M46 15h10v34H46l-6-10V25zM19 18l3 4m-9 8h5m1 16 3-4m13 7-1-5M35 14l-1 5"/>',
      engine:'<path d="M9 25h8l6-9h22l7 10h5v20H20l-5-7H9zM25 16V9h15v7M9 20H4v25h5M57 30h5v12h-5M29 26l-5 10h11l-4 9 13-16H33l4-7"/>',
      climate:'<path d="M32 5v54M9 18l46 28M9 46l46-28M24 10l8 7 8-7M24 54l8-7 8 7M10 27l10-3-1-10M54 37l-10 3 1 10M10 37l10 3-1 10M54 27l-10-3 1-10"/>',
      check:'<path d="m15 32 11 11 24-25"/>',
      clock:'<circle cx="32" cy="32" r="23"/><path d="M32 17v16l10 6"/>',
      pin:'<path d="M49 25c0 14-17 31-17 31S15 39 15 25a17 17 0 0 1 34 0z"/><circle cx="32" cy="25" r="6"/>',
      phone:'<path d="m18 8 11 13-6 7c4 7 7 10 14 14l7-6 12 11c-2 7-7 11-13 9C24 50 13 39 8 21 6 15 11 10 18 8z"/>',
      plus:'<path d="M32 13v38M13 32h38"/>',
      close:'<path d="m17 17 30 30m0-30L17 47"/>',
      shield:'<path d="M32 6 53 15v17c0 13-21 25-21 25S11 45 11 32V15z"/><path d="m22 31 7 7 14-16"/>',
      car:'<path d="m11 27 7-15h28l7 15M8 27h48v23h-7v-8H15v8H8zM15 32h8m18 0h8M18 12l-3 15m31-15 3 15"/>'
    };
    return `<svg class="icon ${cls}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.car}</svg>`;
  };
  const servicePhone=window.ContactValidation.validate('phone',site.phone||'');
  const callPhone=servicePhone.valid?servicePhone.normalized:'';
  const callDisplay=servicePhone.valid?site.phone:'+7 (000) 000-00-00';
  function callButton(classes){
    const content=`${icon('phone')}<span class="call-copy"><span>Позвонить</span><small>${esc(callDisplay)}</small></span>`;
    if(callPhone)return `<a class="${classes}" href="tel:${esc(callPhone)}" aria-label="Позвонить: ${esc(site.phone)}">${content}</a>`;
    if(site.demo)return `<button class="${classes}" type="button" data-demo-call aria-label="Позвонить — демонстрация">${content}</button>`;
    return `<button class="${classes}" type="button" disabled title="Номер сервиса пока не указан">${icon('phone')}<span>Номер не указан</span></button>`;
  }
  const page = document.body.dataset.page;
  const pageTitles={services:"Услуги",service:"Услуга",works:"Примеры работ",contacts:"Контакты"};
  document.title=page==='home'?site.name+' — автосервис':(pageTitles[page]||'Автосервис')+' — '+site.name;
  const calcHref = page === 'home' ? '#calculator' : 'index.html#calculator';
  const logo = `<a class="brand" href="index.html" aria-label="${esc(site.name)} — главная"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(site.name)}<small>АВТОСЕРВИС</small></span></a>`;
  document.getElementById('site-header').innerHTML = `
    <a class="skip-link" href="#main">Перейти к содержимому</a>
    ${site.demo?'<div class="demo-strip"><span>ДЕМОНСТРАЦИОННЫЙ САЙТ</span><span>Пример вашего будущего автосервиса</span><a class="demo-panel-link" href="admin.html">Демо-панель</a></div>':''}
    <header class="header"><div class="container header-inner">${logo}
      <nav class="desktop-nav" aria-label="Основная навигация"><a href="services.html" ${page==='services'||page==='service'?'aria-current="page"':''}>Услуги</a><a href="${calcHref}">Калькулятор</a><a href="works.html" ${page==='works'?'aria-current="page"':''}>Наш подход и работы</a><a href="contacts.html" ${page==='contacts'?'aria-current="page"':''}>Контакты</a></nav>
      <div class="header-actions">${callButton('button button-small button-outline header-call')}<span class="header-city">${icon('pin')} ${esc(site.city)}</span><button class="button button-small button-light" data-book>Записаться</button><button class="menu-toggle" aria-label="Открыть меню" aria-expanded="false" aria-controls="mobile-menu"><span></span><span></span></button></div>
    </div><nav id="mobile-menu" class="mobile-nav" aria-label="Мобильная навигация" hidden><a href="services.html">Услуги</a><a href="${calcHref}">Калькулятор стоимости</a><a href="works.html">Наш подход и работы</a><a href="contacts.html">Контакты</a></nav></header>`;
  function sectionHead(kicker,title,text='',extra='') { return `<div class="section-heading"><div><p class="eyebrow">${kicker}</p><h2>${title}</h2>${text?`<p class="section-description">${text}</p>`:''}</div>${extra}</div>`; }
  function serviceGrid(all = false) {
    return `<div class="service-filters" role="group" aria-label="Категория услуг">${['Все услуги','Обслуживание','Диагностика','Ремонт'].map((f,i)=>`<button class="filter-chip ${i===0?'active':''}" data-filter="${f}" aria-pressed="${i===0}">${f}</button>`).join('')}<span class="filter-count" aria-live="polite">${site.services.length} направлений</span></div><div class="services-grid">${site.services.map(s=>{
      const start=Math.min(...site.jobs.filter(j=>s.jobs.includes(j.id)).map(j=>j.price));
      return `<article class="service-card" data-category="${esc(s.category)}"><div class="service-card-top"><span class="service-icon">${icon(s.icon)}</span><span class="subtle-label">${esc(s.category)}</span></div><h3><a href="service.html?id=${s.id}">${esc(s.title)}</a></h3><p>${esc(s.short)}</p><div class="service-tags">${s.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div><div class="service-bottom"><span>от <b>${money(start)}</b><small>${site.demo?"пример тарифа":"стоимость работы"}</small></span><button class="round-button" data-add="${s.jobs[0]}" aria-label="Добавить в расчёт: ${esc(s.title)}">${icon('plus')}</button></div>${icon(s.icon,'card-watermark')}</article>`;
    }).join('')}</div>${all?'':`<p class="section-footnote">${site.demo?'Тарифы приведены для демонстрации. ':''}Точную стоимость определяют после уточнения автомобиля и работ.</p>`}`;
  }
  function calculator() {
    return `<section id="calculator" class="section calculator-section"><div class="container">${sectionHead('БЕЗ НЕОЖИДАННЫХ СУММ','Начнём с понятной<br>стоимости.','Выберите автомобиль и работы. Состав предварительной сметы — сразу перед вами.','<span class="outline-badge">Интерактивный расчёт</span>')}
    <div class="calculator-layout"><div class="calculator-controls"><fieldset class="class-fieldset"><legend>Ваш автомобиль</legend><div class="vehicle-options">${site.classes.map((c,i)=>`<label class="vehicle-option"><input type="radio" name="vehicle" value="${c.id}" ${i===0?'checked':''}><span>${icon(i===2?'car':'car')}<b>${esc(c.name)}</b></span></label>`).join('')}</div></fieldset>
    <div class="jobs-heading"><h3>Что нужно сделать?</h3><button class="text-button" id="reset-calc">Сбросить выбор</button></div>
    <div class="job-options">${site.jobs.map((j,i)=>`<label class="job-option ${i>5?'extra-job':''}"><input type="checkbox" name="job" value="${j.id}" ${['oil','filters'].includes(j.id)?'checked':''}><span class="custom-check">${icon('check')}</span><span class="job-name">${esc(j.name)}<small>${esc(j.unit)}</small></span><span class="job-price">${money(j.price)}</span></label>`).join('')}</div><button id="show-jobs" class="show-jobs text-button" aria-expanded="false" ${site.jobs.length<=6?"hidden":""}>Показать все работы <span>+${Math.max(0,site.jobs.length-6)}</span></button>
    <label class="materials-option"><span><b>Добавить расходные материалы</b><small>Примерная стоимость масла, фильтров и деталей</small></span><input id="materials" type="checkbox" role="switch"><span class="switch" aria-hidden="true"></span></label>
    </div><aside class="estimate-card" aria-label="Предварительная смета"><div class="estimate-top"><span class="eyebrow">ВАШ ПРЕДВАРИТЕЛЬНЫЙ РАСЧЁТ</span>${icon('car')}</div><p id="estimate-class" class="estimate-vehicle">Легковой автомобиль</p><div id="estimate-total" class="estimate-total" aria-live="polite" aria-atomic="true"></div><p class="estimate-caption">Ориентировочная стоимость</p><div id="estimate-lines" class="estimate-lines"></div><div class="estimate-subtotals"><p><span>Работы</span><b id="labor-total"></b></p><p><span>Материалы</span><b id="parts-total"></b></p></div><button id="estimate-book" class="button button-accent button-full" data-book>Обсудить этот расчёт</button><p class="estimate-note">${site.demo?"Это демонстрационные тарифы. ":""}Окончательная смета зависит от модели, состояния автомобиля и выбранных деталей.</p><div class="estimate-reassurance">${icon('shield')}<span>Сначала согласование.<br>Затем ремонт.</span></div></aside></div></div></section>`;
  }
  function approach() {
    return `<section class="section approach-section" id="approach"><div class="container approach-layout"><div><p class="eyebrow">СЕРВИС НА ВАШЕЙ СТОРОНЕ</p><h2>${esc(site.aboutTitle)}</h2><p class="section-description">${esc(site.aboutDescription)}</p><a class="button button-outline" href="works.html">Наш подход к работе</a><div class="approach-art">${photo(site.workshopPhoto,"Помещение и оборудование")}</div></div><div class="process-list">${[
      ['Слушаем и разбираемся','Вы рассказываете, что беспокоит. Мы уточняем задачу и подбираем необходимые проверки.','scan'],
      ['Объясняем и согласовываем','Обсуждаем причину, работы и детали. Дополнительные операции требуют отдельного согласования.','shield'],
      ['Ремонтируем и проверяем','Выполняем согласованный объём и проверяем результат перед выдачей автомобиля.','engine'],
      ['Возвращаем к вашим планам','Объясняем, что сделано и на что обратить внимание при дальнейшем обслуживании.','car']
    ].map(p=>`<article class="process-item"><span class="process-icon">${icon(p[2])}</span><div><h3>${esc(p[0])}</h3><p>${esc(p[1])}</p></div></article>`).join('')}</div></div></section>`;
  }
  function works() {return `<div class="works-grid">${site.works.map((w,i)=>`<article class="work-card"><div class="work-art work-art-${i}">${photo(w.photo,w.car)}${w.demo!==false?"<span class=\"outline-badge\">Демонстрационный пример</span>":""}</div><div class="work-content"><p class="subtle-label">${esc(w.car)}</p><h3>${esc(w.title)}</h3><p>${esc(w.text)}</p><button class="text-button" data-work="${w.id}">Посмотреть состав работ</button></div></article>`).join('')}</div>`;}
  function faq() {
    const questions=site.faqs||[];
    if(!questions.length)return "";
    return `<section class="section faq-section"><div class="container faq-layout"><div><p class="eyebrow">ПОЛЕЗНО ЗНАТЬ</p><h2>Остались<br>вопросы?</h2><p class="section-description">Несколько ответов<br>перед первым обращением.</p><button class="button button-outline" data-book>Задать свой вопрос</button></div><div class="faq-list">${questions.map(f=>`<details class="faq-item"><summary>${esc(f.question)}<span class="faq-plus" aria-hidden="true">+</span></summary><p>${esc(f.answer)}</p></details>`).join("")}</div></div></section>`;
  }
  function contactCTA() {return `<section class="section cta-section"><div class="container"><div class="cta-panel"><div><p class="eyebrow">ВАШ АВТОМОБИЛЬ. ВАШИ ПЛАНЫ.</p><h2>${esc(site.ctaTitle)}</h2><p>${esc(site.ctaText)}</p></div><div class="cta-actions"><button class="button button-dark" data-book>Обсудить ремонт</button><span>${demoBooking?"Тестовая заявка отправится в Telegram":liveBooking?"Оставьте контакт для обратной связи":"Форма работает в демонстрационном режиме"}</span></div><div class="cta-rings" aria-hidden="true"></div></div></div></section>`;}
  const breadcrumb = label=>`<div class="breadcrumbs"><a href="index.html">Главная</a><span>/</span><span>${label}</span></div>`;
  const main=document.getElementById('main');
  if(page==='home') {
    main.innerHTML=`<section class="hero"><div class="container hero-content"><div class="hero-copy"><p class="eyebrow"><span class="accent-line"></span>${esc(site.tagline)}</p><h1>${esc(site.heroTitle)}<br><span>${esc(site.heroSubtitle)}</span></h1><p class="hero-description">${esc(site.heroDescription)}</p><div class="hero-buttons"><a class="button button-accent" href="#calculator">Рассчитать стоимость</a><a class="button button-outline" href="services.html">Выбрать услугу</a></div><div class="hero-caption">${icon('shield')}<span>Понятная смета.<br>Согласование до начала работ.</span></div></div><div class="hero-image-wrap">${photo(site.heroPhoto,"Автомобиль или ваша мастерская","hero-image")}<div class="image-label"><span class="tiny-cross" aria-hidden="true">+</span>ВНИМАНИЕ К ДЕТАЛЯМ</div></div></div><div class="container hero-bottom"><span>ОТ ПЛАНОВОГО ТО ДО СЛОЖНЫХ ЗАДАЧ</span><div class="hero-brands"><span>Европа</span><span>Азия</span><span>Китай</span><span>Мультибрендовый сервис</span></div></div></section>
    <div class="promise-bar container"><span>${icon('scan')} Сначала выясняем причину</span><span>${icon('shield')} Согласуем каждую работу</span><span>${icon('check')} Проверяем результат</span></div>
    <section class="section" id="services"><div class="container">${sectionHead('ВСЁ, ЧТО НУЖНО ВАШЕМУ АВТО','От мелочей<br>до серьёзных задач.','Выберите направление. Состав работ и ориентир по стоимости — на странице услуги.')} ${serviceGrid()}</div></section>
    ${calculator()}${approach()}<section class="section"><div class="container">${sectionHead('ВНИМАНИЕ К ДЕТАЛЯМ','За каждой работой —<br>ваш автомобиль.','Обслуживание и ремонт на примерах. Демонстрационные сценарии отмечены отдельно.','<a class="button button-outline" href="works.html">Все примеры</a>')}${works()}</div></section>${faq()}${mapBlock()}${contactCTA()}`;
  } else if(page==='services') {
    main.innerHTML=`<section class="section inner-page"><div class="container">${breadcrumb('Услуги')}<p class="eyebrow">ОБСЛУЖИВАНИЕ И РЕМОНТ</p><h1>Нужная услуга.<br><span class="muted">Понятный следующий шаг.</span></h1><p class="lead">Плановое обслуживание, поиск неисправностей и ремонт.<br>Выберите направление или начните с предварительного расчёта.</p>${serviceGrid(true)}<p class="section-footnote">${site.demo?"Все цены на этом сайте демонстрационные. ":""}Расходные материалы и запчасти учитываются отдельно.</p></div></section>${calculator()}${contactCTA()}`;
  } else if(page==='service') {
    const id=new URLSearchParams(location.search).get('id');
    const service=site.services.find(s=>s.id===id);
    if(!service){main.innerHTML=`<section class="section inner-page"><div class="container">${breadcrumb('Услуга')}<p class="eyebrow">КАТАЛОГ УСЛУГ</p><h1>Выберем нужное<br>направление.</h1><p class="lead">Такой услуги нет в каталоге. Посмотрите доступные направления или опишите вашу задачу.</p><a class="button button-accent" href="services.html">Открыть каталог</a></div></section>${contactCTA()}`;}
    else {
      document.title=service.title+' — '+site.name;
      main.innerHTML=`<section class="section inner-page"><div class="container">${breadcrumb(`<a href="services.html">Услуги</a><span>/</span>${esc(service.title)}`)}<div class="detail-hero"><div><p class="eyebrow">${esc(service.category.toUpperCase())}</p><h1>${esc(service.title)}</h1><p class="lead">${esc(service.description)}</p><button class="button button-accent" data-add="${service.jobs.join(',')}">Добавить работы в расчёт</button></div><div class="detail-art">${photo(service.photo,service.title)}</div></div><div class="detail-columns"><section><h2>Когда стоит обратиться</h2><ul class="clean-list">${service.symptoms.map(t=>`<li>${icon('check')}<span>${esc(t)}</span></li>`).join('')}</ul><p class="section-footnote">Эти признаки помогают описать проблему, но не заменяют диагностику.</p></section><section><h2>Что входит в подход</h2><ul class="clean-list">${service.includes.map(t=>`<li>${icon('check')}<span>${esc(t)}</span></li>`).join('')}</ul></section></div><section class="detail-pricing"><p class="eyebrow">${site.demo?"ПРИМЕРЫ ТАРИФОВ":"СТОИМОСТЬ РАБОТ"}</p><h2>Прозрачно по составу.</h2>${site.jobs.filter(j=>service.jobs.includes(j.id)).map(j=>`<div class="price-row"><span>${esc(j.name)}<small>${esc(j.unit)}, без материалов</small></span><b>${money(j.price)}</b><button class="round-button" data-add="${j.id}" aria-label="Добавить в расчёт: ${esc(j.name)}">${icon('plus')}</button></div>`).join('')}<p class="section-footnote">${site.demo?"Демонстрационные тарифы. ":""}Объём дополнительных операций и окончательная стоимость требуют уточнения.</p></section></div></section>${approach()}${contactCTA()}`;
    }
  } else if(page==='works') {
    main.innerHTML=`<section class="section inner-page"><div class="container">${breadcrumb('Подход и работы')}<p class="eyebrow">ПОНЯТНО НА ПРИМЕРАХ</p><h1>Хорошая работа<br><span class="muted">видна в деталях.</span></h1><p class="lead">Истории обслуживания и ремонта.<br>Демонстрационные примеры отмечены отдельно.</p>${works()}</div></section>${approach()}${contactCTA()}`;
  } else if(page==='contacts') {
    main.innerHTML=`<section class="section inner-page"><div class="container">${breadcrumb('Контакты')}<p class="eyebrow">НАЧНЁМ С РАЗГОВОРА</p><h1>Ваш вопрос —<br><span class="muted">уже хорошее начало.</span></h1><p class="lead">Опишите задачу, уточните детали или обсудите предварительный расчёт.</p><div class="contacts-layout"><div class="contact-details"><article>${icon('pin')}<div><h2>Где находится сервис</h2><p>${site.address?esc(site.address):'Здесь появится адрес вашего автосервиса'}</p><small>${site.address?'Перед визитом уточните удобный въезд.':'Демо: реальный адрес и маршрут добавляются при адаптации.'}</small></div></article><article>${icon('clock')}<div><h2>Время для вашего автомобиля</h2><p>${esc(site.hours)}</p>${site.demo?"<small>Пример графика. В клиентской версии указываем фактический.</small>":""}</div></article><article>${icon('phone')}<div><h2>Связаться с сервисом</h2>${site.phone?`<a href="tel:${esc(site.phone.replace(/[^+\d]/g,''))}">${esc(site.phone)}</a>`:'<p>Телефон и мессенджеры вашего сервиса</p>'}${site.telegram?`<a class="contact-telegram" href="${esc(site.telegram)}" target="_blank" rel="noopener">Написать в Telegram</a>`:""}</div></article></div><div class="contact-demo-panel"><span class="outline-badge">${liveBooking?"Удобная запись":"Демонстрационный режим"}</span><h2>${liveBooking?"Начнём с вашей задачи.":"Покажем, как<br>начинается запись."}</h2><p>Короткая форма, удобный способ связи и ваша задача. Без длинных анкет.</p><button class="button button-accent" data-book>Открыть форму обращения</button><p class="section-footnote">Данные не отправляются и не сохраняются.</p></div></div></div></section>`;
  }
  if(page==="contacts")main.insertAdjacentHTML("beforeend",mapBlock());
  document.getElementById('site-footer').innerHTML=`<footer class="footer"><div class="container footer-top">${logo}<p>${esc(site.heroTitle)}<br>${esc(site.heroSubtitle)}</p><nav aria-label="Навигация в подвале"><a href="services.html">Услуги</a><a href="${calcHref}">Расчёт стоимости</a><a href="works.html">Примеры работ</a><a href="contacts.html">Контакты</a></nav><div><span class="footer-caption">РЕЖИМ РАБОТЫ</span><p>${esc(site.hours)}</p><button class="text-button" data-book>Обсудить ремонт</button></div></div><div class="container footer-bottom"><span>© ${new Date().getFullYear()} ${esc(site.name)}.${site.demo?" Демонстрационный сайт.":""}</span><span>${site.demo?"Цены и сценарии приведены для примера.":"Стоимость уточняется до начала работ."}</span><button class="text-button" data-privacy>${site.demo?"О данных в демоверсии":"Об обращениях и данных"}</button><a class="admin-entry" href="admin.html">Для владельца</a></div></footer><div class="mobile-dock">${callButton('dock-call')}<a href="${calcHref}">Рассчитать</a><button data-book>Записаться</button></div>`;
  document.getElementById('ui').innerHTML=`<div class="toast" role="status" aria-live="polite" hidden></div><dialog class="site-dialog" id="booking-dialog" aria-labelledby="booking-title"><button class="dialog-close round-button" data-close aria-label="Закрыть форму">${icon('close')}</button><div class="booking-body"><span class="outline-badge">Демонстрационная форма</span><h2 id="booking-title">С чего начнём?</h2><p class="dialog-description">Расскажите об автомобиле и задаче.<br>В демоверсии данные никуда не отправляются.</p><form id="booking-form" novalidate><label>Ваш автомобиль <span class="optional">необязательно</span><input name="car" autocomplete="off" placeholder="Например, Kia Ceed, 2019"></label><label>Что нужно сделать <span class="optional">необязательно</span><textarea name="message" rows="3" placeholder="Опишите задачу или симптомы"></textarea></label><div class="form-row"><label>Как ответить<select name="method"><option value="phone">По телефону</option><option value="telegram">В Telegram</option><option value="email">По почте</option></select></label><label><span id="contact-label">Телефон</span><input name="contact" inputmode="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" aria-describedby="contact-error" required></label></div><p id="contact-error" class="form-error" role="alert" hidden></p><button type="submit" class="button button-accent button-full">Посмотреть завершение записи</button><p class="form-note">Это пример интерфейса. Не вводите реальные персональные данные: запись и отправка отключены.</p></form></div><div class="booking-success" hidden><span class="success-icon">${icon('check')}</span><p class="eyebrow">ГОТОВО ДЛЯ ДЕМОНСТРАЦИИ</p><h2>Вот так просто<br>начинается обращение.</h2><p>Это демо. Заявка не отправлена, запись не создана. В рабочей версии обращение получит ваш сервис.</p><button class="button button-accent button-full" data-close>Понятно</button></div></dialog><dialog class="site-dialog content-dialog" id="content-dialog" aria-labelledby="content-title"><button class="dialog-close round-button" data-close aria-label="Закрыть">${icon('close')}</button><div id="content-body"></div></dialog>`;
  let selected=new Set(['oil','filters']);
  selected=new Set([...selected].filter(id=>site.jobs.some(j=>j.id===id)));
  const supplied = (new URLSearchParams(location.search).get('add')||'').split(',').filter(id=>site.jobs.some(j=>j.id===id));
  if(supplied.length)selected=new Set(supplied);
  let classId='car', materials=false, currentEstimate=estimate([...selected]);
  function updateCalc() {
    currentEstimate=estimate([...selected],classId,materials);
    const total=document.getElementById('estimate-total');if(!total)return;
    document.querySelectorAll('input[name="job"]').forEach(input=>input.checked=selected.has(input.value));
    document.getElementById('estimate-class').textContent=currentEstimate.vehicle.name;
    total.innerHTML=currentEstimate.low?`${money(currentEstimate.low)}<span>— ${money(currentEstimate.high)}</span>`:'<span class="empty-total">Выберите работы</span>';
    document.getElementById('estimate-lines').innerHTML=currentEstimate.jobs.length?currentEstimate.jobs.map(j=>`<div class="estimate-line"><span>${esc(j.name)}</span><button class="remove-job" data-remove="${j.id}" aria-label="Убрать: ${esc(j.name)}">×</button></div>`).join(''):'<p class="empty-estimate">Отметьте хотя бы одну работу слева — здесь появится предварительная смета.</p>';
    document.getElementById('labor-total').textContent=money(currentEstimate.labor);
    document.getElementById('parts-total').textContent=materials?money(currentEstimate.parts):'Не включены';
    document.getElementById('estimate-book').disabled=!currentEstimate.jobs.length;
    if(!reducedMotion.matches && typeof total.animate==='function') {
      total.getAnimations().forEach(animation=>animation.cancel());
      total.animate([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,easing:'cubic-bezier(.16,1,.3,1)'});
    }
  }
  updateCalc();
  document.querySelectorAll('input[name="job"]').forEach(input=>input.addEventListener('change',()=>{input.checked?selected.add(input.value):selected.delete(input.value);updateCalc();}));
  document.querySelectorAll('input[name="vehicle"]').forEach(input=>input.addEventListener('change',()=>{classId=input.value;updateCalc();}));
  document.getElementById('materials')?.addEventListener('change',e=>{materials=e.target.checked;updateCalc();});
  document.getElementById('reset-calc')?.addEventListener('click',()=>{selected.clear();materials=false;classId='car';document.getElementById('materials').checked=false;document.querySelector('input[name="vehicle"][value="car"]').checked=true;updateCalc();});
  document.getElementById('show-jobs')?.addEventListener('click',e=>{const btn=e.currentTarget,expanded=btn.getAttribute('aria-expanded')==='true';btn.setAttribute('aria-expanded',String(!expanded));document.querySelector('.job-options').classList.toggle('show-all',!expanded);btn.innerHTML=expanded?'Показать все работы <span>+${Math.max(0,site.jobs.length-6)}</span>':'Скрыть дополнительные работы';});
  document.querySelectorAll('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b===btn);b.setAttribute('aria-pressed',String(b===btn));});
    let count=0;document.querySelectorAll('.service-card').forEach(card=>{card.hidden=btn.dataset.filter!=='Все услуги'&&card.dataset.category!==btn.dataset.filter;if(!card.hidden)count++;});
    document.querySelector('.filter-count').textContent=`${count} ${count===1?'направление':count<5?'направления':'направлений'}`;
  }));
  const menuButton=document.querySelector('.menu-toggle'), menu=document.getElementById('mobile-menu');
  const closeMenu=()=>{menu.hidden=true;menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Открыть меню');};
  menuButton.addEventListener('click',()=>{const open=menuButton.getAttribute('aria-expanded')==='true';menu.hidden=open;menuButton.setAttribute('aria-expanded',String(!open));menuButton.setAttribute('aria-label',open?'Открыть меню':'Закрыть меню');});
  menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
  const dialogOpeners=new WeakMap();
  function openDialog(dialog,element){dialogOpeners.set(dialog,element||document.activeElement);dialog.showModal();document.body.classList.add('dialog-open');}
  document.querySelectorAll('dialog').forEach(dialog=>{
    dialog.addEventListener('close',()=>{document.body.classList.toggle('dialog-open',Boolean(document.querySelector('dialog[open]')));dialogOpeners.get(dialog)?.focus();if(dialog.id==='booking-dialog')document.getElementById('booking-form').reset();});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();}});
  });
  function toast(message){const el=document.querySelector('.toast');el.textContent=message;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,2600);}
  document.addEventListener('click',e=>{
    const close=e.target.closest('[data-close]');if(close){close.closest('dialog').close();return;}
    const demoCall=e.target.closest('[data-demo-call]');if(demoCall){document.getElementById('content-body').innerHTML=`<p class="eyebrow">ПРИМЕР КНОПКИ ЗВОНКА</p><h2 id="content-title">Связаться<br>в одно нажатие.</h2><p class="demo-call-number">+7 (000) 000-00-00</p><p>Это номер-заглушка для демонстрации. Когда владелец укажет телефон сервиса, кнопка откроет набор этого номера на устройстве.</p><p>Номер меняется в админ-панели: «Контакты и карта» → «Телефон».</p>`;openDialog(document.getElementById('content-dialog'),demoCall);return;}
    const add=e.target.closest('[data-add]');if(add){const ids=add.dataset.add.split(',');if(!document.getElementById('calculator')){location.href=`index.html?add=${encodeURIComponent(ids.join(','))}#calculator`;return;}ids.forEach(id=>selected.add(id));updateCalc();document.getElementById('calculator').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});toast('Работа добавлена в расчёт');return;}
    const remove=e.target.closest('[data-remove]');if(remove){const id=remove.dataset.remove;selected.delete(id);updateCalc();document.querySelector(`input[name="job"][value="${id}"]`)?.focus();return;}
    const book=e.target.closest('[data-book]');if(book){
      document.querySelector('.booking-body').hidden=false;document.querySelector('.booking-success').hidden=true;
      const form=document.getElementById('booking-form');form.reset();document.getElementById('contact-error').hidden=true;form.contact.removeAttribute('aria-invalid');setContactMethod('phone');
      form.dataset.withQuote=book.id==='estimate-book'?'true':'false';
      if(book.id==='estimate-book'&&currentEstimate.jobs.length)form.message.value=`${currentEstimate.vehicle.name}. ${currentEstimate.jobs.map(j=>j.name).join(', ')}. Предварительно: ${money(currentEstimate.low)} — ${money(currentEstimate.high)}. ${materials?'С примерными материалами.':'Без материалов.'}`;
      openDialog(document.getElementById('booking-dialog'),book);return;
    }
    const work=e.target.closest('[data-work]');if(work){const w=site.works.find(w=>w.id===work.dataset.work);document.getElementById('content-body').innerHTML=`${w.demo!==false?"<span class=\"outline-badge\">Демонстрационный пример</span>":""}<div class="modal-art">${photo(w.photo,w.car)}</div><p class="eyebrow">${esc(w.car)}</p><h2 id="content-title">${esc(w.title)}</h2><p>${esc(w.text)}</p><ul class="clean-list">${w.tasks.map(t=>`<li>${icon('check')}<span>${esc(t)}</span></li>`).join('')}</ul><p class="form-note">${w.demo!==false?"Это иллюстративный сценарий оформления работы.":"Состав работ зависит от конкретного автомобиля и согласуется отдельно."}</p>`;openDialog(document.getElementById('content-dialog'),work);return;}
    const privacy=e.target.closest('[data-privacy]');if(privacy){document.getElementById('content-body').innerHTML=demoBooking?`<p class="eyebrow">ТЕСТОВАЯ ЗАЯВКА</p><h2 id="content-title">Проверка отправки<br>в Telegram.</h2><p>Введённые автомобиль, задача, контакт и состав расчёта сохраняются на сервере и передаются владельцу этого демо в подключённый Telegram-чат. Используйте тестовые данные. Заявка получает метку «ДЕМО» и не создаёт запись на обслуживание.</p>`:liveBooking?`<p class="eyebrow">ОБРАБОТКА ОБРАЩЕНИЯ</p><h2 id="content-title">Чтобы ответить<br>на вашу задачу.</h2><p>${esc(site.privacyText)}</p><p>Получатель обращения: ${esc(site.name)}. Контакт сервиса: ${esc(site.phone)}.</p>`:'<p class="eyebrow">ДЕМОНСТРАЦИОННЫЙ РЕЖИМ</p><h2 id="content-title">Ваши данные<br>остаются у вас.</h2><p>Форма в этой версии не отправляет данные на сервер, не сохраняет их в хранилище браузера и не создаёт запись. Введённые значения очищаются после закрытия формы.</p>';openDialog(document.getElementById('content-dialog'),privacy);}
  });
  const form=document.getElementById('booking-form');
  form.elements.car.maxLength=200;form.elements.message.maxLength=2000;form.elements.contact.maxLength=150;
  form.insertAdjacentHTML('afterbegin','<label class="form-honeypot" aria-hidden="true">Сайт<input name="website" tabindex="-1" autocomplete="off"></label>');
  if(liveBooking){
    document.querySelector('.booking-body>.outline-badge').textContent=demoBooking?'Тестовая заявка в Telegram':'Обращение в сервис';
    document.querySelector('.booking-body>.dialog-description').textContent=demoBooking?'Проверьте, как работает отправка: заявка сохранится в панели и будет передана владельцу демо в Telegram.':'Расскажите об автомобиле и задаче. Оставьте удобный контакт для ответа.';
    form.querySelector('button[type="submit"]').textContent=demoBooking?'Отправить тестовую заявку':'Отправить заявку';
    form.querySelector('.form-note').textContent=demoBooking?'Это настоящая отправка данных владельцу демо. Используйте тестовые данные: запись на обслуживание не создаётся.':'Запись и время визита подтвердит сотрудник сервиса после связи с вами.';
    document.getElementById('contact-error').insertAdjacentHTML('beforebegin','<label class="booking-consent"><input type="checkbox" name="consent"><span>Согласен на обработку контакта для ответа на обращение. <button type="button" class="inline-policy" data-privacy>Подробнее</button></span></label>');
    if(demoBooking)form.querySelector('.booking-consent>span').firstChild.textContent='Согласен на сохранение тестовой заявки и передачу введённых данных владельцу демо в Telegram. ';
    document.querySelector('.contact-demo-panel>.section-footnote')?.replaceChildren(document.createTextNode(demoBooking?'Тестовая заявка сохраняется в панели и отправляется владельцу демо в Telegram.':'Используем контакт только для ответа и согласования обслуживания.'));
  }
  const contactInput=form.elements.contact,error=document.getElementById('contact-error');
  error.insertAdjacentHTML('beforebegin','<div class="contact-feedback"><p id="contact-hint" class="contact-hint" role="status" aria-live="polite"></p><button type="button" class="contact-suggestion" id="contact-suggestion" hidden></button></div>');
  const contactHint=document.getElementById('contact-hint'),suggestionButton=document.getElementById('contact-suggestion');
  contactInput.setAttribute('aria-describedby','contact-hint contact-error');
  contactInput.spellcheck=false;contactInput.setAttribute('autocapitalize','none');
  let contactTouched=false,lastContactValue='';
  const contactHelp={phone:'Начните с +7, 8 или 10 цифр номера. Для другой страны — + и код.',email:'Например, name@mail.ru. Можно вставить адрес целиком.',telegram:'Укажите @username или телефон с кодом страны.'};
  function checkContact(showError=false){
    const result=window.ContactValidation.validate(form.elements.method.value,contactInput.value);
    const showInvalid=showError&&!result.valid;
    error.hidden=!showInvalid;if(showInvalid)error.textContent=result.message;
    contactInput.setAttribute('aria-invalid',String(showInvalid));
    contactInput.classList.toggle('contact-valid',result.valid&&!result.suggestion);
    contactHint.textContent=contactInput.value.trim()?result.message:contactHelp[form.elements.method.value];
    contactHint.classList.toggle('is-valid',result.valid&&!result.suggestion);
    contactHint.classList.toggle('is-suggestion',Boolean(result.suggestion));
    suggestionButton.hidden=!result.suggestion;
    suggestionButton.textContent=result.suggestion?'Исправить на '+result.suggestion:'';
    suggestionButton.dataset.suggestion=result.suggestion||'';
    return result;
  }
  function setContactMethod(method){const input=form.elements.contact;const states={phone:['Телефон','+7 (___) ___-__-__','tel','tel'],telegram:['Telegram','@username','text','off'],email:['Электронная почта','name@example.ru','email','email']};const s=states[method];document.getElementById('contact-label').textContent=s[0];input.placeholder=s[1];input.inputMode=s[2];input.autocomplete=s[3];input.maxLength=method==='email'?254:method==='phone'?40:50;input.value='';contactTouched=false;lastContactValue='';checkContact();}
  form.elements.method.addEventListener('change',e=>setContactMethod(e.target.value));
  contactInput.addEventListener('input',event=>{
    if(event.isComposing)return;
    if(form.elements.method.value==='phone'&&contactInput.selectionStart===contactInput.value.length){
      let raw=contactInput.value;
      if(event.inputType==='deleteContentBackward'&&raw.length<lastContactValue.length&&raw.replace(/\D/g,'').length===lastContactValue.replace(/\D/g,'').length)raw=raw.replace(/\d\D*$/,'');
      contactInput.value=window.ContactValidation.formatPhone(raw);
    }
    lastContactValue=contactInput.value;checkContact(contactTouched);
  });
  contactInput.addEventListener('blur',()=>{contactTouched=true;if(form.elements.method.value==='phone')contactInput.value=window.ContactValidation.formatPhone(contactInput.value);else contactInput.value=contactInput.value.trim();lastContactValue=contactInput.value;checkContact(true);});
  suggestionButton.addEventListener('click',()=>{contactInput.value=suggestionButton.dataset.suggestion;checkContact();contactInput.focus();});
  setContactMethod('phone');
  form.addEventListener('submit',async e=>{e.preventDefault();contactTouched=true;const input=form.elements.contact,method=form.elements.method.value,result=checkContact(true);
    if(!result.valid){input.focus();return;}
    const value=result.normalized;
    if(liveBooking){
      if(!form.elements.consent.checked){error.textContent='Подтвердите согласие на обработку обращения.';error.hidden=false;form.elements.consent.focus();return;}
      const submit=form.querySelector('button[type="submit"]');submit.disabled=true;submit.textContent='Отправляем…';
      try{
        const quoteIncluded=form.dataset.withQuote==='true';
        const response=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({car:form.elements.car.value,message:form.elements.message.value,contact:value,method,consent:true,website:form.elements.website.value,jobIds:quoteIncluded?[...selected]:[],classId,materials})});
        const result=await response.json();if(!response.ok||!result.received)throw new Error(result.message||'Не удалось отправить обращение.');
        document.querySelector('.booking-success .eyebrow').textContent=demoBooking?'ТЕСТОВАЯ ЗАЯВКА ПРИНЯТА':'ОБРАЩЕНИЕ ПРИНЯТО';
        document.querySelector('.booking-success h2').textContent=demoBooking?(result.telegramDelivered?'Тест отправлен в Telegram.':'Тест сохранён в панели.'):'Спасибо за обращение.';
        document.querySelector('.booking-success>p:not(.eyebrow)').textContent=demoBooking?(result.telegramDelivered?'Владелец демо получил сообщение с меткой «ДЕМО». Это проверка формы, запись на обслуживание не создана.':'Доставить сообщение в Telegram пока не удалось. Заявка сохранена со статусом ошибки; владелец может повторить отправку из панели.'):'Заявка сохранена. Сотрудник сервиса свяжется с вами по указанному контакту для уточнения задачи и времени визита.';
      }catch(problem){error.textContent=problem.message||'Нет соединения с сервером. Повторите или свяжитесь с сервисом по телефону.';error.hidden=false;return;}
      finally{submit.disabled=false;submit.textContent=demoBooking?'Отправить тестовую заявку':'Отправить заявку';}
    }
    form.reset();document.querySelector('.booking-body').hidden=true;document.querySelector('.booking-success').hidden=false;document.querySelector('.booking-success button').focus();
  });
  document.querySelectorAll('.faq-item').forEach(item=>item.addEventListener('toggle',()=>{if(item.open)document.querySelectorAll('.faq-item').forEach(other=>{if(other!==item)other.open=false;});}));

  // Reveal once, with a small stagger within each group. Content stays visible
  // when motion is reduced or IntersectionObserver is unavailable.
  const revealTargets=[...document.querySelectorAll('.section-heading,.service-card,.calculator-controls,.estimate-card,.approach-layout>div,.process-item,.work-card,.faq-layout>div,.cta-panel,.contact-details article,.contact-demo-panel,.detail-columns>section,.detail-pricing')];
  let revealObserver;
  function showAllContent(){
    revealObserver?.disconnect();
    revealTargets.forEach(el=>{el.classList.remove('reveal-ready');el.classList.add('is-visible');});
  }
  if(!reducedMotion.matches && 'IntersectionObserver' in window){
    revealObserver=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');revealObserver.unobserve(entry.target);}});
    },{threshold:.08,rootMargin:'0px 0px -24px 0px'});
    revealTargets.forEach(el=>{
      const grouped=el.matches('.service-card,.work-card,.process-item');
      const index=grouped?[...el.parentElement.children].indexOf(el)%3:0;
      el.style.setProperty('--reveal-delay',`${index*65}ms`);
      el.classList.add('reveal-ready');revealObserver.observe(el);
    });
  }
  reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches)showAllContent();});
  document.addEventListener('click',event=>{
    const button=event.target.closest('.button,.round-button,.mobile-dock button');
    if(!button || button.disabled || reducedMotion.matches)return;
    button.querySelectorAll('.button-ripple').forEach(el=>el.remove());
    const rect=button.getBoundingClientRect(),ripple=document.createElement('span');
    ripple.className='button-ripple';ripple.setAttribute('aria-hidden','true');
    ripple.style.setProperty('--ripple-x',`${event.detail?event.clientX-rect.left:rect.width/2}px`);
    ripple.style.setProperty('--ripple-y',`${event.detail?event.clientY-rect.top:rect.height/2}px`);
    button.append(ripple);ripple.addEventListener('animationend',()=>ripple.remove(),{once:true});
  });
  if(window.matchMedia('(hover: hover) and (pointer: fine)').matches){
    document.querySelectorAll('.service-card').forEach(card=>{
      let pointerFrame;
      card.addEventListener('pointermove',event=>{
        if(reducedMotion.matches)return;
        cancelAnimationFrame(pointerFrame);
        pointerFrame=requestAnimationFrame(()=>{
          const rect=card.getBoundingClientRect();
          card.style.setProperty('--pointer-x',`${event.clientX-rect.left}px`);
          card.style.setProperty('--pointer-y',`${event.clientY-rect.top}px`);
        });
      });
      card.addEventListener('pointerleave',()=>cancelAnimationFrame(pointerFrame));
    });
  }
  if(site.copyProtection!==false){
    document.body.classList.add('protect-copy');
    const editable=target=>target instanceof Element&&Boolean(target.closest('input,textarea,select,[contenteditable="true"],.allow-copy'));
    ['copy','cut','selectstart'].forEach(type=>document.addEventListener(type,event=>{if(!editable(event.target))event.preventDefault();}));
    document.addEventListener('dragstart',event=>{if(event.target instanceof Element&&event.target.closest('img'))event.preventDefault();});
    document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&!event.altKey&&['a','c','x'].includes(event.key.toLowerCase())&&!editable(event.target))event.preventDefault();});
  }
})();
