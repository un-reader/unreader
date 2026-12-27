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
  var kobo = {
    isKobo: isKobo,
    isLegacy: false,
    firmware: firmwareMatch ? firmwareMatch[2] : '',
    model: firmwareMatch ? firmwareMatch[1] : '',
    safe: function (callback, fallback) {
      try {
        return callback();
      } catch (error) {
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
        return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : fallback;
      }
    },
    set: function (key, value) {
      value = String(value);
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch (error) {
        memoryStorage[key] = value;
        return false;
      }
    },
    remove: function (key) {
      delete memoryStorage[key];
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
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
        xhr.onerror = function () { finish(new Error('Network request failed')); };
        xhr.ontimeout = function () { finish(new Error('Network request timed out')); };
        xhr.onabort = function () { finish(new Error('Network request was aborted')); };
        xhr.send(options.body === undefined ? null : options.body);
        return xhr;
      } catch (error) {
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
    connectSocket: function (url) {
      try {
        if (!window.WebSocket) return null;
        return new window.WebSocket(url);
      } catch (error) {
        return null;
      }
    }
  };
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
