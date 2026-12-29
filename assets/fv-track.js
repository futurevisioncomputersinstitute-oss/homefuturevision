(function (w, d) {
  'use strict';
  if (w.__fvTrackInit) return;
  w.__fvTrackInit = true;

  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  var S_KEY = 'fv_attrib';
  var L_KEY = 'fv_attrib_last';
  var TTL_MS = 30 * 24 * 60 * 60 * 1000;

  function readStorage(store, key) {
    try {
      var raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeStorage(store, key, val) {
    try { store.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function captureAttribution() {
    var params = new URLSearchParams(w.location.search || '');
    var fresh = {};
    var hasParam = false;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      var v = params.get(k);
      if (v) { fresh[k] = v; hasParam = true; }
    }

    var now = Date.now();
    if (hasParam) {
      fresh.landing_page = w.location.pathname + w.location.search;
      fresh.referrer = d.referrer || '';
      fresh.ts = now;
      writeStorage(w.sessionStorage, S_KEY, fresh);
      writeStorage(w.localStorage, L_KEY, fresh);
      return fresh;
    }

    var sess = readStorage(w.sessionStorage, S_KEY);
    if (sess) return sess;

    var last = readStorage(w.localStorage, L_KEY);
    if (last && last.ts && (now - last.ts) < TTL_MS) {
      writeStorage(w.sessionStorage, S_KEY, last);
      return last;
    }

    var base = {
      landing_page: w.location.pathname + w.location.search,
      referrer: d.referrer || '',
      ts: now
    };
    writeStorage(w.sessionStorage, S_KEY, base);
    return base;
  }

  var attrib = captureAttribution();

  function trackEvent(name, params) {
    try {
      if (typeof w.gtag === 'function') {
        w.gtag('event', name, params || {});
      } else {
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push(['event', name, params || {}]);
      }
    } catch (e) {}
  }

  function appendAttribution(body, attribObj) {
    if (!body) return body;
    var entries = {
      utm_source: attribObj.utm_source || '',
      utm_medium: attribObj.utm_medium || '',
      utm_campaign: attribObj.utm_campaign || '',
      utm_term: attribObj.utm_term || '',
      utm_content: attribObj.utm_content || '',
      gclid: attribObj.gclid || '',
      fbclid: attribObj.fbclid || '',
      landing_page: attribObj.landing_page || '',
      referrer: attribObj.referrer || '',
      page_url: w.location.href
    };
    if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
      Object.keys(entries).forEach(function (k) {
        if (entries[k] && !body.has(k)) body.set(k, entries[k]);
      });
      return body;
    }
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      Object.keys(entries).forEach(function (k) {
        if (entries[k] && !body.has(k)) body.append(k, entries[k]);
      });
      return body;
    }
    if (typeof body === 'string' && body.indexOf('=') > -1 && body.trim().charAt(0) !== '{') {
      var p = new URLSearchParams(body);
      Object.keys(entries).forEach(function (k) {
        if (entries[k] && !p.has(k)) p.set(k, entries[k]);
      });
      return p.toString();
    }
    return body;
  }

  function extractLeadMeta(body) {
    var meta = {
      page_path: w.location.pathname,
      utm_source: attrib.utm_source || '(direct)',
      utm_medium: attrib.utm_medium || '(none)',
      utm_campaign: attrib.utm_campaign || ''
    };
    try {
      if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
        if (body.get('course')) meta.course = body.get('course');
        if (body.get('city')) meta.city = body.get('city');
      } else if (typeof body === 'string') {
        var p = new URLSearchParams(body);
        if (p.get('course')) meta.course = p.get('course');
        if (p.get('city')) meta.city = p.get('city');
      }
    } catch (e) {}
    return meta;
  }

  if (w.fetch && !w.__fvFetchTracked) {
    w.__fvFetchTracked = true;
    var origFetch = w.fetch;
    w.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url);
        if (url && url.indexOf('script.google.com/macros') > -1) {
          var latest = captureAttribution();
          if (init && init.body) {
            init.body = appendAttribution(init.body, latest);
          }
          trackEvent('generate_lead', extractLeadMeta(init && init.body));
        }
      } catch (e) {}
      return origFetch.apply(this, arguments);
    };
  }

  d.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var txt = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (href.indexOf('wa.me') > -1 || href.indexOf('whatsapp.com') > -1) {
      trackEvent('whatsapp_click', {
        link_url: href,
        link_text: txt,
        page_path: w.location.pathname,
        utm_source: attrib.utm_source || '(direct)',
        utm_campaign: attrib.utm_campaign || ''
      });
    } else if (href.indexOf('tel:') === 0) {
      trackEvent('phone_click', {
        phone_number: href.replace('tel:', ''),
        page_path: w.location.pathname,
        utm_source: attrib.utm_source || '(direct)'
      });
    } else if (href === '#enquiry' || href === '/#enquiry' || a.classList.contains('fv-enrol') || a.classList.contains('fv-mc') || a.classList.contains('fv-cenq')) {
      trackEvent('enquiry_cta_click', {
        link_text: txt,
        page_path: w.location.pathname,
        utm_source: attrib.utm_source || '(direct)'
      });
    }
  });
})(window, document);
