/* Keep secondary content discoverable from footer links and deep links. */
(() => {
  const reveal = () => {
    if (location.hash === '#rateSection') {
      document.getElementById('feedbackDetails').open = true;
      document.getElementById('rateSection').scrollIntoView();
    }
  };
  const rateLink = document.querySelector('a[href="#rateSection"]');
  if (rateLink) rateLink.addEventListener('click', () => {
    document.getElementById('feedbackDetails').open = true;
  });
  window.addEventListener('hashchange', reveal);
  reveal();
  const links = [...document.querySelectorAll('.site-header nav a')];
  if (!('IntersectionObserver' in window)) return;
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.isIntersecting ? visible.add(entry.target.id) : visible.delete(entry.target.id));
    const current = links.find(link => visible.has(link.hash.slice(1)));
    links.forEach(link => link === current ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current'));
  }, {rootMargin:'-120px 0px -30% 0px',threshold:0});
  links.forEach(link => {const target = document.getElementById(link.hash.slice(1)); if (target) observer.observe(target);});
})();
(() => {
 const header=document.querySelector('.site-header');
 const update=()=>document.documentElement.style.setProperty('--header-height',Math.ceil(header.getBoundingClientRect().height)+'px');
 update(); if('ResizeObserver' in window)new ResizeObserver(update).observe(header);else window.addEventListener('resize',update);
 document.querySelector('.skip-link').addEventListener('click',event=>{const t=document.getElementById(event.currentTarget.getAttribute('href').slice(1));if(t){if(!t.hasAttribute('tabindex'))t.setAttribute('tabindex','-1');t.focus({preventScroll:true});}});
 // Keep public language links usable without JS; carry the current section only if the other language page has it too (both pages share ids).
 document.querySelector('.language-switch').addEventListener('click',event=>{const a=event.currentTarget;const url=new URL(a.href);url.hash=location.hash&&document.getElementById(decodeURIComponent(location.hash.slice(1)))?location.hash:'';a.href=url.href;});
})();
