/* Generated from static/shared/common.js with Babel preset-env (Safari 4 target). */
//! DON'T FORGET TO CHANGE TO `false` BEFORE PUSHING
var DEBUG = false;
var DO_LOGGING = true;

// Kindle e-ink (Chromium 75, 7-15fps) cannot render CSS motion without ghosting.
(function () {
  var style = document.createElement('style');
  style.textContent = '*{transition:none!important;animation:none!important}';
  (document.head || document.documentElement).appendChild(style);
})();
var MESSAGE_REACTIONS = {};
var MESSAGE_REACTION_TAGS = {};
var MESSAGE_REACTIONS_LOADED = false;
function parseReactionCsvRow(line) {
  var fields = [];
  var field = '';
  var quoted = false;
  for (var i = 0; i < line.length; i++) {
    var character = line.charAt(i);
    if (character === '"' && quoted && line.charAt(i + 1) === '"') {
      field += '"';
      i++;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ',' && !quoted) {
      fields.push(field);
      field = '';
    } else {
      field += character;
    }
  }
  fields.push(field);
  return fields;
}
var MESSAGE_REACTIONS_READY = new Promise(function (resolve) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', '/data/reaction-emoticons.csv', true);
  xhr.onload = function () {
    if (xhr.status >= 200 && xhr.status < 300) {
      var lines = xhr.responseText.replace(/^\uFEFF/, '').split(/\r?\n/);
      for (var i = 1; i < lines.length; i++) {
        var columns = parseReactionCsvRow(lines[i]);
        var code = Number(columns[0]);
        var emoticon = columns[1];
        if (Number.isInteger(code) && code > 0 && code <= 32767 && emoticon) {
          MESSAGE_REACTIONS[code] = emoticon;
          MESSAGE_REACTION_TAGS[code] = columns[2] || '';
        }
      }
    }
    MESSAGE_REACTIONS_LOADED = true;
    resolve();
  };
  xhr.onerror = function () {
    MESSAGE_REACTIONS_LOADED = true;
    resolve();
  };
  xhr.send();
});
if (DEBUG) {
  var debugScript = document.createElement('script');
  debugScript.src = '/shared/debug-console.js';
  document.head.appendChild(debugScript);
}
var BACKEND_URL = DEBUG ? 'http://127.0.0.1:80' : window.location.origin;
var WS_URL = DEBUG ? 'ws://127.0.0.1:80' : window.location.origin.replace('https', 'wss').replace('http', 'ws');
var UnreaderBotPasswordVault = function () {
  // The saved BotPassword is locked with a PIN that exists only in the user's
  // head and browser. It is never sent to the server and is unrelated to the
  // account password.
  //
  // Optionally the browser can also remember the *derived key* on this device
  // (a non-exportable CryptoKey kept in IndexedDB). That lets the key fill
  // itself in with no PIN, because Fandom BotPasswords are long and cannot be
  // changed, so retyping them is the whole problem this vault exists to solve.
  // The remembered key can decrypt but can never be read out or copied.
  var iterations = 600000;
  var minPinLength = 6;
  var contextName = 'unreader-fandom-botpassword-pin-v2';
  var context = new TextEncoder().encode(contextName);
  var DEVICE_DB = 'unreader-vault';
  var DEVICE_STORE = 'keys';
  var DEVICE_KEY = 'fandom-botpassword';
  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  function base64ToBytes(value) {
    var binary = atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function pinProblem(pin) {
    if (typeof pin !== 'string' || pin.length < minPinLength) return 'Your PIN must be at least ' + minPinLength + ' characters.';
    return '';
  }
  function recordProblem(record) {
    if (record && record.version === 1) return 'This saved key uses an older format. Save it again with a PIN to replace it.';
    if (!record || record.version !== 2 || record.context !== contextName || record.kdf !== 'PBKDF2-SHA-256' || record.iterations !== iterations || record.cipher !== 'AES-GCM-256') {
      return 'Saved Fandom credential format is unsupported.';
    }
    return '';
  }
  function deriveKey(pin, salt) {
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Encrypted credential storage requires HTTPS and Web Crypto support.'));
    return window.crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (material) {
      return window.crypto.subtle.deriveKey({
        name: 'PBKDF2',
        salt: salt,
        iterations: iterations,
        hash: 'SHA-256'
      }, material, {
        name: 'AES-GCM',
        length: 256
      }, false, ['encrypt', 'decrypt']);
    });
  }

  // Encrypts with a fresh salt and returns both the record and the key, so the
  // key can be remembered on this device without deriving it a second time.
  function encryptWithNewKey(pin, value) {
    var problem = pinProblem(pin);
    if (problem) return Promise.reject(new Error(problem));
    var salt = window.crypto.getRandomValues(new Uint8Array(16));
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pin, salt).then(function (key) {
      return window.crypto.subtle.encrypt({
        name: 'AES-GCM',
        iv: iv,
        additionalData: context
      }, key, new TextEncoder().encode(JSON.stringify(value))).then(function (encrypted) {
        return {
          key: key,
          data: {
            version: 2,
            context: contextName,
            kdf: 'PBKDF2-SHA-256',
            iterations: iterations,
            cipher: 'AES-GCM-256',
            salt: bytesToBase64(salt),
            iv: bytesToBase64(iv),
            ciphertext: bytesToBase64(new Uint8Array(encrypted))
          }
        };
      });
    });
  }
  function openWithKey(key, record) {
    return window.crypto.subtle.decrypt({
      name: 'AES-GCM',
      iv: base64ToBytes(record.iv),
      additionalData: context
    }, key, base64ToBytes(record.ciphertext)).then(function (clear) {
      return JSON.parse(new TextDecoder().decode(clear));
    }, function () {
      throw new Error('Could not unlock the saved Fandom BotPassword. Check your PIN.');
    });
  }

  // ---- remembered key, per device (IndexedDB; every failure is non-fatal) ----
  function deviceOp(mode, run) {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('This browser cannot remember a key.'));
      var open = window.indexedDB.open(DEVICE_DB, 1);
      open.onupgradeneeded = function () {
        open.result.createObjectStore(DEVICE_STORE);
      };
      open.onerror = function () {
        reject(open.error || new Error('Could not open device storage.'));
      };
      open.onsuccess = function () {
        var db = open.result;
        try {
          var tx = db.transaction(DEVICE_STORE, mode);
          var req = run(tx.objectStore(DEVICE_STORE));
          tx.oncomplete = function () {
            db.close();
            resolve(req.result);
          };
          tx.onerror = tx.onabort = function () {
            db.close();
            reject(tx.error || new Error('Device storage failed.'));
          };
        } catch (error) {
          db.close();
          reject(error);
        }
      };
    });
  }

  // Resolves true if the key is now remembered, false if the browser refused.
  function rememberKey(salt, key) {
    return deviceOp('readwrite', function (store) {
      return store.put({
        salt: salt,
        key: key
      }, DEVICE_KEY);
    }).then(function () {
      return true;
    }, function () {
      return false;
    });
  }
  function forgetDevice() {
    return deviceOp('readwrite', function (store) {
      return store["delete"](DEVICE_KEY);
    }).then(function () {
      return true;
    }, function () {
      return false;
    });
  }
  function request(method, data) {
    var token = localStorage.getItem('token');
    if (!token) return Promise.reject(new Error('Sign in to your Unreader account first.'));
    var options = {
      method: method,
      headers: {
        Authorization: 'Bearer ' + token
      }
    };
    if (data) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(data);
    }
    return fetch(BACKEND_URL + '/api/user/fandom-botpassword', options).then(function (response) {
      return response.json().then(function (body) {
        if (!response.ok) throw new Error(body.error || 'Credential vault request failed.');
        return body;
      });
    });
  }

  // Resolves { remembered } (whether this device will now fill the key in unaided).
  function save(username, password, pin, remember) {
    return encryptWithNewKey(pin, {
      username: username,
      password: password
    }).then(function (result) {
      return request('PUT', {
        data: result.data
      }).then(function () {
        return remember ? rememberKey(result.data.salt, result.key) : forgetDevice().then(function () {
          return false;
        });
      });
    }).then(function (remembered) {
      return {
        remembered: remembered
      };
    });
  }

  // Unlocks with the PIN. Resolves { username, password, remembered }.
  function load(pin, remember) {
    var record;
    return request('GET').then(function (response) {
      if (!response.data) throw new Error('No saved Fandom BotPassword was found.');
      record = response.data;
      var problem = recordProblem(record);
      if (problem) throw new Error(problem);
      return deriveKey(pin, base64ToBytes(record.salt));
    }).then(function (key) {
      return openWithKey(key, record).then(function (clear) {
        var after = remember ? rememberKey(record.salt, key) : forgetDevice().then(function () {
          return false;
        });
        return after.then(function (remembered) {
          return {
            username: clear.username,
            password: clear.password,
            remembered: remembered
          };
        });
      });
    });
  }

  // Tries to unlock using only the key remembered on this device. Resolves
  // { saved: false }, { saved: true, credential: null } when a PIN is needed,
  // or { saved: true, credential: { username, password } }.
  function unlockOnDevice() {
    return request('GET').then(function (response) {
      var record = response.data;
      if (!record) return forgetDevice().then(function () {
        return {
          saved: false
        };
      });
      if (recordProblem(record)) return {
        saved: true,
        credential: null
      };
      return deviceOp('readonly', function (store) {
        return store.get(DEVICE_KEY);
      }).then(function (cached) {
        // A key remembered for an older save has a different salt: ignore it.
        if (!cached || !cached.key || cached.salt !== record.salt) return {
          saved: true,
          credential: null
        };
        return openWithKey(cached.key, record).then(function (clear) {
          return {
            saved: true,
            credential: {
              username: clear.username,
              password: clear.password
            }
          };
        }, function () {
          return forgetDevice().then(function () {
            return {
              saved: true,
              credential: null
            };
          });
        });
      }, function () {
        return {
          saved: true,
          credential: null
        };
      });
    });
  }
  function hasSaved() {
    return request('GET').then(function (response) {
      return !!response.data;
    });
  }
  return {
    minPinLength: minPinLength,
    pinProblem: pinProblem,
    save: save,
    load: load,
    unlockOnDevice: unlockOnDevice,
    hasSaved: hasSaved,
    forgetDevice: forgetDevice,
    remove: function remove() {
      return request('DELETE').then(function (r) {
        return forgetDevice().then(function () {
          return r;
        });
      });
    }
  };
}();
var UnreaderGitHubTokenVault = function () {
  var iterations = 600000;
  var minPinLength = 6;
  var contextName = 'unreader-github-token-pin-v2';
  var context = new TextEncoder().encode(contextName);
  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  function base64ToBytes(value) {
    var binary = atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function pinProblem(pin) {
    if (typeof pin !== 'string' || pin.length < minPinLength) return 'Your PIN must be at least ' + minPinLength + ' characters.';
    return '';
  }
  function recordProblem(record) {
    if (record && record.version === 1) return 'This saved GitHub key uses an older format. Save it again with a PIN.';
    if (!record || record.version !== 2 || record.context !== contextName || record.kdf !== 'PBKDF2-SHA-256' || record.iterations !== iterations || record.cipher !== 'AES-GCM-256') {
      return 'Saved GitHub key format is unsupported.';
    }
    return '';
  }
  function deriveKey(pin, salt) {
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Encrypted key storage requires HTTPS and Web Crypto support.'));
    return window.crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (material) {
      return window.crypto.subtle.deriveKey({
        name: 'PBKDF2',
        salt: salt,
        iterations: iterations,
        hash: 'SHA-256'
      }, material, {
        name: 'AES-GCM',
        length: 256
      }, false, ['encrypt', 'decrypt']);
    });
  }
  function request(method, data) {
    var token = localStorage.getItem('token');
    if (!token) return Promise.reject(new Error('Sign in to your Unreader account to save or load a GitHub key.'));
    var options = {
      method: method,
      headers: {
        Authorization: 'Bearer ' + token
      }
    };
    if (data) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(data);
    }
    return fetch(BACKEND_URL + '/api/user/github-token-vault', options).then(function (response) {
      return response.json().then(function (body) {
        if (!response.ok) throw new Error(body.error || 'GitHub key vault request failed.');
        return body;
      });
    });
  }
  function save(value, pin) {
    var problem = pinProblem(pin);
    if (problem) return Promise.reject(new Error(problem));
    var salt = window.crypto.getRandomValues(new Uint8Array(16));
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pin, salt).then(function (key) {
      return window.crypto.subtle.encrypt({
        name: 'AES-GCM',
        iv: iv,
        additionalData: context
      }, key, new TextEncoder().encode(JSON.stringify(value)));
    }).then(function (encrypted) {
      return request('PUT', {
        data: {
          version: 2,
          context: contextName,
          kdf: 'PBKDF2-SHA-256',
          iterations: iterations,
          cipher: 'AES-GCM-256',
          salt: bytesToBase64(salt),
          iv: bytesToBase64(iv),
          ciphertext: bytesToBase64(new Uint8Array(encrypted))
        }
      });
    });
  }
  function load(pin, record) {
    var problem = pinProblem(pin);
    if (problem) return Promise.reject(new Error(problem));
    var invalid = recordProblem(record);
    if (invalid) return Promise.reject(new Error(invalid));
    return deriveKey(pin, base64ToBytes(record.salt)).then(function (key) {
      return window.crypto.subtle.decrypt({
        name: 'AES-GCM',
        iv: base64ToBytes(record.iv),
        additionalData: context
      }, key, base64ToBytes(record.ciphertext))["catch"](function () {
        throw new Error('Could not unlock the saved GitHub key. Check your PIN.');
      });
    }).then(function (clear) {
      return JSON.parse(new TextDecoder().decode(clear));
    });
  }
  return {
    minPinLength: minPinLength,
    pinProblem: pinProblem,
    status: function status() {
      return request('GET');
    },
    save: save,
    load: load,
    remove: function remove() {
      return request('DELETE');
    }
  };
}();
var UnreaderMailCredentialVault = function () {
  var iterations = 600000;
  var minPinLength = 6;
  var contextName = 'unreader-mail-credentials-pin-v2';
  var context = new TextEncoder().encode(contextName);
  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  function base64ToBytes(value) {
    var binary = atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function pinProblem(pin) {
    return typeof pin !== 'string' || pin.length < minPinLength ? 'Your PIN must be at least ' + minPinLength + ' characters.' : '';
  }
  function recordProblem(record) {
    return !record || record.version !== 2 || record.context !== contextName || record.kdf !== 'PBKDF2-SHA-256' || record.iterations !== iterations || record.cipher !== 'AES-GCM-256' ? 'Saved mail credential format is unsupported.' : '';
  }
  function request(method, data) {
    var token = localStorage.getItem('token');
    if (!token) return Promise.reject(new Error('Sign in to your Unreader account to save or load mail credentials.'));
    var options = {
      method: method,
      headers: {
        Authorization: 'Bearer ' + token
      }
    };
    if (data) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(data);
    }
    return fetch(BACKEND_URL + '/api/user/mail-credentials', options).then(function (response) {
      return response.json().then(function (body) {
        if (!response.ok) throw new Error(body.error || 'Mail credential vault request failed.');
        return body;
      });
    });
  }
  function deriveKey(pin, salt) {
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Encrypted credential storage requires HTTPS and Web Crypto support.'));
    return window.crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (material) {
      return window.crypto.subtle.deriveKey({
        name: 'PBKDF2',
        salt: salt,
        iterations: iterations,
        hash: 'SHA-256'
      }, material, {
        name: 'AES-GCM',
        length: 256
      }, false, ['encrypt', 'decrypt']);
    });
  }
  function save(credentials, pin) {
    var problem = pinProblem(pin);
    if (problem) return Promise.reject(new Error(problem));
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Encrypted credential storage requires HTTPS and Web Crypto support.'));
    var salt = window.crypto.getRandomValues(new Uint8Array(16));
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pin, salt).then(function (key) {
      return window.crypto.subtle.encrypt({
        name: 'AES-GCM',
        iv: iv,
        additionalData: context
      }, key, new TextEncoder().encode(JSON.stringify(credentials)));
    }).then(function (encrypted) {
      return request('PUT', {
        data: {
          version: 2,
          context: contextName,
          kdf: 'PBKDF2-SHA-256',
          iterations: iterations,
          cipher: 'AES-GCM-256',
          salt: bytesToBase64(salt),
          iv: bytesToBase64(iv),
          ciphertext: bytesToBase64(new Uint8Array(encrypted))
        }
      });
    });
  }
  function load(pin) {
    var problem = pinProblem(pin);
    if (problem) return Promise.reject(new Error(problem));
    var record;
    return request('GET').then(function (response) {
      record = response.data;
      var invalid = recordProblem(record);
      if (invalid) throw new Error(record ? invalid : 'No saved mail credentials were found.');
      return deriveKey(pin, base64ToBytes(record.salt));
    }).then(function (key) {
      return window.crypto.subtle.decrypt({
        name: 'AES-GCM',
        iv: base64ToBytes(record.iv),
        additionalData: context
      }, key, base64ToBytes(record.ciphertext))["catch"](function () {
        throw new Error('Could not unlock the saved mail credentials. Check your PIN.');
      });
    }).then(function (clear) {
      return JSON.parse(new TextDecoder().decode(clear));
    });
  }
  function deviceRecord(method, value) {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('This browser does not support device sign-in storage.'));
      var opening = window.indexedDB.open('unreader-mail-device-unlock', 1);
      opening.onupgradeneeded = function () {
        opening.result.createObjectStore('vault');
      };
      opening.onerror = function () {
        reject(opening.error || new Error('Could not open device sign-in storage.'));
      };
      opening.onsuccess = function () {
        var db = opening.result;
        var transaction;
        try {
          transaction = db.transaction('vault', method === 'get' ? 'readonly' : 'readwrite');
          var store = transaction.objectStore('vault');
          var request = method === 'put' ? store.put(value, 'remembered') : store[method]('remembered');
          var result;
          request.onsuccess = function () {
            result = request.result;
          };
          request.onerror = function () {
            reject(request.error || new Error('Device sign-in storage failed.'));
          };
          transaction.oncomplete = function () {
            db.close();
            resolve(result);
          };
          transaction.onerror = transaction.onabort = function () {
            db.close();
            reject(transaction.error || new Error('Device sign-in storage failed.'));
          };
        } catch (error) {
          db.close();
          reject(error);
        }
      };
    });
  }
  function remember(credentials) {
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('Device sign-in requires Web Crypto support.'));
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return window.crypto.subtle.generateKey({
      name: 'AES-GCM',
      length: 256
    }, false, ['encrypt', 'decrypt']).then(function (key) {
      return window.crypto.subtle.encrypt({
        name: 'AES-GCM',
        iv: iv,
        additionalData: context
      }, key, new TextEncoder().encode(JSON.stringify(credentials))).then(function (encrypted) {
        return deviceRecord('put', {
          key: key,
          iv: bytesToBase64(iv),
          ciphertext: bytesToBase64(new Uint8Array(encrypted))
        });
      });
    });
  }
  function loadRemembered() {
    return deviceRecord('get').then(function (record) {
      if (!record) return null;
      return window.crypto.subtle.decrypt({
        name: 'AES-GCM',
        iv: base64ToBytes(record.iv),
        additionalData: context
      }, record.key, base64ToBytes(record.ciphertext)).then(function (clear) {
        return JSON.parse(new TextDecoder().decode(clear));
      })["catch"](function () {
        throw new Error('Could not unlock mail credentials saved on this device.');
      });
    });
  }
  return {
    minPinLength: minPinLength,
    pinProblem: pinProblem,
    status: function status() {
      return request('GET');
    },
    save: save,
    load: load,
    remove: function remove() {
      return request('DELETE');
    },
    remember: remember,
    loadRemembered: loadRemembered,
    forget: function forget() {
      return deviceRecord('delete');
    }
  };
}();
function startRichPresence(mode, target) {
  var token = localStorage.getItem('token');
  if (!token) return;
  var socket;
  var stopped = false;
  var reconnectTimer;
  var _connect = function connect() {
    if (stopped) return;
    socket = new WebSocket(WS_URL);
    socket.onopen = function () {
      return socket.send(JSON.stringify({
        type: 'auth',
        token: token
      }));
    };
    socket.onmessage = function (event) {
      try {
        var type = JSON.parse(event.data).type;
        if (type === 'terminated') {
          stopped = true;
          socket.close();
        } else if (type === 'auth_success' && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({
            type: 'switch_context',
            mode: mode,
            target: String(target || '')
          }));
        }
      } catch (error) {
        log('Invalid rich presence packet:', error);
      }
    };
    socket.onclose = function () {
      if (!stopped) reconnectTimer = setTimeout(_connect, 5000);
    };
  };
  window.addEventListener('pagehide', function () {
    stopped = true;
    clearTimeout(reconnectTimer);
    if (socket) socket.close();
  }, {
    once: true
  });
  _connect();
  return function stopRichPresence() {
    stopped = true;
    clearTimeout(reconnectTimer);
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
  };
}
function log() {
  var _console;
  for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
    args[_key] = arguments[_key];
  }
  if (DO_LOGGING) (_console = console).log.apply(_console, ["[CLIENT]"].concat(args));
}
function hide(selector) {
  if (typeof selector === 'string') selector = document.querySelector(selector);
  selector.classList.add('hide');
}
function show(selector) {
  if (typeof selector === 'string') selector = document.querySelector(selector);
  selector.classList.remove('hide');
}
function profilePictureDataUrl(imageData) {
  return typeof imageData === 'string' && imageData.length <= 700000 && /^[A-Za-z0-9+/]+={0,2}$/.test(imageData) ? "data:image/png;base64,".concat(imageData) : '';
}
function profilePictureDimensions(imageData) {
  if (!profilePictureDataUrl(imageData)) return 0;
  try {
    var bytes = atob(imageData.slice(0, 32));
    return bytes.length >= 24 ? new DataView(Uint8Array.from(bytes, function (char) {
      return char.charCodeAt(0);
    }).buffer).getUint32(16) : 0;
  } catch (error) {
    return 0;
  }
}
function createProfilePicture(imageData, size) {
  var image = document.createElement('img');
  var displaySize = size === undefined ? 24 : size;
  image.className = 'profile-picture';
  image.alt = profilePictureDataUrl(imageData) ? 'Profile picture' : '';
  image.width = image.height = displaySize;
  image.style.width = image.style.height = displaySize + 'px';
  image.style.imageRendering = 'pixelated';
  image.src = profilePictureDataUrl(imageData) || 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
  return image;
}
function renderMessageReactions(messageContainer, data, socket) {
  if (!MESSAGE_REACTIONS_LOADED) {
    MESSAGE_REACTIONS_READY.then(function () {
      renderMessageReactions(messageContainer, data, socket);
    });
    return;
  }
  if (!Object.keys(MESSAGE_REACTIONS).length) return;
  var oldBar = messageContainer.querySelector('.message-reactions');
  if (oldBar) oldBar.parentNode.removeChild(oldBar);
  if (data.is_deleted || data.id === -1) return;
  var bar = document.createElement('div');
  bar.className = 'message-reactions';
  var message = messageContainer.querySelector('.message');
  var messageSide = message && message.style["float"] === 'right' ? 'right' : 'left';
  bar.style["float"] = messageSide;
  bar.style.clear = messageSide;
  var reactions = data.reactions || [];
  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'message-reactions-toggle';
  toggle.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="vertical-align:middle" aria-hidden="true" focusable="false"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z"/></svg>';
  toggle.title = 'Reactions';
  toggle.setAttribute('aria-label', 'Reactions');
  var menu = document.createElement('div');
  menu.className = 'message-reactions-menu';
  menu.style.display = 'none';
  toggle.onclick = function () {
    menu.style.display = menu.style.display === 'none' ? 'grid' : 'none';
  };
  bar.appendChild(toggle);
  var summary = document.createElement('span');
  summary.className = 'message-reaction-summary';
  for (var s = 0; s < reactions.length; s++) {
    var summaryItem = document.createElement('button');
    summaryItem.type = 'button';
    summaryItem.className = 'message-reaction-count' + (reactions[s].mine ? ' selected' : '');
    summaryItem.textContent = (MESSAGE_REACTIONS[Number(reactions[s].code)] || '?') + ' ' + reactions[s].count;
    summaryItem.setAttribute('aria-label', (reactions[s].mine ? 'Remove your ' : 'Add ') + (MESSAGE_REACTIONS[Number(reactions[s].code)] || 'reaction') + ' reaction');
    summaryItem.onclick = function (reactionCode, messageId) {
      return function () {
        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({
            type: 'message_reaction',
            id: messageId,
            code: reactionCode
          }));
        }
      };
    }(Number(reactions[s].code), data.id);
    summary.appendChild(summaryItem);
  }
  bar.appendChild(summary);
  var search = document.createElement('input');
  search.type = 'text';
  search.className = 'message-reaction-search';
  search.placeholder = 'Search faces or tags';
  search.setAttribute('aria-label', 'Search reactions by face or tag');
  menu.appendChild(search);
  var noMatches = document.createElement('div');
  noMatches.className = 'message-reaction-no-matches';
  noMatches.textContent = 'No matching reactions.';
  noMatches.style.display = 'none';
  menu.appendChild(noMatches);
  var codes = Object.keys(MESSAGE_REACTIONS);
  var reactionButtons = [];
  for (var c = 0; c < codes.length; c++) {
    var code = Number(codes[c]);
    var current = null;
    for (var i = 0; i < reactions.length; i++) {
      if (Number(reactions[i].code) === code) current = reactions[i];
    }
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'message-reaction' + (current && current.mine ? ' selected' : '');
    button.textContent = MESSAGE_REACTIONS[code] + (current ? ' ' + current.count : '');
    button.setAttribute('aria-label', MESSAGE_REACTIONS[code] + ' reaction ' + MESSAGE_REACTION_TAGS[code]);
    button._searchText = (MESSAGE_REACTIONS[code] + ' ' + (MESSAGE_REACTION_TAGS[code] || '')).toLowerCase();
    button.onclick = function (reactionCode, messageId) {
      return function () {
        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({
            type: 'message_reaction',
            id: messageId,
            code: reactionCode
          }));
          menu.style.display = 'none';
        }
      };
    }(code, data.id);
    menu.appendChild(button);
    reactionButtons.push(button);
  }
  search.oninput = function () {
    var terms = search.value.toLowerCase().trim().split(/\s+/);
    var visibleCount = 0;
    for (var i = 0; i < reactionButtons.length; i++) {
      var visible = true;
      for (var termIndex = 0; termIndex < terms.length; termIndex++) {
        if (terms[termIndex] && reactionButtons[i]._searchText.indexOf(terms[termIndex]) === -1) visible = false;
      }
      reactionButtons[i].style.display = visible ? '' : 'none';
      if (visible) visibleCount++;
    }
    noMatches.style.display = visibleCount ? 'none' : 'block';
  };
  bar.appendChild(menu);
  messageContainer.appendChild(bar);
}
function updateMessageReactions(data, socket) {
  var message = document.getElementById('msg-id-' + data.id);
  if (!message || !message.parentNode) return;
  renderMessageReactions(message.parentNode, data, socket);
}
function setupProfilePictureEditor() {
  var imageData = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : '';
  var canvas = document.getElementById('edit-picture-canvas');
  var size = document.getElementById('edit-picture-size');
  var red = document.getElementById('edit-picture-red');
  var green = document.getElementById('edit-picture-green');
  var blue = document.getElementById('edit-picture-blue');
  var colorPreview = document.getElementById('edit-picture-color-preview');
  var file = document.getElementById('edit-picture-file');
  var clear = document.getElementById('edit-picture-clear');
  var undoButton = document.getElementById('edit-picture-undo');
  var redoButton = document.getElementById('edit-picture-redo');
  var preview = document.getElementById('picture-preview');
  var swatches = document.querySelectorAll('.profile-color-swatch');
  var ctx = canvas.getContext('2d');
  var selectedColor = '#000000';
  var original = document.createElement('canvas');
  var hasOriginal = false;
  var drawing = false;
  var lastPoint = null;
  var history = [];
  var historyIndex = -1;
  var historyLimit = 20;
  var updateColor = function updateColor() {
    var channels = [red, green, blue].map(function (input) {
      return Math.max(0, Math.min(255, Number(input.value) || 0));
    });
    selectedColor = 'rgb(' + channels.join(',') + ')';
    colorPreview.style.backgroundColor = selectedColor;
    var hexColor = '#' + channels.map(function (value) {
      return value.toString(16).padStart(2, '0');
    }).join('');
    ['red', 'green', 'blue'].forEach(function (name, index) {
      document.getElementById('edit-picture-' + name + '-value').textContent = channels[index];
    });
    swatches.forEach(function (swatch) {
      return swatch.setAttribute('aria-pressed', String(swatch.dataset.color.toLowerCase() === hexColor));
    });
  };
  [red, green, blue].forEach(function (input) {
    return input.oninput = updateColor;
  });
  swatches.forEach(function (swatch) {
    swatch.onclick = function () {
      var color = swatch.dataset.color;
      red.value = parseInt(color.slice(1, 3), 16);
      green.value = parseInt(color.slice(3, 5), 16);
      blue.value = parseInt(color.slice(5, 7), 16);
      updateColor();
    };
  });
  updateColor();
  var resize = function resize(width, height, preserve) {
    canvas.width = width;
    canvas.height = height;
    ctx.imageSmoothingEnabled = false;
    if (preserve) ctx.drawImage(preserve, 0, 0, width, height);
    canvas.parentElement.style.setProperty('--pixel-cell-size', 256 / width + 'px');
  };
  var remember = function remember() {
    original = document.createElement('canvas');
    original.width = canvas.width;
    original.height = canvas.height;
    original.getContext('2d').drawImage(canvas, 0, 0);
    hasOriginal = true;
  };
  var updatePreview = function updatePreview() {
    if (preview) preview.src = canvas.toDataURL('image/png');
  };
  var updateHistoryButtons = function updateHistoryButtons() {
    if (undoButton) undoButton.disabled = historyIndex <= 0;
    if (redoButton) redoButton.disabled = historyIndex < 0 || historyIndex >= history.length - 1;
  };
  var recordHistory = function recordHistory() {
    var snapshot = document.createElement('canvas');
    snapshot.width = canvas.width;
    snapshot.height = canvas.height;
    snapshot.getContext('2d').drawImage(canvas, 0, 0);
    history = history.slice(0, historyIndex + 1);
    history.push(snapshot);
    if (history.length > historyLimit) history.shift();
    historyIndex = history.length - 1;
    updateHistoryButtons();
    updatePreview();
  };
  var restoreHistory = function restoreHistory(index) {
    if (index < 0 || index >= history.length) return;
    historyIndex = index;
    var snapshot = history[historyIndex];
    size.value = String(snapshot.width);
    resize(snapshot.width, snapshot.height, snapshot);
    remember();
    updateHistoryButtons();
    updatePreview();
  };
  resize(Number(size.value), Number(size.value));
  size.onchange = function () {
    resize(Number(size.value), Number(size.value), hasOriginal ? original : canvas);
    remember();
    recordHistory();
  };
  var getPoint = function getPoint(event) {
    var bounds = canvas.getBoundingClientRect();
    var x = Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width);
    var y = Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height);
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return null;
    return {
      x: x,
      y: y
    };
  };
  var paintLine = function paintLine(start, end) {
    var steps = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
    ctx.fillStyle = selectedColor;
    for (var step = 0; step <= steps; step++) {
      var progress = steps ? step / steps : 0;
      var x = Math.round(start.x + (end.x - start.x) * progress);
      var y = Math.round(start.y + (end.y - start.y) * progress);
      ctx.fillRect(x, y, 1, 1);
    }
  };
  var finishStroke = function finishStroke() {
    if (!drawing) return;
    drawing = false;
    lastPoint = null;
    remember();
    recordHistory();
  };
  canvas.onpointerdown = function (event) {
    event.preventDefault();
    drawing = true;
    lastPoint = getPoint(event);
    if (canvas.setPointerCapture && event.pointerId !== undefined) canvas.setPointerCapture(event.pointerId);
    if (lastPoint) paintLine(lastPoint, lastPoint);
  };
  canvas.onpointermove = function (event) {
    if (!drawing) return;
    event.preventDefault();
    var point = getPoint(event);
    if (!point) return;
    if (lastPoint) paintLine(lastPoint, point);else paintLine(point, point);
    lastPoint = point;
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finishStroke;
  clear.onclick = function () {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    remember();
    recordHistory();
  };
  if (undoButton) undoButton.onclick = function () {
    return restoreHistory(historyIndex - 1);
  };
  if (redoButton) redoButton.onclick = function () {
    return restoreHistory(historyIndex + 1);
  };
  var picker = file.parentElement;
  if (!picker.classList.contains('profile-picture-file')) {
    var wrapper = document.createElement('span');
    wrapper.className = 'profile-picture-file';
    file.parentNode.insertBefore(wrapper, file);
    wrapper.appendChild(file);
    file.classList.add('profile-picture-file-input');
    var browse = document.createElement('button');
    browse.type = 'button';
    browse.className = 'paper-btn';
    browse.textContent = 'CHOOSE IMAGE';
    browse.onclick = function () {
      return file.click();
    };
    var name = document.createElement('span');
    name.textContent = 'No image selected';
    name.setAttribute('role', 'status');
    wrapper.appendChild(browse);
    wrapper.appendChild(name);
  }
  picker = file.parentElement;
  picker.querySelector('button').onclick = function () {
    return file.click();
  };
  file.onchange = function () {
    var selected = file.files[0];
    if (!selected) return;
    picker.querySelector('[role="status"]').textContent = selected.name;
    var image = new Image();
    image.onload = function () {
      var dimensions = [8, 16, 32, 64];
      if (image.naturalWidth === image.naturalHeight && dimensions.indexOf(image.naturalWidth) !== -1) {
        size.value = String(image.naturalWidth);
        resize(image.naturalWidth, image.naturalHeight);
      }
      remember();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var scale = Math.min(canvas.width / image.width, canvas.height / image.height);
      var width = image.width * scale;
      var height = image.height * scale;
      ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      remember();
      recordHistory();
      URL.revokeObjectURL(image.src);
      file.value = '';
    };
    image.onerror = function () {
      URL.revokeObjectURL(image.src);
      unAlert('Could not import that image.');
    };
    image.src = URL.createObjectURL(selected);
  };
  if (imageData) {
    var image = new Image();
    image.onload = function () {
      var dimensions = [8, 16, 32, 64];
      var nativeSize = image.naturalWidth === image.naturalHeight && dimensions.indexOf(image.naturalWidth) !== -1 ? image.naturalWidth : 16;
      size.value = String(nativeSize);
      resize(nativeSize, nativeSize);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      remember();
      recordHistory();
    };
    image.src = "data:image/png;base64,".concat(imageData);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    remember();
    recordHistory();
  }
}
function getProfilePictureBase64() {
  var canvas = document.getElementById('edit-picture-canvas');
  var pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  if (!pixels.some(function (value, index) {
    return index % 4 === 3 && value !== 0;
  })) return '';
  return canvas.toDataURL('image/png').split(',')[1];
}
function showProfilePicture(imageData, fallback) {
  var element = document.getElementById('info-avatar');
  while (element.firstChild) element.removeChild(element.firstChild);
  if (!profilePictureDataUrl(imageData)) {
    element.textContent = fallback || '';
    return;
  }
  var image = document.createElement('img');
  image.src = profilePictureDataUrl(imageData);
  image.alt = 'Profile picture';
  image.width = image.height = 64;
  image.style.width = image.style.height = image.width + 'px';
  image.style.imageRendering = 'pixelated';
  element.appendChild(image);
}
function applySavedPreferences() {
  if (localStorage.getItem('unreader-token') && !localStorage.getItem('token')) {
    localStorage.setItem('token', localStorage.getItem('unreader-token'));
  }
  if (localStorage.getItem('unreader-username') && !localStorage.getItem('username')) {
    localStorage.setItem('username', localStorage.getItem('unreader-username'));
  }
  if (localStorage.getItem('token') && !localStorage.getItem('unreader-token')) {
    localStorage.setItem('unreader-token', localStorage.getItem('token'));
  }
  if (localStorage.getItem('username') && !localStorage.getItem('unreader-username')) {
    localStorage.setItem('unreader-username', localStorage.getItem('username'));
  }
  var savedDarkMode = localStorage.getItem('unreader-darkmode');
  if (savedDarkMode === 'enabled' || savedDarkMode === null && localStorage.getItem('dark-mode') === 'true') {
    document.body.classList.add('dark-mode');
  } else {
    document.body.classList.remove('dark-mode');
  }
  var savedContrast = localStorage.getItem('unreader-contrast') || 'normal';
  if (savedContrast !== 'normal') {
    document.body.classList.add("contrast-".concat(savedContrast));
  }
  var savedFont = localStorage.getItem('unreader-font') || 'sans';
  if (savedFont === 'mono') {
    document.documentElement.style.setProperty('--body-font', 'monospace');
    document.body.style.fontFamily = 'monospace';
  }

  // Viewer-side switch: hide everyone else's message background, keep your own.
  var peerBackgrounds = localStorage.getItem('unreader-peer-backgrounds') !== 'off';
  document.body.classList.toggle('hide-peer-backgrounds', !peerBackgrounds);
}
function peerMessageBackgroundsVisible() {
  return localStorage.getItem('unreader-peer-backgrounds') !== 'off';
}
function setPeerMessageBackgroundsVisible(visible) {
  localStorage.setItem('unreader-peer-backgrounds', visible ? 'on' : 'off');
  applySavedPreferences();
}

