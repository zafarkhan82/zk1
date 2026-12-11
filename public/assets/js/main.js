/* Eigentum ohne Bank – Cookie-Einwilligung, Statistik, kleine UI-Helfer.
   Statistik-Ereignisse werden NUR mit Einwilligung (Cookie eob_consent=stats) gesendet. */
(function () {
  'use strict';

  var CONSENT = 'eob_consent';
  var DAYS = 180;

  function getCookie(name) {
    var m = document.cookie.match('(?:^|; )' + name + '=([^;]*)');
    return m ? decodeURIComponent(m[1]) : null;
  }
  function setCookie(name, value, days) {
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = name + '=' + encodeURIComponent(value) + '; Max-Age=' + (days * 86400) + '; Path=/; SameSite=Lax' + secure;
  }
  function deleteCookie(name) {
    document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax';
  }
  function hasStats() { return getCookie(CONSENT) === 'stats'; }

  // ---- Statistik --------------------------------------------------------------
  function send(type, label) {
    if (!hasStats()) return;
    var q = new URLSearchParams(location.search);
    var data = JSON.stringify({
      type: type,
      path: location.pathname,
      ref: type === 'pageview' ? document.referrer : '',
      utm_source: q.get('utm_source') || '',
      utm_medium: q.get('utm_medium') || '',
      utm_campaign: q.get('utm_campaign') || '',
      label: label || ''
    });
    var blob = new Blob([data], { type: 'application/json' });
    if (!(navigator.sendBeacon && navigator.sendBeacon('/track.php', blob))) {
      fetch('/track.php', { method: 'POST', body: data, headers: { 'Content-Type': 'application/json' }, keepalive: true, credentials: 'same-origin' });
    }
  }

  // ---- Banner -----------------------------------------------------------------
  var banner = document.getElementById('consent');
  function showBanner() { if (banner) banner.hidden = false; }
  function hideBanner() { if (banner) banner.hidden = true; }

  function decide(value) {
    var before = hasStats();
    setCookie(CONSENT, value, DAYS);
    hideBanner();
    if (value === 'stats' && !before) send('pageview');
    if (value !== 'stats') { deleteCookie('eob_vid'); fetch('/track.php', { method: 'POST', body: '{}', credentials: 'same-origin', keepalive: true }); }
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('.js-consent');
    if (el) { decide(el.getAttribute('data-value')); return; }
    if (ev.target.closest('.js-consent-open')) { showBanner(); return; }

    var t = ev.target.closest('[data-track]');
    if (t) send(t.getAttribute('data-track'), t.getAttribute('data-label') || '');

    // "Bewertung anfragen" -> Anliegen im Formular vorauswählen
    var a = ev.target.closest('.js-anliegen');
    if (a) {
      var sel = document.getElementById('k-anliegen');
      if (sel) { sel.value = a.getAttribute('data-anliegen'); }
    }
  });

  if (!getCookie(CONSENT)) showBanner();
  else send('pageview');

  // Anliegen aus URL (?anliegen=bewertung) übernehmen
  var pre = new URLSearchParams(location.search).get('anliegen');
  var sel = document.getElementById('k-anliegen');
  if (pre && sel && sel.querySelector('option[value="' + pre.replace(/[^a-z]/g, '') + '"]')) sel.value = pre;
})();
