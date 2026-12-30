const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {JSDOM}=require('jsdom');const root=path.resolve(__dirname,'..');
const hashes=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/outer-style-hashes.json')));
test('outer stylesheets remain byte-for-byte unchanged',()=>{for(const [name,hash] of Object.entries(hashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex'),hash,name);});
function load(file,url){
 const errors=[],vc=new (require('jsdom').VirtualConsole)();vc.on('jsdomError',e=>errors.push(String(e)));
 const dom=new JSDOM(fs.readFileSync(path.join(root,file),'utf8'),{url,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window,d=w.document;w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 // Scripts run in document order, exactly as the browser's deferred scripts do.
 for(const s of d.querySelectorAll('script[src]')){const p=path.join(root,new URL(s.src).pathname);assert.ok(fs.existsSync(p),p);w.eval(fs.readFileSync(p,'utf8'));}
 return {dom,w,d,errors};
}
function target(d,sel){const u=new URL(d.querySelector(sel).href);return path.join(root,u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname);}
for(const locale of ['ar','en']){
 const dir=locale==='en'?'en/':'';
 test(locale+': home page shows the workshop, defers original photos and hands ordering to order.html',()=>{
  const {dom,d,errors}=load(dir+'index.html','http://localhost/'+dir);
  assert.equal(d.documentElement.dir,locale==='en'?'ltr':'rtl');assert.ok(d.querySelector('link[href*="fonts.googleapis.com/css2?family=Cairo"]'));
  assert.equal(d.querySelectorAll('.demo-photos img').length,8);assert.equal(d.querySelector('#photoLarge').hasAttribute('src'),false);
  let thumbnailBytes=0;
  for(const img of d.querySelectorAll('.demo-photos img')){
   assert.match(img.src,/\/demos\/thumbs\/.*\.webp$/);assert.equal(img.loading||img.getAttribute('loading'),'lazy');
   const thumbnail=path.join(root,new URL(img.src).pathname);assert.ok(fs.existsSync(thumbnail));thumbnailBytes+=fs.statSync(thumbnail).size;
   assert.ok(img.width>0&&img.height>0,'gallery thumbnails reserve their intrinsic dimensions');
   assert.equal(Number(img.closest('figure').style.flexGrow),img.width/img.height);
  }
  assert.ok(thumbnailBytes<200_000,`gallery thumbnail payload: ${thumbnailBytes} bytes`);
  d.querySelector('.photo-button').click();assert.equal(d.querySelector('#photoDialog').open,true);assert.match(d.querySelector('#photoLarge').src,/\/demos\/heatsink-before\.jpeg$/);assert.equal(d.querySelector('#downloadPhoto').href,d.querySelector('#photoLarge').src);
  // Ordering lives on its own page: no calculator on the home page.
  for(const id of ['requestForm','deviceStage','quickInquiry','mobileQuote'])assert.equal(d.getElementById(id),null,id);
  for(const sel of ['.hero-cta','.header-contact'])assert.equal(d.querySelector(sel).getAttribute('href'),'order.html');
  assert.ok(fs.existsSync(target(d,'.hero-cta')));assert.ok(fs.existsSync(target(d,'.language-switch')));
  assert.match(d.querySelector('.demo-action').getAttribute('href'),/^order\.html\?ask=.+#quickInquiry$/);
  // Every in-page anchor on this page exists.
  for(const a of d.querySelectorAll('a[href^="#"]'))if(a.getAttribute('href').length>1)assert.ok(d.getElementById(a.getAttribute('href').slice(1)),a.getAttribute('href'));
  assert.deepEqual(errors,[]);dom.window.close();
 });
 test(locale+': order page runs the whole flow, prefills from the gallery link and has no gallery',()=>{
  const {dom,w,d,errors}=load(dir+'order.html','http://localhost/'+dir+'order.html?ask='+encodeURIComponent('Similar work: Fan')+'#quickInquiry');
  assert.equal(d.documentElement.dir,locale==='en'?'ltr':'rtl');assert.equal(d.querySelectorAll('h1').length,1);
  assert.equal(d.getElementById('workGallery'),null);assert.equal(d.getElementById('photoDialog'),null);
  assert.equal(d.querySelector('#inqNotes').value,'Similar work: Fan');assert.equal(d.querySelector('#quickInquiry').open,true);
  assert.ok(fs.existsSync(target(d,'.language-switch')));assert.ok(fs.existsSync(target(d,'.wordmark')));
  assert.match(d.querySelector('[data-whatsapp]').href,/^https:\/\/wa\.me\/201277048080\?text=/);
  // The standalone inspection path must show the full charge at intake.
  d.querySelector('[data-category="playstation"]').click();
  const select=d.querySelector('#device');select.value='ps4';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  d.querySelector('#nextService').click();d.querySelector('#chooseInspection').click();
  assert.equal(d.querySelector('#checkout').hidden,false);assert.match(d.querySelector('#paymentEstimate').textContent,/150/);
  assert.equal(d.querySelector('#moddingOptIn').required,false);
  for(const a of d.querySelectorAll('a[href^="#"]'))if(a.getAttribute('href').length>1)assert.ok(d.getElementById(a.getAttribute('href').slice(1)),a.getAttribute('href'));
  assert.deepEqual(errors,[]);dom.window.close();
 });
}
test('home links to order.html and order.html links back with matching anchors',()=>{
 for(const [dir,home,order] of [['','index.html','order.html'],['en/','en/index.html','en/order.html']]){
  const h=new JSDOM(fs.readFileSync(path.join(root,home),'utf8')).window.document,o=new JSDOM(fs.readFileSync(path.join(root,order),'utf8')).window.document;
  for(const a of o.querySelectorAll('a[href^="index.html#"]'))assert.ok(h.getElementById(a.getAttribute('href').split('#')[1]),dir+order+' -> '+a.getAttribute('href'));
  for(const a of h.querySelectorAll('a[href^="order.html#"]'))assert.ok(o.getElementById(a.getAttribute('href').split('#')[1]),dir+home+' -> '+a.getAttribute('href'));
 }
});
test('sitemap lists all four pages with language alternates',()=>{
 const s=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 for(const u of ['warshabeteya/</loc>','warshabeteya/en/</loc>','warshabeteya/order.html</loc>','warshabeteya/en/order.html</loc>'])assert.ok(s.includes(u),u);
});
