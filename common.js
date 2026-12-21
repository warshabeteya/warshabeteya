/* Shared by every page: analytics, WhatsApp/Facebook links and click tracking.
   Loaded after data.js, site-config.js and quote.js. Exposes window.WarshaSite. */
(function() {
  'use strict';
  const D = window.WarshaData, Q = window.WarshaQuote, config = window.WarshaConfig || {};
  function track(name,params = {}) {
    if (typeof window.gtag === 'function') window.gtag('event',name,params);
  }
  function initAnalytics() {
    if (!config.analyticsEnabled) return;
    // Keep local previews out of the live property's reports.
    if (!/^https?:$/.test(location.protocol) || ['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function() { window.dataLayer.push(arguments); };
    window.gtag('js',new Date());
    window.gtag('config',D.CONFIG.analyticsId, {allow_google_signals:false,allow_ad_personalization_signals:false});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(D.CONFIG.analyticsId);
    document.head.appendChild(script);
  }

  function wa(text = '') { return 'https://wa.me/' + D.CONFIG.whatsapp + (text ? '?text=' + encodeURIComponent(Q.displayText(text)) : ''); }
  window.WarshaSite = {track,wa};
  document.querySelectorAll('[data-whatsapp]').forEach(link => { link.href = wa('مرحبًا، عندي استفسار عن صيانة أجهزتي.'); link.addEventListener('click',() => track('whatsapp_enquiry')); });
  document.querySelectorAll('[data-facebook]').forEach(link => link.href = D.CONFIG.facebook);
  // Links that navigate away: gtag sends events with sendBeacon, so a click event is safe to record here.
  document.querySelectorAll('[data-track]').forEach(node => node.addEventListener('click',() => track(node.dataset.track)));
  initAnalytics();
})();