// Message backgrounds are preset CSS patterns (never user CSS): the value is an
// id from the server whitelist. Cached per username so a page with many messages
// from the same author does one request at most.
var messageBackgroundCache = Object.create(null);
function messageBackgroundFor(username) {
  if (!username) return Promise.resolve('none');
  var key = String(username).toLowerCase();
  if (messageBackgroundCache[key]) return messageBackgroundCache[key];
  var backend = typeof BACKEND_URL !== 'undefined' ? BACKEND_URL : '';
  var token = localStorage.getItem('token') || '';
  var request = fetch(backend + '/api/profile/' + encodeURIComponent(username) + '/background', {
    headers: {
      Authorization: 'Bearer ' + token
    }
  }).then(function (response) {
    return response.ok ? response.json() : {
      background: 'none'
    };
  }).then(function (body) {
    return body && typeof body.background === 'string' ? body.background : 'none';
  })["catch"](function () {
    return 'none';
  });
  messageBackgroundCache[key] = request;
  return request;
}
function applyMessageBackground(element, username) {
  if (!element || !username) return;
  messageBackgroundFor(username).then(function (name) {
    if (!name || name === 'none') return;
    element.classList.add('msg-bg-' + name);
  });
}
function forgetMessageBackground(username) {
  if (username) delete messageBackgroundCache[String(username).toLowerCase()];
}

