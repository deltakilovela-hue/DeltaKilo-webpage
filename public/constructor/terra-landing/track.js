/* Terra Golf Living · origen del lead y etiquetas de medición */
(function () {
  var C = window.TERRA_CONFIG || {};
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'gbraid', 'wbraid'];

  function store() { try { return window.localStorage; } catch (e) { return null; } }

  /* Guarda el origen: primer toque (no se sobrescribe) y último toque (se actualiza si llega con parámetros). */
  function captureAttribution() {
    var q = new URLSearchParams(location.search), found = {}, any = false;
    KEYS.forEach(function (k) { var v = q.get(k); if (v) { found[k] = v.slice(0, 200); any = true; } });
    var s = store(); if (!s) return;
    var now = new Date().toISOString();
    if (any) {
      found.landing_url = location.href.split('#')[0].slice(0, 500);
      found.ts = now;
      if (!s.getItem('terra_first')) s.setItem('terra_first', JSON.stringify(found));
      s.setItem('terra_last', JSON.stringify(found));
      if (found.fbclid) { // cookie _fbc para la API de conversiones
        var fbc = 'fb.1.' + Date.now() + '.' + found.fbclid;
        document.cookie = '_fbc=' + fbc + ';path=/;max-age=7776000;SameSite=Lax';
      }
    }
    if (!s.getItem('terra_ref') && document.referrer && document.referrer.indexOf(location.host) < 0) {
      s.setItem('terra_ref', document.referrer.slice(0, 500));
    }
  }

  function read(k) { var s = store(); try { return s ? JSON.parse(s.getItem(k) || 'null') : null; } catch (e) { return null; } }
  function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }

  /* Clasifica la fuente con las mismas etiquetas del CRM (fuente-*). */
  function sourceTag(a) {
    a = a || {};
    var src = (a.utm_source || '').toLowerCase(), med = (a.utm_medium || '').toLowerCase();
    if (a.fbclid || /facebook|instagram|meta|^fb$|^ig$/.test(src)) return /cpc|paid|ads|pauta/.test(med) || a.fbclid ? 'fuente-meta-ads' : 'fuente-organico-redes';
    if (a.gclid || a.gbraid || a.wbraid || (src === 'google' && /cpc|paid|ads/.test(med))) return 'fuente-google-ads';
    if (/gmb|maps|business/.test(src) || /gmb|maps/.test(med)) return 'fuente-google-maps';
    if (/referido|referral/.test(src + med)) return 'fuente-referido';
    return 'fuente-sitio-web';
  }

  window.TerraTrack = {
    attribution: function () {
      var last = read('terra_last') || {}, first = read('terra_first') || {};
      return {
        utm_source: last.utm_source || '', utm_medium: last.utm_medium || '', utm_campaign: last.utm_campaign || '',
        utm_content: last.utm_content || '', utm_term: last.utm_term || '',
        fbclid: last.fbclid || '', gclid: last.gclid || last.gbraid || last.wbraid || '',
        first_utm_source: first.utm_source || '', first_utm_campaign: first.utm_campaign || '',
        first_landing_url: first.landing_url || '',
        referrer: (store() && store().getItem('terra_ref')) || '',
        fbp: cookie('_fbp'), fbc: cookie('_fbc'),
        fuente: sourceTag(last.utm_source || last.fbclid || last.gclid ? last : first)
      };
    },
    event: function (name, params, eventId) {
      params = params || {};
      if (window.fbq) {
        var std = { Lead: 1, Contact: 1, ViewContent: 1, Schedule: 1 };
        window.fbq(std[name] ? 'track' : 'trackCustom', name, params, eventId ? { eventID: eventId } : undefined);
      }
      if (window.gtag) {
        var map = { Lead: 'generate_lead', Contact: 'contact', ViewContent: 'view_item' };
        window.gtag('event', map[name] || name, params);
        if (name === 'Lead' && C.GOOGLE_ADS_ID && C.GOOGLE_ADS_LEAD_LABEL) {
          window.gtag('event', 'conversion', { send_to: C.GOOGLE_ADS_ID + '/' + C.GOOGLE_ADS_LEAD_LABEL, transaction_id: eventId || '' });
        }
      }
    }
  };

  /* Carga Meta Pixel y Google tag solo si hay IDs configurados. */
  function loadTags() {
    if (C.META_PIXEL_ID) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', C.META_PIXEL_ID);
      window.fbq('track', 'PageView');
    }
    var gId = C.GA4_ID || C.GOOGLE_ADS_ID;
    if (gId) {
      var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + gId;
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      if (C.GA4_ID) window.gtag('config', C.GA4_ID);
      if (C.GOOGLE_ADS_ID) window.gtag('config', C.GOOGLE_ADS_ID);
    }
  }

  captureAttribution();
  loadTags();
})();
