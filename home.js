/* Home page only: share-link button and the private WhatsApp rating. */
(function() {
  'use strict';
  const D = window.WarshaData, Q = window.WarshaQuote, {track,wa} = window.WarshaSite;
  // Old links such as index.html#requestForm now live on the order page.
  if (['#requestForm','#deviceStage','#stepService','#stepInfo','#quickInquiry'].includes(location.hash)) { location.replace('order.html' + location.search + location.hash); return; }
  const $ = id => document.getElementById(id);
  const show = (id,on) => $(id).classList.toggle('hidden',!on);
  const element = (tag,text,className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = Q.bidiText(text);
    if (className) node.className = className;
    return node;
  };
  $('copySiteLink').addEventListener('click',async () => {
    try { await navigator.clipboard.writeText(D.CONFIG.siteUrl); $('siteCopyStatus').textContent = 'تم نسخ رابط الموقع. تقدر تبعته لأي حد.'; }
    catch (_) { show('siteLinkFallback',true); $('siteCopyStatus').textContent = 'اضغط مطوّلًا على الرابط لنسخه، أو انسخه من شريط العنوان.'; }
  });
  // Accessible RTL radio group: roving tab stop, arrows, Home and End.
  const stars = [...document.querySelectorAll('#starRating .star')];
  let rating = 0;
  function invalidateRating() { const link = $('ratingFallback'); if (link) { link.hidden = true; link.removeAttribute('href'); } }
  $('rateComment').addEventListener('input',invalidateRating);
  function chooseRating(value, focus = false) {
    invalidateRating();
    rating = value;
    stars.forEach((button,index) => {
      button.setAttribute('aria-checked',String(index + 1 === rating));
      button.tabIndex = index + 1 === (rating || 1) ? 0 : -1;
      button.classList.toggle('filled',index < rating);
    });
    $('rateSelectedLabel').textContent = ['اختر تقييمك','ضعيف','مقبول','جيد','جيد جدًا','ممتاز'][rating];
    show('rateError',false); if (focus) stars[rating - 1].focus();
  }
  stars.forEach((button,index) => {
    button.addEventListener('click',() => chooseRating(index + 1));
    button.addEventListener('keydown',event => {
      let next;
      if (event.key === (document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight') || event.key === 'ArrowDown') next = (index + 1) % 5;
      if (event.key === (document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft') || event.key === 'ArrowUp') next = (index + 4) % 5;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = 4;
      if (next !== undefined) { event.preventDefault(); chooseRating(next + 1,true); }
    });
  });
  $('rateSendButton').addEventListener('click',() => {
    if (!rating) { show('rateError',true); stars[0].focus(); return; }
    const message = ['تقييم خدمة - ' + D.CONFIG.name,'التقييم: ' + rating + ' من 5',$('rateComment').value.trim()].filter(Boolean).join('\n');
    window.open(wa(message),'_blank','noopener,noreferrer');
    let fallback = $('ratingFallback');
    if (!fallback) { fallback = element('a','فتح رسالة التقييم على واتساب','rating-fallback'); fallback.id = 'ratingFallback'; fallback.target = '_blank'; fallback.rel = 'noopener noreferrer'; $('rateSendButton').after(fallback); }
    fallback.href = wa(message); fallback.hidden = false; track('rating_handoff');
  });
  chooseRating(0);
})();