// Presets are greyscale so they survive e-ink dithering; --bg-ink flips in dark
// mode. The body class lets the reader switch every peer's pattern off at once.
var MESSAGE_BACKGROUND_STYLES = "\n.message[class*=\"msg-bg-\"] { --bg-ink: rgba(0, 0, 0, 0.18); }\nbody.dark-mode .message[class*=\"msg-bg-\"] { --bg-ink: rgba(255, 255, 255, 0.20); }\n.message.msg-bg-dots {\n  background-image: radial-gradient(var(--bg-ink) 1px, transparent 1.5px);\n  background-size: 8px 8px;\n}\n.message.msg-bg-graph {\n  background-image: linear-gradient(var(--bg-ink) 1px, transparent 1px),\n    linear-gradient(90deg, var(--bg-ink) 1px, transparent 1px);\n  background-size: 10px 10px;\n}\n.message.msg-bg-ruled {\n  background-image: linear-gradient(var(--bg-ink) 1px, transparent 1px);\n  background-size: 100% 12px;\n}\n.message.msg-bg-stripes {\n  background-image: repeating-linear-gradient(45deg, var(--bg-ink) 0 3px, transparent 3px 8px);\n}\n.message.msg-bg-checker {\n  background-image: linear-gradient(45deg, var(--bg-ink) 25%, transparent 25%, transparent 75%, var(--bg-ink) 75%),\n    linear-gradient(45deg, var(--bg-ink) 25%, transparent 25%, transparent 75%, var(--bg-ink) 75%);\n  background-size: 12px 12px;\n  background-position: 0 0, 6px 6px;\n}\n.message.msg-bg-cross {\n  background-image: linear-gradient(45deg, transparent 45%, var(--bg-ink) 45%, var(--bg-ink) 55%, transparent 55%),\n    linear-gradient(-45deg, transparent 45%, var(--bg-ink) 45%, var(--bg-ink) 55%, transparent 55%);\n  background-size: 14px 14px;\n}\n.message.msg-bg-confetti {\n  background-image: radial-gradient(var(--bg-ink) 1.5px, transparent 1.6px),\n    radial-gradient(rgba(0, 0, 0, 0.10) 1.2px, transparent 1.3px);\n  background-size: 16px 16px, 9px 9px;\n  background-position: 0 0, 5px 7px;\n}\nbody.hide-peer-backgrounds .message.other-msg { background-image: none !important; }\n";
function installSharedThemeStyles() {
  applySavedPreferences();
  if (!document.getElementById('shared-theme-styles')) {
    var themeStyles = document.createElement('link');
    themeStyles.id = 'shared-theme-styles';
    themeStyles.rel = 'stylesheet';
    themeStyles.href = '/css/theme.css';
    document.head.appendChild(themeStyles);
  }
  if (!document.getElementById('shared-message-backgrounds')) {
    var backgroundStyles = document.createElement('style');
    backgroundStyles.id = 'shared-message-backgrounds';
    backgroundStyles.textContent = MESSAGE_BACKGROUND_STYLES;
    document.head.appendChild(backgroundStyles);
  }
}
document.addEventListener('DOMContentLoaded', installSharedThemeStyles);
function parseMarkdownForKindle(text) {
  if (!text) return '';
  // replace bold text: '**text**' -> '<strong>text</strong>'
  text = text.replace(/([\*_])([\*_](.*?)[\*_])([\*_])/g, '<strong>$2</strong>');
  // replace italic text: '*text*' -> '<i>text</i>'
  text = text.replace(/([\*_])(.*?)([\*_])/g, '<i>$2</i>');
  // replace links: '[text](url)' -> '<a href="url">text</a>'
  text = text.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>');
  // replace images: '![alt text](url)' -> '<img src="url" alt="alt text">'
  text = text.replace(/\!\[(.*?)\]\((.*?)\)/g, '<img src="$2" alt="$1">');
  // replace headers: # H1 -> <h1>H1</h1>
  text = text.replace(/\#{1} (.*?)/g, '<h1>$1</h1>');
  text = text.replace(/\#{2} (.*?)/g, '<h2>$1</h2>');
  text = text.replace(/\#{3} (.*?)/g, '<h3>$1</h3>');
  text = text.replace(/\#{4} (.*?)/g, '<h4>$1</h4>');
  text = text.replace(/\#{5} (.*?)/g, '<h5>$1</h5>');
  text = text.replace(/\#{6} (.*?)/g, '<h6>$1</h6>');
  // replace unordered lists: '- item' -> '<li>item</li>'
  text = text.replace(/^(-|\*) (.*?)/g, '<li>$2</li>');
  // replace ordered lists: '1. item' -> '<li>item</li>'
  text = text.replace(/^\d\. (.*?)/g, '<li>$1</li>');
  // replace code blocks: '```code```' -> '<pre><code>code</code></pre>'
  text = text.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
  // replace inline code: '`code`' -> '<code>code</code>'
  text = text.replace(/`(.*?)`/g, '<code>$1</code>');
  // replace blockquotes: '> quote' -> '<blockquote>quote</blockquote>'
  text = text.replace(/\>(.*?)/g, '<blockquote>$1</blockquote>');
  // replace horizontal rules: '---' -> '<hr>'
  text = text.replace(/\-\-\- /g, '<hr>');
  // replace strikethrough: '~text~' -> '<del>text</del>'
  text = text.replace(/~(.*?)~/g, '<del>$1</del>');
  return text;
}
function parseMarkup(text) {
  if (!text) return '';
  var escaped = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (navigator.userAgent.toLowerCase().includes('kindle')) return escaped;
  if (typeof marked === 'undefined' || typeof marked.parse !== 'function') {
    return typeof DOMPurify === 'undefined' ? escaped.trim() : DOMPurify.sanitize(escaped).trim();
  }
  return DOMPurify.sanitize(marked.parse(escaped)).trim();
}
var UNREADER_EMOJI_SHORTCODES = {
  smile: '😄',
  smiley: '😃',
  grin: '😁',
  joy: '😂',
  rofl: '🤣',
  sob: '😭',
  cry: '😢',
  disappointed: '😞',
  wink: '😉',
  blush: '😊',
  heart: '❤️',
  broken_heart: '💔',
  heart_eyes: '😍',
  thinking: '🤔',
  thinking_face: '🤔',
  sunglasses: '😎',
  neutral_face: '😐',
  shrug: '🤷',
  wave: '👋',
  clap: '👏',
  pray: '🙏',
  fire: '🔥',
  eyes: '👀',
  skull: '💀',
  tada: '🎉',
  rocket: '🚀',
  star: '⭐',
  thumbsup: '👍',
  '+1': '👍',
  thumbsdown: '👎',
  '-1': '👎',
  ok_hand: '👌',
  '100': '💯'
};
var twemojiLoadPromise = null;
var emojiPickerItems = null;
var emojiPickerPage = 0;
var emojiPickerPageSize = 60;
var emojiPickerRequest = null;
function renderTwemoji(root) {
  if (!root || !root.querySelectorAll) return;
  var walker = document.createTreeWalker(root, 4);
  var textNodes = [];
  var node;
  while (node = walker.nextNode()) {
    if (!/^(CODE|PRE|SCRIPT|STYLE|TEXTAREA)$/i.test(node.parentNode.tagName)) textNodes.push(node);
  }
  var shortcodePattern = /:([a-z0-9_+-]+):/gi;
  for (var i = 0; i < textNodes.length; i++) {
    var textNode = textNodes[i];
    var text = textNode.nodeValue;
    if (!shortcodePattern.test(text)) {
      shortcodePattern.lastIndex = 0;
      continue;
    }
    shortcodePattern.lastIndex = 0;
    var fragment = document.createDocumentFragment();
    var lastIndex = 0;
    var match;
    while (match = shortcodePattern.exec(text)) {
      var code = match[1].toLowerCase();
      var emoji = Object.prototype.hasOwnProperty.call(UNREADER_EMOJI_SHORTCODES, code) ? UNREADER_EMOJI_SHORTCODES[code] : '';
      if (!emoji) continue;
      fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      fragment.appendChild(document.createTextNode(emoji));
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
      textNode.parentNode.replaceChild(fragment, textNode);
    }
    shortcodePattern.lastIndex = 0;
  }
  function parse() {
    if (!window.twemoji) return;
    window.twemoji.parse(root, {
      base: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/',
      folder: '72x72',
      ext: '.png'
    });
  }
  if (window.twemoji) return parse();
  if (!twemojiLoadPromise) {
    twemojiLoadPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = '/twemoji/twemoji.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  twemojiLoadPromise.then(parse)["catch"](function () {});
}
function insertEmojiShortcode(input, shortcode) {
  if (!input) return;
  var start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
  var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
  var insertion = ':' + shortcode + ':';
  input.value = input.value.slice(0, start) + insertion + input.value.slice(end);
  var caret = start + insertion.length;
  if (input.setSelectionRange) input.setSelectionRange(caret, caret);
  input.focus();
}
function toggleEmojiPicker() {
  var picker = document.getElementById('emoji-modal');
  var toggle = document.getElementById('emoji-toggle');
  if (!picker) return;
  picker.hidden = false;
  if (toggle) toggle.setAttribute('aria-expanded', 'true');
  loadEmojiPickerData();
  var search = document.getElementById('emoji-search');
  if (search) search.focus();
}
function closeEmojiPicker() {
  var picker = document.getElementById('emoji-modal');
  if (picker) picker.hidden = true;
  var toggle = document.getElementById('emoji-toggle');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
  var input = document.getElementById('content');
  if (input) input.focus();
}

// Keyboard support for the picker: Esc closes, arrows walk the grid, Enter
// (native on the buttons) inserts. Worth it on a Kindle with a keyboard.
document.addEventListener('keydown', function (event) {
  var picker = document.getElementById('emoji-modal');
  if (!picker || picker.hidden) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeEmojiPicker();
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(event.key) === -1) return;
  var grid = document.getElementById('emoji-picker-grid');
  if (!grid) return;
  var choices = grid.querySelectorAll('.emoji-choice');
  if (!choices.length) return;
  var inSearch = document.activeElement === document.getElementById('emoji-search');
  if (inSearch && event.key !== 'ArrowDown') return;
  var current = Array.prototype.indexOf.call(choices, document.activeElement);
  event.preventDefault();
  if (current === -1) {
    choices[0].focus();
    return;
  }
  var step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' ? -6 : 6;
  var next = Math.max(0, Math.min(choices.length - 1, current + step));
  choices[next].focus();
  if (choices[next].scrollIntoView) choices[next].scrollIntoView({
    block: 'nearest'
  });
});
function loadEmojiPickerData() {
  if (emojiPickerItems) return renderEmojiPicker();
  if (emojiPickerRequest) return;
  emojiPickerRequest = new XMLHttpRequest();
  emojiPickerRequest.open('GET', '/data/emoji-picker-data.json', true);
  emojiPickerRequest.onreadystatechange = function () {
    if (emojiPickerRequest.readyState !== 4) return;
    var grid = document.getElementById('emoji-picker-grid');
    if (emojiPickerRequest.status < 200 || emojiPickerRequest.status >= 300) {
      if (grid) grid.textContent = 'Could not load the emoji list.';
      emojiPickerRequest = null;
      return;
    }
    try {
      emojiPickerItems = JSON.parse(emojiPickerRequest.responseText);
      populateEmojiCategories();
      renderEmojiPicker();
    } catch (error) {
      if (grid) grid.textContent = 'Could not read the emoji list.';
      emojiPickerRequest = null;
    }
  };
  emojiPickerRequest.send();
}
function populateEmojiCategories() {
  var select = document.getElementById('emoji-category');
  if (!select || select.options.length > 1) return;
  var groups = [];
  for (var i = 0; i < emojiPickerItems.length; i++) {
    if (groups.indexOf(emojiPickerItems[i].g) === -1) groups.push(emojiPickerItems[i].g);
  }
  for (var j = 0; j < groups.length; j++) {
    var option = document.createElement('option');
    option.value = groups[j];
    option.textContent = groups[j];
    select.appendChild(option);
  }
}
function renderEmojiPicker() {
  var grid = document.getElementById('emoji-picker-grid');
  var search = document.getElementById('emoji-search');
  var category = document.getElementById('emoji-category');
  var pageLabel = document.getElementById('emoji-page-label');
  if (!grid || !emojiPickerItems) return;
  var query = search ? search.value.toLowerCase().trim() : '';
  var group = category ? category.value : '';
  var filtered = [];
  for (var i = 0; i < emojiPickerItems.length; i++) {
    var item = emojiPickerItems[i];
    if ((!group || item.g === group) && (!query || item.n.indexOf(query) !== -1)) filtered.push(item);
  }
  var pages = Math.max(1, Math.ceil(filtered.length / emojiPickerPageSize));
  emojiPickerPage = Math.max(0, Math.min(emojiPickerPage, pages - 1));
  var start = emojiPickerPage * emojiPickerPageSize;
  grid.innerHTML = '';
  for (var j = start; j < Math.min(start + emojiPickerPageSize, filtered.length); j++) {
    var item = filtered[j];
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'paper-btn emoji-choice';
    button.setAttribute('aria-label', item.n);
    button.title = item.n;
    button.textContent = item.e;
    button.onclick = function (emoji) {
      return function () {
        insertEmojiUnicode(document.getElementById('content'), emoji);
        closeEmojiPicker();
      };
    }(item.e);
    grid.appendChild(button);
  }
  if (!filtered.length) grid.textContent = 'No matching emoji.';
  renderTwemoji(grid);
  var previous = document.getElementById('emoji-previous');
  var next = document.getElementById('emoji-next');
  if (previous) previous.disabled = emojiPickerPage === 0;
  if (next) next.disabled = emojiPickerPage >= pages - 1;
  if (pageLabel) pageLabel.textContent = filtered.length ? emojiPickerPage + 1 + ' / ' + pages + ' · ' + filtered.length + ' emoji' : '0 emoji';
}
function insertEmojiUnicode(input, emoji) {
  if (!input) return;
  var start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
  var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
  input.value = input.value.slice(0, start) + emoji + input.value.slice(end);
  var caret = start + emoji.length;
  if (input.setSelectionRange) input.setSelectionRange(caret, caret);
  input.focus();
}
function censor(text) {
  var curses = ['fuck', 'shit', 'bitch', 'pussy', 'dildo', 'dick', 'penis', 'vagina', 'tit', 'tits', 'cock', 'cunt', 'sex', 'porn', 'boob', 'pedo', 'pedophile', 'rape', 'molest', 'orgy', 'nigger', 'hitler', 'nazis'];
  for (var i = 0; i < curses.length; i++) {
    text = text.replace(new RegExp('\\b' + curses[i] + '\\b', 'gi'), '█'.repeat(curses[i].length));
  }
  return text;
}
function formatTimeToken(unixTimestamp) {
  if (!unixTimestamp) return 'MOMENTS AGO';
  var parsedNum = Number(unixTimestamp);
  if (isNaN(parsedNum)) return 'MOMENTS AGO';
  var d = new Date(parsedNum);
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Modal implementations
function createModalContainer() {
  var container = document.createElement('div');
  container.className = 'modal-overlay';
  document.body.appendChild(container);
  return container;
}
function unAlert(message) {
  return new Promise(function (resolve) {
    var container = createModalContainer();
    container.innerHTML = "\n      <div class=\"modal-content\">\n        <div class=\"modal-message\">".concat(message, "</div>\n        <div class=\"modal-buttons\">\n          <button class=\"modal-btn\" id=\"modal-ok\">OK</button>\n        </div>\n      </div>\n    ");
    container.querySelector('#modal-ok').onclick = function () {
      document.body.removeChild(container);
      resolve();
    };
  });
}
function unConfirm(message) {
  return new Promise(function (resolve) {
    var container = createModalContainer();
    container.innerHTML = "\n      <div class=\"modal-content\">\n        <div class=\"modal-message\">".concat(message, "</div>\n        <div class=\"modal-buttons\">\n          <button class=\"modal-btn\" id=\"modal-cancel\">CANCEL</button>\n          <button class=\"modal-btn\" id=\"modal-ok\">OK</button>\n        </div>\n      </div>\n    ");
    container.querySelector('#modal-ok').onclick = function () {
      document.body.removeChild(container);
      resolve(true);
    };
    container.querySelector('#modal-cancel').onclick = function () {
      document.body.removeChild(container);
      resolve(false);
    };
  });
}
function unPrompt(message) {
  var defaultValue = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : '';
  return new Promise(function (resolve) {
    var container = createModalContainer();
    container.innerHTML = "\n      <div class=\"modal-content\">\n        <div class=\"modal-message\">".concat(message, "</div>\n        <input type=\"text\" class=\"modal-input\" id=\"modal-input\" value=\"").concat(defaultValue, "\">\n        <div class=\"modal-buttons\">\n          <button class=\"modal-btn\" id=\"modal-cancel\">CANCEL</button>\n          <button class=\"modal-btn\" id=\"modal-ok\">OK</button>\n        </div>\n      </div>\n    ");
    var input = container.querySelector('#modal-input');
    input.focus();
    input.onkeydown = function (e) {
      if (e.key === 'Enter') container.querySelector('#modal-ok').click();
    };
    container.querySelector('#modal-ok').onclick = function () {
      var value = input.value;
      document.body.removeChild(container);
      resolve(value);
    };
    container.querySelector('#modal-cancel').onclick = function () {
      document.body.removeChild(container);
      resolve(null);
    };
  });
}
function formatTimeoutRemaining(ms) {
  var total = Math.max(0, Math.ceil(ms / 1000));
  var hours = Math.floor(total / 3600);
  var minutes = Math.floor(total % 3600 / 60);
  var seconds = total % 60;
  var mm = (minutes < 10 ? '0' : '') + minutes;
  var ss = (seconds < 10 ? '0' : '') + seconds;
  return hours ? hours + ':' + mm + ':' + ss : mm + ':' + ss;
}

// A timed-out user is disconnected until `timeout_until`. Showing the deadline
// counting down beats closing the socket and reloading into another kick: the
// overlay owns the screen, ticks every second, and reloads once when it ends.
function showTimeoutCountdown(timeoutUntil, reason) {
  var until = Number(timeoutUntil);
  if (!Number.isFinite(until) || until <= Date.now()) return false;
  var overlay = document.getElementById('unreader-timeout');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'unreader-timeout';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-label', 'Timed out');
    overlay.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--bg-color,#ffffff);color:var(--text-color,#000000);font-family:"Courier New",Courier,monospace;';
    var box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:440px;border:2px solid currentColor;padding:24px;text-align:center;box-sizing:border-box;';
    var title = document.createElement('div');
    title.textContent = 'TIMED OUT';
    title.style.cssText = 'font-size:22px;font-weight:900;letter-spacing:2px;margin-bottom:10px;';
    var why = document.createElement('p');
    why.id = 'unreader-timeout-reason';
    why.style.cssText = 'margin:0 0 16px;line-height:1.5;';
    why.textContent = reason || 'A moderator has timed you out.';
    var clock = document.createElement('div');
    clock.id = 'unreader-timeout-clock';
    clock.style.cssText = 'font-size:34px;font-weight:900;letter-spacing:3px;font-variant-numeric:tabular-nums;';
    var note = document.createElement('p');
    note.textContent = 'The page reopens when the timeout ends.';
    note.style.cssText = 'margin:16px 0 0;font-size:12px;line-height:1.5;';
    box.appendChild(title);
    box.appendChild(why);
    box.appendChild(clock);
    box.appendChild(note);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }
  var clock = document.getElementById('unreader-timeout-clock');
  var timer = null;
  function tick() {
    var left = until - Date.now();
    if (left <= 0) {
      if (timer) clearInterval(timer);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      window.location.reload();
      return;
    }
    clock.textContent = formatTimeoutRemaining(left);
  }
  tick();
  timer = setInterval(tick, 1000);
  return true;
}

// Global replacement of alert, confirm, prompt if needed
// But it's better to explicitly use unAlert, unConfirm, unPrompt
// and update calls to use await.
