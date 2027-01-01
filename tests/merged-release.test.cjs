const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {JSDOM}=require('jsdom');const root=path.resolve(__dirname,'..');
const hashes=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/outer-style-hashes.json')));
test('outer stylesheets remain byte-for-byte unchanged',()=>{for(const [name,hash] of Object.entries(hashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex'),hash,name);});
function load(file,url,mobile=false){
 const errors=[],vc=new (require('jsdom').VirtualConsole)();vc.on('jsdomError',e=>errors.push(String(e)));
 const dom=new JSDOM(fs.readFileSync(path.join(root,file),'utf8'),{url,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window,d=w.document;w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=()=>{};w.matchMedia=query=>({matches:mobile&&query.includes('max-width: 760px'),addEventListener(){}});w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 // Scripts run in document order, exactly as the browser's deferred scripts do.
 for(const s of d.querySelectorAll('script[src]')){const p=path.join(root,new URL(s.src).pathname);assert.ok(fs.existsSync(p),p);w.eval(fs.readFileSync(p,'utf8'));}
 return {dom,w,d,errors};
}
function target(d,sel){const u=new URL(d.querySelector(sel).href);return path.join(root,u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname);}
for(const locale of ['ar','en']){
 const dir=locale==='en'?'en/':'';
 const serviceArea=locale==='en'?/Cairo Airport area.*Nozha.*Heliopolis.*Sheraton.*nearby parts of Nasr City/:/منطقة مطار القاهرة.*النزهة.*مصر الجديدة.*شيراتون.*أجزاء قريبة من مدينة نصر/;
 test(locale+': home page shows the workshop, defers original photos and hands ordering to order.html',()=>{
  const {dom,d,errors}=load(dir+'index.html','http://localhost/'+dir);
  assert.equal(d.documentElement.dir,locale==='en'?'ltr':'rtl');assert.ok(d.querySelector('link[href*="fonts.googleapis.com/css2?family=Cairo"]'));
  assert.match(d.querySelector('.hero-note').textContent,serviceArea);
  const paymentFaq=d.querySelector('.faq-item:last-of-type p').textContent;
  const paymentFaqData=JSON.parse(d.querySelectorAll('script[type="application/ld+json"]')[1].textContent).mainEntity.at(-1).acceptedAnswer.text;
  const paymentFaqChecks=locale==='en'?[/standalone diagnosis: EGP 150 paid in full when you hand over the device for inspection/i,/you pay 50% of the agreed price when you hand your device to us, and the rest when we return it after the work/i,/cleaning has no inspection fee/i,/imported parts are paid in full before we order them/i]:[/فحص الأعطال المستقل: 150 جنيه كاملة وقت ما تسلّمنا الجهاز للفحص/,/في باقي الخدمات: 50% من السعر المتفق عليه لما تسلّمنا جهازك، والباقي لما نرجّعهولك بعد انتهاء الشغل/,/التنظيف بدون رسوم فحص/,/القطع المستوردة تُدفع كاملة قبل ما نطلبها/];
  for(const phrase of paymentFaqChecks){assert.match(paymentFaq,phrase);assert.match(paymentFaqData,phrase);}
  assert.match(d.querySelector('.hero-note').textContent,locale==='en'?/public handover.*covers their own travel costs/:/مكان عام للاستلام والتسليم.*يتحمل تكلفة انتقاله/);
  assert.doesNotMatch(d.body.textContent,locale==='en'?/Home-based workshop/:/ورشة من المنزل/);
  assert.doesNotMatch(d.body.textContent,/1\s*(?:–|-|to)\s*5 weeks|1 إلى 5 أسابيع/);
  assert.equal(d.querySelectorAll('.demo-photos img').length,8);assert.equal(d.querySelector('#photoLarge').hasAttribute('src'),false);
  let thumbnailBytes=0;
  for(const img of d.querySelectorAll('.demo-photos img')){
   assert.match(img.src,/\/demos\/thumbs\/.*\.webp$/);assert.equal(img.loading||img.getAttribute('loading'),'lazy');
   const thumbnail=path.join(root,new URL(img.src).pathname);assert.ok(fs.existsSync(thumbnail));thumbnailBytes+=fs.statSync(thumbnail).size;
   assert.ok(img.width>0&&img.height>0,'gallery thumbnails reserve their intrinsic dimensions');
   assert.equal(Number(img.closest('figure').style.flexGrow),img.width/img.height);
  }
  assert.ok(thumbnailBytes<200_000,`gallery thumbnail payload: ${thumbnailBytes} bytes`);
   const demoCards=d.querySelectorAll('.demo-card');
   assert.equal(demoCards.length,5);
   for(const card of demoCards){
    assert.equal(card.querySelector('.demo-badge').textContent,locale==='en'?'Example on one of my personal devices':'تجربة على جهاز من أجهزتي الشخصية');
    assert.ok(card.querySelectorAll('figcaption').length>0);
    assert.ok(card.querySelectorAll('p').length>0);
   }
   assert.deepEqual([...demoCards[0].querySelectorAll('figcaption')].map(c=>c.textContent),locale==='en'?['Before cleaning','After cleaning']:['قبل التنظيف','بعد التنظيف']);
   assert.match(demoCards[2].querySelector('figcaption').textContent,locale==='en'?/cover removed/:/فتح الغطاء/);
   assert.match(demoCards[4].querySelector('figcaption').textContent,locale==='en'?/before cleaning/:/قبل التنظيف/);
  d.querySelector('.photo-button').click();assert.equal(d.querySelector('#photoDialog').open,true);assert.match(d.querySelector('#photoLarge').src,/\/demos\/heatsink-before\.jpeg$/);assert.equal(d.querySelector('#downloadPhoto').href,d.querySelector('#photoLarge').src);
  // Ordering lives on its own page: no calculator on the home page.
  for(const id of ['requestForm','deviceStage','quickInquiry','mobileQuote'])assert.equal(d.getElementById(id),null,id);
  assert.equal(d.querySelector('.hero-cta').getAttribute('href'),'order.html#deviceStage');
  assert.equal(d.querySelector('.hero-help').getAttribute('href'),'order.html#quickInquiry');
  assert.equal(d.querySelector('.header-contact').getAttribute('href'),'order.html');
  assert.match(d.querySelector('.hero-cta').textContent,locale==='en'?/Know the service/:/عارف الخدمة/);
  assert.match(d.querySelector('.hero-help').textContent,locale==='en'?/Not sure/:/مش متأكد/);
  assert.ok(fs.existsSync(target(d,'.hero-cta')));assert.ok(fs.existsSync(target(d,'.language-switch')));
  assert.match(d.querySelector('.demo-action').getAttribute('href'),/^order\.html\?ask=.+#quickInquiry$/);
  // Every in-page anchor on this page exists.
  for(const a of d.querySelectorAll('a[href^="#"]'))if(a.getAttribute('href').length>1)assert.ok(d.getElementById(a.getAttribute('href').slice(1)),a.getAttribute('href'));
  assert.deepEqual(errors,[]);dom.window.close();
 });
 test(locale+': order page runs the whole flow, prefills from the gallery link and has no gallery',()=>{
  const {dom,w,d,errors}=load(dir+'order.html','http://localhost/'+dir+'order.html?ask='+encodeURIComponent('Similar work: Fan')+'#quickInquiry');
  assert.equal(d.documentElement.dir,locale==='en'?'ltr':'rtl');assert.equal(d.querySelectorAll('h1').length,1);
  assert.match(d.querySelector('.section-intro').textContent,serviceArea);
  assert.match(d.querySelector('.section-intro').textContent,locale==='en'?/public handover.*covers their own travel costs/:/مكان عام للاستلام والتسليم.*يتحمل تكلفة انتقاله/);
  assert.doesNotMatch(d.body.textContent,locale==='en'?/Home-based workshop/:/ورشة من المنزل/);
  assert.doesNotMatch(d.body.textContent,/1\s*(?:–|-|to)\s*5 weeks|1 إلى 5 أسابيع/);
  const entryPaths=d.querySelectorAll('.entry-path');
  assert.equal(entryPaths.length,2);
  assert.equal(entryPaths[0].getAttribute('href'),'#deviceStage');
  assert.equal(entryPaths[1].getAttribute('href'),'#quickInquiry');
  for(const path of entryPaths){
   assert.equal(path.querySelector('.entry-path-number'),null,'alternative cards are not numbered steps');
   const icon=path.querySelector('.entry-path-icon');
   assert.ok(icon&&icon.matches('svg'));assert.equal(icon.getAttribute('aria-hidden'),'true');
  }
  assert.ok(entryPaths[0].querySelector('.entry-path-icon-estimate'));
  assert.ok(entryPaths[1].querySelector('.entry-path-icon-help'));
  const questionGlyph=entryPaths[1].querySelector('.entry-path-icon-help text');
  assert.ok(questionGlyph,'question mark uses a readable text glyph');
  assert.equal(questionGlyph.textContent,'?');
  assert.equal(questionGlyph.getAttribute('x'),'12.5');
  assert.equal(questionGlyph.getAttribute('y'),'9.5');
  assert.equal(questionGlyph.getAttribute('font-size'),'17');
  assert.equal(questionGlyph.getAttribute('font-weight'),'700');
  assert.equal(questionGlyph.getAttribute('text-anchor'),'middle');
  assert.equal(questionGlyph.getAttribute('dominant-baseline'),'central');
  assert.equal(questionGlyph.getAttribute('fill'),'currentColor');
  assert.equal(questionGlyph.getAttribute('stroke'),'#e8eef2');
  assert.equal(questionGlyph.getAttribute('stroke-width'),'1.2');
  assert.equal(questionGlyph.getAttribute('paint-order'),'stroke fill');
  assert.deepEqual([...d.querySelectorAll('.order-progress [data-order-step] b')].map(step=>step.textContent),['1','2','3'],'sequential request steps remain numbered');
  assert.match(entryPaths[0].textContent,locale==='en'?/Know which service/:/عارف الخدمة/);
  assert.match(entryPaths[1].textContent,locale==='en'?/Not sure/:/مش متأكد/);
  const paymentCopy=locale==='en'?[
   /you pay 50% (?:of the agreed price )?when you hand your device to us, and the rest when we return it after the work/i,
   /EGP 150.*hand over (?:(?:the|your) )?device for inspection/i,
   /imported parts are paid (?:for )?in full before (?:we order them|ordering)/i
  ]:[
   /تدفع 50%(?: من السعر المتفق عليه)? لما تسلّمنا جهازك، والباقي لما نرجّعهولك بعد انتهاء الشغل/,
   /150 جنيه.*تسلّمنا الجهاز للفحص/,
   /القطع المستوردة تُدفع كاملة قبل (?:ما نطلبها|طلبها)/
  ];
  for(const phrase of paymentCopy){assert.match(d.querySelector('.payment-note').textContent,phrase);assert.match(d.querySelector('.policy-details').textContent,phrase);}
  assert.match(d.querySelector('.inspection-note').textContent,locale==='en'?/paid in full when you hand over your device for inspection/i:/كاملة وقت ما تسلّمنا الجهاز للفحص/);
  const reassurance=d.querySelector('#sendButton + .request-reassurance');
  assert.ok(reassurance);
  for(const phrase of (locale==='en'?[/usually the final price/,/confirmed with you on WhatsApp before work/,/parts are separate/,/inspection finds extra parts or another issue/,/get your WhatsApp approval/,/does not submit a service request/,/confirm a booking/,/press Send there/]:[/غالبًا سعر الخدمة الظاهر هو السعر النهائي/,/نؤكده معك على واتساب قبل الشغل/,/قطع الغيار منفصلة/,/كشف الفحص عن قطع إضافية أو مشكلة أخرى/,/موافقتك على واتساب/,/لا يرسل طلب الصيانة/,/لا يؤكد الحجز/,/اضغط إرسال هناك/]))assert.match(reassurance.textContent,phrase);
  assert.equal(d.getElementById('workGallery'),null);assert.equal(d.getElementById('photoDialog'),null);
  assert.equal(d.querySelector('#inqNotes').value,'Similar work: Fan');assert.equal(d.querySelector('#quickInquiry').open,true);
  assert.ok(fs.existsSync(target(d,'.language-switch')));assert.ok(fs.existsSync(target(d,'.wordmark')));
  assert.match(d.querySelector('[data-whatsapp]').href,/^https:\/\/wa\.me\/201277048080\?text=/);
  // The standalone inspection path must show the full charge at handover.
  d.querySelector('[data-category="playstation"]').click();
  const select=d.querySelector('#device');select.value='ps4';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  d.querySelector('#nextService').click();d.querySelector('#chooseInspection').click();
  const paymentEstimate=d.querySelector('#paymentEstimate').textContent.replace(/[\u2066-\u2069]/g,'');
  assert.equal(d.querySelector('#checkout').hidden,false);assert.match(paymentEstimate,/150/);
  assert.match(paymentEstimate,locale==='en'?/Due from you when you hand your device over/i:/المطلوب منك لما تسلّمنا جهازك/);
  assert.match(d.querySelector('#paymentEstimate p').textContent.replace(/[\u2066-\u2069]/g,''),locale==='en'?/when you hand your device over to us.*when we return it after the work.*paid in full when you hand over the device for inspection.*paid in full before we order/i:/لما تسلّمنا جهازك.*لما نرجّعهولك بعد انتهاء الشغل.*يُدفع كاملًا وقت تسليم الجهاز للفحص.*تُدفع كاملة قبل طلبها/);
  assert.equal(d.querySelector('#moddingOptIn').required,false);
  for(const a of d.querySelectorAll('a[href^="#"]'))if(a.getAttribute('href').length>1)assert.ok(d.getElementById(a.getAttribute('href').slice(1)),a.getAttribute('href'));
  assert.deepEqual(errors,[]);dom.window.close();
 });
 test(locale+': same-page inquiry links open the disclosure without preventing manual closure',async()=>{
  const {dom,w,d}=load(dir+'order.html','http://localhost/'+dir+'order.html');
  const inquiry=d.getElementById('quickInquiry');
  assert.equal(inquiry.open,false);
  const hashChange=new Promise(resolve=>w.addEventListener('hashchange',resolve,{once:true}));
  d.querySelector('a[href="#quickInquiry"]').click();
  await hashChange;
  assert.equal(inquiry.open,true);
  inquiry.querySelector('summary').click();
  await new Promise(resolve=>w.setTimeout(resolve,0));
  assert.equal(inquiry.open,false);
  dom.window.close();
 });
 test(locale+': mobile estimate, grouped service choices and step validation stay clear',()=>{
  const {dom,w,d,errors}=load(dir+'order.html','http://localhost/'+dir+'order.html',true);
  const stepLinks=[...d.querySelectorAll('[data-order-step]')];
  assert.equal(stepLinks[0].querySelector('[data-progress-state]').textContent,locale==='en'?'Current':'الحالية');
  assert.equal(stepLinks[1].querySelector('[data-progress-state]').textContent,locale==='en'?'Incomplete':'لم تكتمل');
  d.querySelector('[data-category="playstation"]').click();
  const device=d.querySelector('#device');device.value='ps4';device.dispatchEvent(new w.Event('change',{bubbles:true}));
  d.querySelector('#nextService').click();
  assert.equal(d.querySelector('#mobileQuote').hidden,false,'mobile summary remains available before selecting a service');
  assert.match(d.querySelector('#mobileQuoteLabel').textContent,locale==='en'?/Choose a service/:/اختار خدمة/);
  const service=d.querySelector('#mainService'),trigger=d.querySelector('#mainService-trigger');
  trigger.click();
  const menu=d.querySelector('#mainService-options');
  const headings=[...menu.querySelectorAll('.choice-group-label')].map(node=>node.textContent);
  for(const heading of (locale==='en'?['Cleaning and cooling','Repairs and parts','Software and setup','Diagnosis']:['تنظيف وتبريد','إصلاحات وقطع غيار','أنظمة وإعدادات','فحص الأعطال']))assert.ok(headings.includes(heading),heading);
  const disc=menu.querySelector('[role=option][data-value="disc"]');
  assert.ok(disc.querySelector('.choice-description'));
  assert.match(disc.querySelector('.choice-description').textContent,locale==='en'?/parts.*separate/i:/قطع.*منفصل/);
  trigger.dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));
  trigger.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  assert.equal(service.value,'inspect','keyboard selection maps grouped rows back to service IDs');
  trigger.click();
  d.querySelector('#mainService-options [role=option][data-value="disc"]').click();
  assert.equal(service.value,'disc');
  assert.equal(d.querySelector('#mobilePaymentEstimate').hidden,false);
  const paymentText=d.querySelector('#mobilePaymentEstimate').textContent.replace(/[\u2066-\u2069]/g,'');
  assert.match(paymentText,locale==='en'?/Due when you hand over the device.*Remaining when we return the device after work/s:/تسليم الجهاز.*استلام الجهاز بعد الشغل/s);
  assert.match(d.querySelector('#mobileQuoteNote').textContent,locale==='en'?/Parts.*separately.*Each person's commute.*separate/:/قطع الغيار.*منفصلة.*مصاريف انتقال كل طرف على حسابه/);
  assert.equal(stepLinks[0].querySelector('[data-progress-state]').textContent,locale==='en'?'Complete':'مكتملة');
  assert.match(stepLinks[1].querySelector('[data-progress-state]').textContent,locale==='en'?/Current · complete/:/الحالية · مكتملة/);
  d.querySelector('#nextContact').click();
  d.querySelector('#sendButton').click();
  assert.equal(d.querySelector('#name').getAttribute('aria-invalid'),'true');
  assert.equal(d.activeElement.id,'name');
  assert.match(d.querySelector('#nameError').textContent,locale==='en'?/Enter your name/:/اكتب اسمك/);
  assert.match(d.querySelector('#formError').textContent,locale==='en'?/Name/:/الاسم/);
  assert.match(stepLinks[2].querySelector('[data-progress-state]').textContent,locale==='en'?/Current/:/الحالية/);
  assert.equal(d.querySelector('#stepInfo').hidden,false);
  for(const [id,value] of [['name','Test'],['phone','01000000000']]){const field=d.getElementById(id);field.value=value;field.dispatchEvent(new w.Event('input',{bubbles:true}));}
  d.querySelector('#agree').click();d.querySelector('#sendButton').click();
  assert.equal(d.querySelector('#successBox').classList.contains('hidden'),false);
  assert.equal(stepLinks[2].dataset.progressState,'ready');
  assert.match(stepLinks[2].querySelector('[data-progress-state]').textContent,locale==='en'?/message ready/:/الرسالة جاهزة/);
  assert.match(d.querySelector('#successBox').textContent,locale==='en'?/request has not been sent yet/:/الطلب لسه ما اتبعتش/);
  d.querySelector('#reviewAddDevice').click();
  assert.equal(d.querySelector('#mobileQuote').hidden,false);
  assert.equal(d.querySelector('#mobilePaymentEstimate').hidden,true,'do not present a partial payment split while another device is incomplete');
  assert.equal(d.querySelector('#mobileQuotePending').hidden,false);
  assert.deepEqual(errors,[]);
  dom.window.close();
 });
 test(locale+': entry-path highlight follows the selected anchor and clears when no path is selected',async()=>{
  const {dom,w,d}=load(dir+'order.html','http://localhost/'+dir+'order.html');
  const [estimate,inquiry]=d.querySelectorAll('.entry-path');
  const currentPath=()=>[...d.querySelectorAll('.entry-path')].filter(link=>link.getAttribute('aria-current')==='location');
  assert.deepEqual(currentPath(),[]);
  let changed=new Promise(resolve=>w.addEventListener('hashchange',resolve,{once:true}));
  estimate.click();await changed;
  assert.deepEqual(currentPath(),[estimate]);
  changed=new Promise(resolve=>w.addEventListener('hashchange',resolve,{once:true}));
  inquiry.click();await changed;
  assert.deepEqual(currentPath(),[inquiry]);
  changed=new Promise(resolve=>w.addEventListener('hashchange',resolve,{once:true}));
  w.location.hash='';
  await changed;
  assert.deepEqual(currentPath(),[]);
  dom.window.close();
 });
 test(locale+': entry-path selection, hover and keyboard focus have distinct styles',()=>{
  const css=fs.readFileSync(path.join(root,'pages.css'),'utf8');
  const rule=selector=>{
   const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   const match=css.match(new RegExp('(?:^|})\\s*'+escaped+'\\s*\\{([^}]*)\\}'));
   assert.ok(match,'missing CSS rule for '+selector);
   return Object.fromEntries([...match[1].matchAll(/([\w-]+)\s*:\s*([^;]+);?/g)].map(([,name,value])=>[name,value.trim()]));
  };
  const selected=rule('.entry-path[aria-current=location]');
  const hover=rule('.entry-path:hover:not([aria-current=location])');
  const focus=rule('.entry-path:focus-visible');
  assert.equal(selected['border-color'],'#32634d');
  assert.equal(selected.background,'#eaf1e4');
  assert.equal(hover['border-color'],'#73858b');
  assert.equal(hover.background,'#f2f5f6');
  assert.notEqual(hover.background,selected.background);
  assert.notEqual(hover['border-color'],selected['border-color']);
  assert.equal(focus.outline,'3px solid #a45b0b');
  assert.equal(focus['outline-offset'],'3px');
  const tablet=css.match(/@media\(max-width:900px\)\{([^}]*)\}/)?.[1]||'';
  assert.match(tablet,/\.entry-paths\{grid-template-columns:1fr/,'tablet entry choices stack before their copy is compressed');
  const mobileStart=css.lastIndexOf('@media(max-width:760px){');
  assert.notEqual(mobileStart,-1);
  const mobileCss=css.slice(mobileStart);
  assert.match(mobileCss,/\.entry-paths\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(mobileCss,/\.entry-path\{display:grid;grid-template-columns:38px minmax\(0,1fr\);gap:4px 12px;min-width:0\}/);
  assert.match(mobileCss,/\.entry-path-copy\{grid-column:2\}/);
  assert.match(mobileCss,/\.entry-path-cta\{grid-column:2;justify-self:start;min-width:0;max-width:100%;overflow-wrap:anywhere\}/);
 });
}
test('home links to order.html and order.html links back with matching anchors',()=>{
 for(const [dir,home,order] of [['','index.html','order.html'],['en/','en/index.html','en/order.html']]){
  const h=new JSDOM(fs.readFileSync(path.join(root,home),'utf8')).window.document,o=new JSDOM(fs.readFileSync(path.join(root,order),'utf8')).window.document;
  for(const a of o.querySelectorAll('a[href^="index.html#"]'))assert.ok(h.getElementById(a.getAttribute('href').split('#')[1]),dir+order+' -> '+a.getAttribute('href'));
  for(const a of h.querySelectorAll('a[href^="order.html#"]'))assert.ok(o.getElementById(a.getAttribute('href').split('#')[1]),dir+home+' -> '+a.getAttribute('href'));
 }
});
test('optional acquisition source appears in inquiry messages only after selection in both locales',()=>{
 for(const [dir,locale] of [['','ar'],['en/','en']]){
  const {dom,w,d}=load(dir+'order.html','http://localhost/'+dir+'order.html');
  const device=d.getElementById('inqDevice');device.value='ps4';device.dispatchEvent(new w.Event('change',{bubbles:true}));
  const symptom=d.getElementById('inqSymptom');symptom.value=symptom.options[1].value;
  const form=d.getElementById('inquiryForm');
  form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  const message=d.getElementById('inqMessage').textContent;
  const sourcePrefix=locale==='en'?'I heard about you through:':'عرفتكم من:';
  assert.equal(d.getElementById('inqSource').value,'unspecified');
  assert.ok(!message.includes(sourcePrefix),locale+' placeholder source is omitted');
  const source=d.getElementById('inqSource');
  source.value=[...source.options].find(option=>option.value&&option.value!=='unspecified').value;
  source.dispatchEvent(new w.Event('change',{bubbles:true}));
  form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  assert.ok(d.getElementById('inqMessage').textContent.includes(sourcePrefix+' '+source.selectedOptions[0].textContent));
  dom.window.close();
 }
});
test('English quote count labels use singular and plural for one and multiple devices',()=>{
 const {dom,w,d}=load('en/order.html','http://localhost/en/order.html');
 const addInspectedDevice=()=>{
  d.querySelector('[data-category="playstation"]').click();
  const device=d.getElementById('device');device.value='ps4';device.dispatchEvent(new w.Event('change',{bubbles:true}));
  d.getElementById('nextService').click();d.getElementById('chooseInspection').click();
 };
 addInspectedDevice();
 assert.equal(d.getElementById('quoteDevice').textContent,'1 device in this request');
 assert.match(d.getElementById('quoteAnnouncement').textContent,/^Total for 1 device:/);
 d.getElementById('reviewAddDevice').click();addInspectedDevice();
 assert.equal(d.getElementById('quoteDevice').textContent,'2 devices in this request');
 assert.match(d.getElementById('quoteAnnouncement').textContent,/^Total for 2 devices:/);
 dom.window.close();
});
test('sitemap lists all four pages with language alternates',()=>{
 const s=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 for(const u of ['warshabeteya/</loc>','warshabeteya/en/</loc>','warshabeteya/order.html</loc>','warshabeteya/en/order.html</loc>'])assert.ok(s.includes(u),u);
});
