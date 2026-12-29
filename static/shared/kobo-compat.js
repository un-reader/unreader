/*
 * Early, ES5-only Kobo browser detection.
 * Keep this file independent from common.js: legacy Kobo WebKit cannot parse
 * several modern syntax forms used by the main application bundle.
 */
(function () {
  var memoryStorage = {};
  var userAgent = (window.navigator && window.navigator.userAgent) || '';
  var firmwareMatch = userAgent.match(/\(Kobo Touch (\d+)\/([\d.]+)\)/i);
  var isKobo = /Kobo Touch|Kobo eReader|KoboBrowser/i.test(userAgent);
  var isChromiumKobo = isKobo && /Chrome\//i.test(userAgent);

  var root = document.documentElement;
  var consentKey = 'unreader-kobo-diagnostics-consent';
  var diagnosticQueue = [];
  var diagnosticTimer = null;
  var diagnosticCount = 0;
  function getConsent() {
    var stored = null;
    if (memoryStorage[consentKey] === 'yes' || memoryStorage[consentKey] === 'no') return memoryStorage[consentKey];
    try { stored = window.localStorage.getItem(consentKey); } catch (ignoreStorage) {}
    if (stored === 'yes' || stored === 'no') return stored;
    var cookies = String(document.cookie || '').split(';');
    for (var i = 0; i < cookies.length; i++) {
      var pair = cookies[i].replace(/^\s+/, '').split('=');
      if (pair[0] === consentKey) {
        try { stored = decodeURIComponent(pair.slice(1).join('=')); } catch (ignoreDecode) { stored = pair.slice(1).join('='); }
        if (stored === 'yes' || stored === 'no') return stored;
      }
    }
    return '';
  }
  function setConsent(value) {
    value = value === 'yes' ? 'yes' : 'no';
    memoryStorage[consentKey] = value;
    try { window.localStorage.setItem(consentKey, value); } catch (ignoreStorage) {}
    try {
      document.cookie = consentKey + '=' + encodeURIComponent(value) + '; path=/; max-age=31536000; SameSite=Lax' +
        (window.location.protocol === 'https:' ? '; Secure' : '');
    } catch (ignoreCookie) {}
    if (value !== 'yes') diagnosticQueue = [];
  }
  function cleanDiagnosticMessage(value) {
    return String(value || '')
      .replace(/https?:\/\/[^\s)'\"]+/gi, '[url]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
      .replace(/\bBearer\s+[^\s]+/gi, 'Bearer [redacted]')
      .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[redacted]')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .slice(0, 180);
  }
  function diagnosticPagePath() {
    var path = String(window.location.pathname || '/').replace(/%20/gi, '-');
    return /^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)?\.(?:html?|htm)$/i.test(path) ? path.slice(0, 100) : '/app';
  }
  function appProbeCacheKey(path) {
    var safe = String(path || '/app').replace(/[^a-z0-9_-]/gi, '-').toLowerCase();
    return 'unreader-kobo-app-probe-' + safe.slice(0, 80);
  }
  function probeCurrentApp(force) {
    var pagePath = diagnosticPagePath();
    var cacheKey = appProbeCacheKey(pagePath);
    var lastRun = 0;
    if (!isKobo || getConsent() !== 'yes') return false;
    if (!force) {
      try { lastRun = parseInt(window.localStorage.getItem(cacheKey), 10) || 0; } catch (ignoreStorage) {}
      if (!lastRun) {
        var cookieParts = String(document.cookie || '').split(';');
        for (var c = 0; c < cookieParts.length; c++) {
          var cookiePair = cookieParts[c].replace(/^\s+/, '').split('=');
          if (cookiePair[0] === cacheKey) { lastRun = parseInt(cookiePair.slice(1).join('='), 10) || 0; break; }
        }
      }
      if (lastRun && Date.now() - lastRun < 30 * 24 * 60 * 60 * 1000) return false;
    }
    var body = document.body || {};
    var rootElement = document.documentElement || {};
    var capabilities = {
      localStorage: (function () {
        try {
          var key = cacheKey + '-test';
          window.localStorage.setItem(key, '1');
          var okay = window.localStorage.getItem(key) === '1';
          window.localStorage.removeItem(key);
          return okay;
        } catch (ignore) { return false; }
      }()),
      // Old WebKit may expose browser constructors as objects rather than functions.
      XMLHttpRequest: !!window.XMLHttpRequest,
      Promise: typeof window.Promise === 'function',
      fetch: typeof window.fetch === 'function',
      Intl: typeof window.Intl === 'object',
      JSON: typeof window.JSON === 'object',
      'Object.assign': !!(window.Object && typeof window.Object.assign === 'function'),
      syntaxLet: false,
      syntaxConst: false,
      syntaxArrow: false,
      syntaxTemplate: false,
      syntaxClass: false,
      syntaxOptionalChaining: false,
      syntaxNullishCoalescing: false,
      syntaxAsyncAwait: false,
      moduleScripts: 'noModule' in document.createElement('script'),
      browserBranch: firmwareMajor === 4 ? 'legacy' : (firmwareMajor === 5 ? '5.x unverified' : (firmwareMajor >= 6 ? '6.x+ unverified' : 'unknown treated as legacy')),
      'CSS.supports': !!(window.CSS && typeof window.CSS.supports === 'function'),
      cssFlex: false,
      cssGrid: false,
      cssVariables: false,
      cssFlexGap: false,
      cssSticky: false,
      cssFixed: false,
      classList: !!rootElement.classList,
      closest: !!(window.Element && window.Element.prototype && window.Element.prototype.closest),
      dataset: !!rootElement.dataset,
      elementRemove: !!(window.Element && window.Element.prototype && window.Element.prototype.remove),
      elementMatches: !!(window.Element && window.Element.prototype && (window.Element.prototype.matches || window.Element.prototype.webkitMatchesSelector)),
      addEventListener: typeof document.addEventListener === 'function',
      arrayForEach: !!(window.Array && window.Array.prototype && window.Array.prototype.forEach),
      functionBind: !!(window.Function && window.Function.prototype && window.Function.prototype.bind),
      objectKeys: !!(window.Object && typeof window.Object.keys === 'function'),
      intlDateStyle: false,
      boundingClientRect: !!(rootElement && rootElement.getBoundingClientRect),
      touchEvents: 'ontouchstart' in window,
      pointerEvents: !!window.PointerEvent,
      WebSocket: !!window.WebSocket,
      canvas2d: false,
      webp: 'not checked in this quick app probe',
      requestAnimationFrame: typeof window.requestAnimationFrame === 'function',
      pageHasHorizontalOverflow: Number(rootElement.scrollWidth || 0) > Number(rootElement.clientWidth || window.innerWidth || 0)
    };
    var viewport = {
      innerWidth: Number(window.innerWidth) || 0,
      innerHeight: Number(window.innerHeight) || 0,
      clientWidth: Number(rootElement.clientWidth) || 0,
      clientHeight: Number(rootElement.clientHeight) || 0,
      screenWidth: Number(window.screen && window.screen.width) || 0,
      screenHeight: Number(window.screen && window.screen.height) || 0,
      devicePixelRatio: Number(window.devicePixelRatio) || 0,
      rootScrollWidth: Number(rootElement.scrollWidth) || 0,
      bodyScrollWidth: Number(body.scrollWidth) || 0,
      bodyScrollHeight: Number(body.scrollHeight) || 0
    };
    var style = document.createElement('div').style;
    try {
      style.display = 'flex'; capabilities.cssFlex = style.display === 'flex';
      style.display = 'grid'; capabilities.cssGrid = style.display === 'grid';
      style.setProperty('--kobo-check', '1'); capabilities.cssVariables = style.getPropertyValue('--kobo-check') === '1';
      style.cssText = 'display:flex;gap:7px;'; capabilities.cssFlexGap = style.gap === '7px';
      style.position = 'sticky'; capabilities.cssSticky = style.position === 'sticky';
      style.position = 'fixed'; capabilities.cssFixed = style.position === 'fixed';
    } catch (ignoreCss) {}
    try { capabilities.canvas2d = !!document.createElement('canvas').getContext('2d'); } catch (ignoreCanvas) {}
    try {
      if (window.Intl && window.Intl.DateTimeFormat) {
        new window.Intl.DateTimeFormat('en', { dateStyle: 'short' });
        capabilities.intlDateStyle = true;
      }
    } catch (ignoreIntl) {}
    var syntaxChecks = [
      ['syntaxLet', 'let koboProbe = 1;'], ['syntaxConst', 'const koboProbe = 1;'],
      ['syntaxArrow', 'var koboProbe = () => 1;'], ['syntaxTemplate', 'var koboProbe = `x`;'],
      ['syntaxClass', 'class KoboProbe {}'], ['syntaxOptionalChaining', 'var koboProbe = ({}).x?.y;'],
      ['syntaxNullishCoalescing', 'var koboProbe = null ?? 1;'], ['syntaxAsyncAwait', 'async function koboProbe(){ await 1; }']
    ];
    for (var s = 0; s < syntaxChecks.length; s++) {
      try { new Function(syntaxChecks[s][1]); capabilities[syntaxChecks[s][0]] = 'supported'; }
      catch (syntaxError) {
        var syntaxMessage = String(syntaxError && syntaxError.message || syntaxError || '');
        capabilities[syntaxChecks[s][0]] = /unsafe-eval|content security policy|evalerror/i.test(syntaxMessage) ? 'blocked by policy' : 'unsupported';
      }
    }
    var xhr;
    try {
      xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/diagnostics/kobo', true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        if (xhr.status >= 200 && xhr.status < 300) {
          try { window.localStorage.setItem(cacheKey, String(Date.now())); } catch (ignoreStorage) {}
          try { document.cookie = cacheKey + '=' + Date.now() + '; path=/; max-age=2592000; SameSite=Lax' + (window.location.protocol === 'https:' ? '; Secure' : ''); } catch (ignoreCookie) {}
        } else reportDiagnostic('warning', 'app_probe_upload_failed', 'The current app compatibility report could not be saved.');
      };
      xhr.onerror = function () { reportDiagnostic('warning', 'app_probe_network_error', 'The current app compatibility report could not reach the server.'); };
      xhr.send(JSON.stringify({ version: 1, pagePath: pagePath, viewport: viewport, capabilities: capabilities }));
      return true;
    } catch (error) {
      reportDiagnostic('warning', 'app_probe_start_failed', 'The current app compatibility probe could not start.');
      return false;
    }
  }
  function flushDiagnostics() {
    diagnosticTimer = null;
    if (!isKobo || getConsent() !== 'yes' || !diagnosticQueue.length || diagnosticCount >= 10) {
      diagnosticQueue = [];
      return;
    }
    var batch = diagnosticQueue.splice(0, 10 - diagnosticCount);
    var xhr;
    try {
      xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/diagnostics/kobo/events', true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.send(JSON.stringify({ version: 1, events: batch }));
      diagnosticCount += batch.length;
    } catch (ignoreSend) {
      diagnosticQueue = [];
    }
  }
  function reportDiagnostic(level, code, message, line, column) {
    if (!isKobo || getConsent() !== 'yes' || diagnosticCount + diagnosticQueue.length >= 10) return;
    diagnosticQueue.push({
      level: level === 'warning' ? 'warning' : 'error',
      code: String(code || 'runtime_error').toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 48),
      message: cleanDiagnosticMessage(message),
      pagePath: diagnosticPagePath(),
      line: Number(line) || 0,
      column: Number(column) || 0
    });
    if (!diagnosticTimer) diagnosticTimer = window.setTimeout(flushDiagnostics, 1800);
  }
  var kobo = {
    isKobo: isKobo,
    isLegacy: false,
    firmware: firmwareMatch ? firmwareMatch[2] : '',
    model: firmwareMatch ? firmwareMatch[1] : '',
    safe: function (callback, fallback) {
      try {
        return callback();
      } catch (error) {
        reportDiagnostic('warning', 'guarded_call_failed', error && error.message ? error.message : 'An optional operation failed.');
        if (window.console && typeof window.console.warn === 'function') {
          window.console.warn('Kobo compatibility fallback used:', error);
        }
        return fallback;
      }
    },
    get: function (key, fallback) {
      if (Object.prototype.hasOwnProperty.call(memoryStorage, key)) return memoryStorage[key];
      try {
        var value = window.localStorage.getItem(key);
        return value === null || value === undefined ? fallback : value;
      } catch (error) {
        reportDiagnostic('warning', 'localstorage_fallback', 'Persistent browser storage was unavailable.');
        return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : fallback;
      }
    },
    set: function (key, value) {
      value = String(value);
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch (error) {
        reportDiagnostic('warning', 'localstorage_fallback', 'Persistent browser storage was unavailable.');
        memoryStorage[key] = value;
        return false;
      }
    },
    remove: function (key) {
      delete memoryStorage[key];
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
        reportDiagnostic('warning', 'localstorage_fallback', 'Persistent browser storage was unavailable.');
        return;
      }
    },
    request: function (options, callback) {
      var xhr;
      var completed = false;
      callback = typeof callback === 'function' ? callback : function () {};
      function finish(error, result) {
        if (completed) return;
        completed = true;
        callback(error, result);
      }
      try {
        xhr = new XMLHttpRequest();
        xhr.open(options.method || 'GET', options.url, true);
        if (options.timeout) xhr.timeout = options.timeout;
        if (options.headers) {
          for (var header in options.headers) {
            if (Object.prototype.hasOwnProperty.call(options.headers, header)) {
              xhr.setRequestHeader(header, options.headers[header]);
            }
          }
        }
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          if (xhr.status === 0) return finish(new Error('Network request failed'));
          finish(null, {
            status: xhr.status,
            ok: xhr.status >= 200 && xhr.status < 300,
            text: xhr.responseText,
            json: function () {
              try { return JSON.parse(xhr.responseText); } catch (error) { return null; }
            }
          });
        };
        xhr.onerror = function () { reportDiagnostic('warning', 'xhr_network_error', 'XMLHttpRequest reported a network error.'); finish(new Error('Network request failed')); };
        xhr.ontimeout = function () { reportDiagnostic('warning', 'xhr_timeout', 'XMLHttpRequest timed out.'); finish(new Error('Network request timed out')); };
        xhr.onabort = function () { reportDiagnostic('warning', 'xhr_aborted', 'XMLHttpRequest was aborted.'); finish(new Error('Network request was aborted')); };
        xhr.send(options.body === undefined ? null : options.body);
        return xhr;
      } catch (error) {
        reportDiagnostic('warning', 'xhr_request_start_failed', error && error.message ? error.message : 'XMLHttpRequest could not start.');
        finish(error);
        return null;
      }
    },
    hasClass: function (element, name) {
      return !!element && (' ' + (element.className || '') + ' ').indexOf(' ' + name + ' ') !== -1;
    },
    addClass: function (element, name) {
      if (element && !kobo.hasClass(element, name)) element.className = (element.className ? element.className + ' ' : '') + name;
    },
    removeClass: function (element, name) {
      if (element) element.className = (' ' + (element.className || '') + ' ').replace(' ' + name + ' ', ' ').replace(/^\s+|\s+$/g, '');
    },
    toggleClass: function (element, name, force) {
      var enabled = force === undefined ? !kobo.hasClass(element, name) : !!force;
      if (enabled) kobo.addClass(element, name); else kobo.removeClass(element, name);
      return enabled;
    },
    removeNode: function (element) {
      if (element && element.parentNode) element.parentNode.removeChild(element);
    },
    closest: function (element, selector) {
      while (element && element.nodeType === 1) {
        if (element.matches ? element.matches(selector) :
          (element.webkitMatchesSelector && element.webkitMatchesSelector(selector))) return element;
        element = element.parentNode;
      }
      return null;
    },
    reportWarning: function (code, message) {
      reportDiagnostic('warning', code, message);
    },
    connectSocket: function (url) {
      try {
        if (!window.WebSocket) {
          reportDiagnostic('warning', 'websocket_unavailable', 'WebSocket is not available in this browser.');
          return null;
        }
        return new window.WebSocket(url);
      } catch (error) {
        reportDiagnostic('warning', 'websocket_start_failed', error && error.message ? error.message : 'WebSocket could not start.');
        return null;
      }
    }
  };
  kobo.probeCurrentApp = probeCurrentApp;
  window.KoboCompat = kobo;

  /* XMLHttpRequest-backed fetch for older engines that have Promises but no fetch. */
  if (!window.fetch && window.Promise) {
    window.fetch = function (url, options) {
      options = options || {};
      return new window.Promise(function (resolve, reject) {
        kobo.request({
          method: options.method || 'GET',
          url: url,
          headers: options.headers || {},
          body: options.body,
          timeout: options.timeout
        }, function (error, result) {
          if (error) return reject(error);
          resolve({
            status: result.status,
            ok: result.ok,
            text: function () { return window.Promise.resolve(result.text); },
            json: function () {
              try { return window.Promise.resolve(JSON.parse(result.text)); }
              catch (parseError) { return window.Promise.reject(parseError); }
            }
          });
        });
      });
    };
  }

  if (!isKobo) return;

  var rootClass = root.className || '';
  if ((' ' + rootClass + ' ').indexOf(' kobo-device ') === -1) {
    root.className = (rootClass ? rootClass + ' ' : '') + 'kobo-device';
  }

  var firmwareMajor = firmwareMatch ? parseInt(firmwareMatch[2].split('.')[0], 10) : 0;
  var isLegacy = !isChromiumKobo && (!firmwareMajor || firmwareMajor < 6);
  kobo.isLegacy = isLegacy;
  var deviceClass = isLegacy ? 'kobo-legacy' : 'kobo-modern';
  if ((' ' + root.className + ' ').indexOf(' ' + deviceClass + ' ') === -1) {
    root.className += ' ' + deviceClass;
  }
  if (firmwareMatch) root.setAttribute('data-kobo-model', firmwareMatch[1]);
  if (firmwareMatch) root.setAttribute('data-kobo-firmware', firmwareMatch[2]);

  function updateTelemetrySetting(button) {
    var enabled = getConsent() === 'yes';
    button.textContent = enabled ? 'DISABLE KOBO DIAGNOSTICS' : 'ENABLE KOBO DIAGNOSTICS';
    button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    var detail = button.parentNode.querySelector('.kobo-diagnostics-setting-status');
    if (detail) detail.textContent = enabled
      ? 'Anonymous app checks plus compatibility errors and warnings are enabled. Each app is checked at most once every 30 days.'
      : 'Anonymous compatibility logging is off.';
  }

  function initKoboTools() {
    if (window.addEventListener) {
      window.addEventListener('error', function (event) {
        if (!event) return;
        var message = event.message || '';
        var sourceName = String(event.filename || '').replace(/[?#].*$/, '').replace(/^.*\//, '').slice(0, 64);
        if (sourceName) message += ' [source: ' + sourceName + ']';
        var code = /syntax|parse|unexpected token/i.test(message) ? 'script_syntax_error' : 'uncaught_error';
        reportDiagnostic('error', code, message || 'A script or resource failed.', event.lineno, event.colno);
      }, true);
      try {
        window.addEventListener('unhandledrejection', function (event) {
          var reason = event && event.reason;
          var kind = reason && reason.name ? reason.name : typeof reason;
          reportDiagnostic('error', 'unhandled_rejection', 'Unhandled promise rejection (' + kind + ').');
        });
      } catch (ignorePromiseEvent) {}
    }

    function onReady() {
      var settings = document.getElementById('settings-view');
      if (settings && !document.getElementById('kobo-diagnostics-setting')) {
        var group = document.createElement('div');
        group.className = 'setting-group';
        var title = document.createElement('div');
        title.className = 'setting-title';
        title.textContent = 'Kobo diagnostics';
        var item = document.createElement('div');
        item.className = 'setting-item';
        var copy = document.createElement('div');
        var detail = document.createElement('div');
        detail.className = 'setting-desc kobo-diagnostics-setting-status';
        copy.appendChild(detail);
        var toggle = document.createElement('a');
        toggle.id = 'kobo-diagnostics-setting';
        toggle.className = 'retro-btn';
        toggle.style.display = 'inline-block';
        toggle.style.textDecoration = 'none';
        toggle.href = '#kobo-diagnostics';
        toggle.onclick = function (event) {
          event = event || window.event;
          if (event && event.preventDefault) event.preventDefault();
          if (event) event.returnValue = false;
          setConsent(getConsent() === 'yes' ? 'no' : 'yes');
          updateTelemetrySetting(toggle);
          if (getConsent() === 'yes') probeCurrentApp(true);
          var prompt = document.getElementById('kobo-diagnostics-consent');
          if (prompt && getConsent()) prompt.parentNode.removeChild(prompt);
          return false;
        };
        item.appendChild(copy);
        item.appendChild(toggle);
        group.appendChild(title);
        group.appendChild(item);
        var close = settings.querySelector('.modal-btn');
        if (close) settings.insertBefore(group, close); else settings.appendChild(group);
        updateTelemetrySetting(toggle);
      }

      var trigger = document.getElementById('settings-trigger');
      if (settings && trigger && trigger.addEventListener) {
        trigger.addEventListener('click', function () { settings.style.display = 'block'; });
      }

      if (getConsent()) { probeCurrentApp(false); return; }
      var popup = document.createElement('section');
      popup.id = 'kobo-diagnostics-consent';
      popup.setAttribute('role', 'dialog');
      popup.setAttribute('aria-labelledby', 'kobo-diagnostics-title');
      popup.style.cssText = 'position:absolute;position:fixed;top:8px;left:8px;right:8px;z-index:2147483000;max-width:680px;margin:0 auto;padding:14px;border:3px solid #000;background:#fff;color:#000;box-shadow:4px 4px 0 #777;font:16px Arial,Verdana,sans-serif;';
      var heading = document.createElement('h2');
      heading.id = 'kobo-diagnostics-title';
      heading.textContent = 'Kobo user detected!';
      heading.style.cssText = 'margin:0 0 8px;font-size:20px;';
      var explanation = document.createElement('p');
      explanation.textContent = 'Kobos are mostly undocumented, so you can help us improve compatibility by sending anonymous diagnostics to the developers. If you agree, each Un-Reader app you open runs a small browser and layout check, at most once per app every 30 days. We also send compatibility warnings and sanitized runtime error details. Reports may include your browser user-agent, firmware/model if present, screen sizes, app page, and which tested features work. Your Un-Reader account, messages, and IP address are not included in saved reports. You can disable this at any time in Dashboard > Settings > Kobo diagnostics or in the Kobo Browser Check page, or decline entirely. It is up to you.';
      explanation.style.cssText = 'margin:0 0 10px;line-height:1.4;';
      var actions = document.createElement('div');
      actions.style.cssText = 'display:block;';
      var agree = document.createElement('a');
      agree.href = '#agree';
      agree.textContent = 'AGREE';
      var decline = document.createElement('a');
      decline.href = '#decline';
      decline.textContent = 'NO, THANKS';
      var buttons = [agree, decline];
      for (var j = 0; j < buttons.length; j++) {
        buttons[j].style.cssText = 'display:inline-block;box-sizing:border-box;min-width:48px;min-height:48px;margin:4px 6px 0 0;padding:14px;border:2px solid #000;background:#fff;color:#000;font:bold 14px Arial,Verdana,sans-serif;text-align:center;text-decoration:none;';
        actions.appendChild(buttons[j]);
      }
      agree.onclick = function (event) {
        event = event || window.event;
        if (event && event.preventDefault) event.preventDefault();
        if (event) event.returnValue = false;
        setConsent('yes'); if (popup.parentNode) popup.parentNode.removeChild(popup); probeCurrentApp(false);
        return false;
      };
      decline.onclick = function (event) {
        event = event || window.event;
        if (event && event.preventDefault) event.preventDefault();
        if (event) event.returnValue = false;
        setConsent('no'); if (popup.parentNode) popup.parentNode.removeChild(popup);
        return false;
      };
      popup.appendChild(heading);
      popup.appendChild(explanation);
      popup.appendChild(actions);
      document.body.insertBefore(popup, document.body.firstChild);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
    else onReady();
  }
  initKoboTools();

  if (!isLegacy) return;

  var fallback = document.createElement('style');
  fallback.type = 'text/css';
  fallback.appendChild(document.createTextNode(
    'html.kobo-legacy,html.kobo-legacy body{' +
      'height:auto!important;min-height:100%!important;width:100%!important;' +
      'overflow:auto!important;display:block!important;background:#fff!important;' +
      'color:#000!important;}' +
    'html.kobo-legacy body{' +
      'margin:0!important;padding:0!important;}' +
    'html.kobo-legacy .window{' +
      'display:block!important;position:relative!important;float:none!important;' +
      'width:auto!important;height:auto!important;min-width:0!important;' +
      'min-height:0!important;margin:8px!important;overflow:visible!important;' +
      'box-sizing:border-box!important;background:#fff!important;color:#000!important;' +
      'border:2px solid #000!important;box-shadow:none!important;' +
      '}' +
    'html.kobo-legacy .title-bar{' +
      'display:block!important;position:relative!important;height:auto!important;' +
      'min-height:0!important;padding:4px!important;text-align:center!important;' +
      'overflow:visible!important;background:#fff!important;color:#000!important;' +
      'border-bottom:2px solid #000!important;}' +
    'html.kobo-legacy .title-stripes{display:none!important;}' +
    'html.kobo-legacy .title-text{' +
      'display:inline-block!important;position:static!important;padding:4px 8px!important;' +
      'white-space:normal!important;}' +
    'html.kobo-legacy #back-btn,html.kobo-legacy #user-display{' +
      'display:inline-block!important;position:static!important;float:none!important;' +
      'max-width:100%!important;margin:2px!important;white-space:normal!important;' +
      'box-shadow:none!important;background:#fff!important;color:#000!important;' +
      'border:2px solid #000!important;}' +
    'html.kobo-legacy .modal-overlay{' +
      'display:block!important;position:fixed!important;overflow:auto!important;' +
      'padding:8px!important;box-sizing:border-box!important;}' +
    'html.kobo-legacy .modal-content{' +
      'display:block!important;position:relative!important;width:auto!important;' +
      'max-width:none!important;margin:8px auto!important;box-sizing:border-box!important;' +
      '}' +
    'html.kobo-legacy img,html.kobo-legacy iframe,html.kobo-legacy canvas,' +
    'html.kobo-legacy video,html.kobo-legacy input,html.kobo-legacy select,' +
    'html.kobo-legacy textarea,html.kobo-legacy button{' +
      'max-width:100%!important;box-sizing:border-box!important;' +
      'background:#fff!important;color:#000!important;border:2px solid #000!important;' +
      '}' +
    'html.kobo-legacy pre,html.kobo-legacy code,html.kobo-legacy p,' +
    'html.kobo-legacy a,html.kobo-legacy td,html.kobo-legacy th{' +
      'word-wrap:break-word!important;}' +
    'html.kobo-legacy *{' +
      'transition:none!important;animation:none!important;}'
  ));
  (document.head || root).appendChild(fallback);
}());
