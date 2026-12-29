/* Generated from neighbourhood-app.js with Babel preset-env for legacy Kobo WebKit. */
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, i, u = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { u = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: u = !1 }; }, e: function e(r) { a = !0, i = r; }, f: function f() { try { if (!u) { var r = _n["return"]; if (null != r && (r = r.call(_n), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (a) throw i; } } }; }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a["return"]) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
var token = localStorage.getItem('token');
var myUsername = localStorage.getItem('username');
var currentMode = 'neighborhood';
var currentTarget = '';
var socket = null;
var isRegisterMode = false;
var currentHistoryIndex = 0;
var openCommentSections = Object.create(null);
var modModeActive = false;
var userRoles = {
  role: {
    role: '',
    prefix: '',
    style: '',
    "class": ''
  },
  is_banned: false,
  timeout_until: 0,
  last_ip: null
};
function isAdminUser(roles) {
  return !!(roles && (roles.is_admin || roles.role && roles.role.role === 'admin'));
}
function isModeratorUser(roles) {
  return !!(roles && (roles.is_moderator || roles.role && roles.role.role === 'moderator'));
}
function log() {
  var _console;
  for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
    args[_key] = arguments[_key];
  }
  if (DO_LOGGING) (_console = console).log.apply(_console, ["[CLIENT]"].concat(args));
}
function parseMarkdownForKindle(text) {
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
  // replace headers: ## H2 -> <h2>H2</h2>
  text = text.replace(/\#{2} (.*?)/g, '<h2>$1</h2>');
  // replace headers: ### H3 -> <h3>H3</h3>
  text = text.replace(/\#{3} (.*?)/g, '<h3>H3</h3>');
  // replace headers: #### H4 -> <h4>H4</h4>
  text = text.replace(/\#{4} (.*?)/g, '<h4>H4</h4>');
  // replace headers: ##### H5 -> <h5>H5</h5>
  text = text.replace(/\#{5} (.*?)/g, '<h5>H5</h5>');
  // replace headers: ###### H6 -> <h6>H6</h6>
  text = text.replace(/\#{6} (.*?)/g, '<h6>H6</h6>');
  // replace unordered lists: '- item' -> '<li>item</li>'
  text = text.replace(/^(-|\*) (.*?)/g, '<li>$1</li>');
  // replace ordered lists: '1. item' -> '<li>item</li>'
  text = text.replace(/^\d\. (.*?)/g, '<li>$1</li>');
  // replace code blocks: '```code```' -> '<pre><code>code</code></pre>'
  text = text.replace(/```(.*?)```/g, '<pre><code>$1</code></pre>');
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
  if (navigator.userAgent.toLowerCase().includes('kindle')) {
    return DOMPurify.sanitize(escaped);
  }
  return DOMPurify.sanitize(marked.parse(escaped)).trim();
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
function toggleModMode() {
  modModeActive = !modModeActive;
  log('Mod mode toggle state:', modModeActive);
  var btn = document.getElementById('mod-mode-btn');
  btn.textContent = modModeActive ? 'MOD MODE: ACTIVE' : 'MOD MODE: OFF';
  btn.classList.toggle('mod-indicator-active', modModeActive);
  loadHistory();
}
document.getElementById('auth-toggle').onclick = function () {
  isRegisterMode = !isRegisterMode;
  log('Auth mode toggled. isRegisterMode:', isRegisterMode);
  document.getElementById('auth-title').textContent = isRegisterMode ? 'REGISTER' : 'LOGIN';
  this.textContent = isRegisterMode ? 'Already have an account? Login' : 'Need an account? Register';
};
document.getElementById('auth-submit-btn').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
  var username, password, url, xhr;
  return _regenerator().w(function (_context2) {
    while (1) switch (_context2.n) {
      case 0:
        username = document.getElementById('auth-user').value.trim();
        password = document.getElementById('auth-pass').value;
        if (!(!username || !password)) {
          _context2.n = 2;
          break;
        }
        _context2.n = 1;
        return unAlert('Fill in all log credentials.');
      case 1:
        return _context2.a(2, _context2.v);
      case 2:
        url = isRegisterMode ? '/api/register' : '/api/login';
        log('Auth submit. endpoint:', url, 'user:', username);
        xhr = new XMLHttpRequest();
        xhr.open('POST', BACKEND_URL + url, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.onreadystatechange = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee() {
          var data, errData, _t, _t2;
          return _regenerator().w(function (_context) {
            while (1) switch (_context.p = _context.n) {
              case 0:
                if (!(xhr.readyState === 4)) {
                  _context.n = 8;
                  break;
                }
                log('Auth XHR complete. status:', xhr.status);
                if (!(xhr.status === 200)) {
                  _context.n = 4;
                  break;
                }
                _context.p = 1;
                data = JSON.parse(xhr.responseText);
                localStorage.setItem('token', data.token);
                localStorage.setItem('username', data.username);
                token = data.token;
                myUsername = data.username;
                applySavedPreferences();
                initApp();
                _context.n = 3;
                break;
              case 2:
                _context.p = 2;
                _t = _context.v;
                log('Auth JSON parse error:', _t);
                _context.n = 3;
                return unAlert('Server returned an invalid packet signature.');
              case 3:
                _context.n = 8;
                break;
              case 4:
                log('Auth failed. buffer:', xhr.responseText);
                _context.p = 5;
                errData = JSON.parse(xhr.responseText);
                _context.n = 6;
                return unAlert('Server error: ' + (errData.error || 'Access Denied'));
              case 6:
                _context.n = 8;
                break;
              case 7:
                _context.p = 7;
                _t2 = _context.v;
                _context.n = 8;
                return unAlert('Structural connection failure.');
              case 8:
                return _context.a(2);
            }
          }, _callee, null, [[5, 7], [1, 2]]);
        }));
        xhr.send(JSON.stringify({
          username: username,
          password: password
        }));
      case 3:
        return _context2.a(2);
    }
  }, _callee2);
}));
function initApp() {
  log('Booting application logic layers.');
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('user-display').textContent = '@' + myUsername;
  if (socket) {
    try {
      socket.close();
    } catch (e) {}
  }
  log('Opening WS link:', WS_URL);
  socket = new WebSocket(WS_URL);
  socket.onopen = function () {
    log('WS Link connected. Authenticating...');
    socket.send(JSON.stringify({
      type: 'auth',
      token: token
    }));
  };
  socket.onmessage = /*#__PURE__*/function () {
    var _ref3 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3(event) {
      var data, scrShareWindow, scrShareDisplay;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.n) {
          case 0:
            data = JSON.parse(event.data);
            log('Incoming packet:', data.type);
            if (!(data.type === 'terminated')) {
              _context3.n = 3;
              break;
            }
            if (!showTimeoutCountdown(data.timeout_until, data.reason)) {
              _context3.n = 1;
              break;
            }
            return _context3.a(2);
          case 1:
            _context3.n = 2;
            return unAlert(data.reason || "Session expired.");
          case 2:
            return _context3.a(2);
          case 3:
            if (!(data.type === 'auth_success')) {
              _context3.n = 4;
              break;
            }
            if (data.userRoles.role.role && isAdminUser(data.userRoles)) {
              show('#kick-all-btn');
            }
            socket.send(JSON.stringify({
              type: 'switch_context',
              mode: 'neighborhood',
              target: ''
            }));
            return _context3.a(2);
          case 4:
            if (!(data.type === 'error_alert')) {
              _context3.n = 6;
              break;
            }
            _context3.n = 5;
            return unAlert(data.message);
          case 5:
            return _context3.a(2);
          case 6:
            if (!(data.type === 'live_neighborhood_post')) {
              _context3.n = 7;
              break;
            }
            if (currentMode === 'neighborhood' && currentHistoryIndex === 0) appendNeighborhoodPost(data.message, true);
            return _context3.a(2);
          case 7:
            if (!(data.type === 'refresh_feed')) {
              _context3.n = 8;
              break;
            }
            log('Broadcast: refresh_feed received.');
            loadHistory();
            return _context3.a(2);
          case 8:
            if (!(data.type === 'roster_update')) {
              _context3.n = 9;
              break;
            }
            renderUserRoster(data.users);
            return _context3.a(2);
          case 9:
            if (!(data.type === 'topics_update')) {
              _context3.n = 10;
              break;
            }
            if (data.user_roles) {
              userRoles = data.user_roles;
              log('Roles updated:', userRoles);
              if (isAdminUser(userRoles) || isModeratorUser(userRoles)) {
                document.querySelector('#mod-toggle-container').style.display = 'flex';
                localStorage.setItem('unreader-rank', 'mod');
              } else {
                localStorage.setItem('unreader-rank', 'user');
              }
            }
            return _context3.a(2);
          case 10:
            scrShareWindow = document.querySelector('#scrshare-screen div');
            scrShareDisplay = document.querySelector('#scrshare-screen img');
            if (!(data.type === 'scrshare_frame')) {
              _context3.n = 11;
              break;
            }
            document.querySelector('#scrshare-screen').style = '';
            scrShareDisplay.src = data.frame;
            scrShareDisplay.alt = 'Screen shared by ' + data.sender;
            scrShareWindow.style = 'aspect-ratio:' + scrShareDisplay.clientWidth + '/' + scrShareDisplay.clientHeight + ';';
            _context3.n = 12;
            break;
          case 11:
            if (!(data.type === 'scrshare_error')) {
              _context3.n = 12;
              break;
            }
            stopStream();
            _context3.n = 12;
            return unAlert(data.error);
          case 12:
            if (currentHistoryIndex === 0) loadHistory();
          case 13:
            return _context3.a(2);
        }
      }, _callee3);
    }));
    return function (_x) {
      return _ref3.apply(this, arguments);
    };
  }();
  loadHistory();
}
var onlineUsers = [];
function renderUserRoster(userList) {
  onlineUsers = userList;
  var container = document.getElementById('roster-list');
  container.innerHTML = '';
  var sysDiv = document.createElement('div');
  sysDiv.className = 'roster-user';
  sysDiv.style.display = 'flex';
  sysDiv.style.justifyContent = 'space-between';
  sysDiv.style.alignItems = 'center';
  var sysSpan = document.createElement('span');
  sysSpan.className = 'roster-name';
  sysSpan.textContent = 'system (Global)';
  sysSpan.onclick = function () {
    openProfileModal('system');
  };
  sysDiv.appendChild(sysSpan);
  container.appendChild(sysDiv);
  var _loop = function _loop() {
      u = userList[i];
      if (u.username === 'system') return 1; // continue
      log('Received user', u);
      div = document.createElement('div');
      div.className = 'roster-user';
      div.style.display = 'flex';
      div.style.justifyContent = 'space-between';
      div.style.alignItems = 'center';
      span = document.createElement('span');
      span.className = 'roster-name';
      un = document.createElement('a');
      un.textContent = u.username;
      context = document.createElement('a');
      context.style = 'padding-left:5px;';
      context.textContent = u.screensharing ? '(LIVE)' : u.mode === 'public' ? '(Global)' : u.mode === 'dm' ? '(DM @' + u.target + ')' : u.mode === 'topic' ? '(Topics)' : u.mode === 'rekindle' ? '(reKindle)' : u.mode === 'readium' ? '(Readium!)' : '(Neighborhood)';
      span.appendChild(un);
      span.appendChild(context);
      (function (user) {
        un.onclick = function () {
          openProfileModal(user.username);
        };
      })(u);
      (function (user) {
        context.onclick = function () {
          if (user.screensharing) watchStream(user.username);
          // else if (user.mode === "public") document.location.href = '/chat/chat.html'
          // else if (user.mode === "dm") document.location.href = '/chat/chat.html?dm=' + user.target
          else if (user.mode === 'topic') document.location.href = '/topics/topics.html';else if (user.mode === 'rekindle') document.location.href = '/rekindle/rekindle.html';else if (user.mode === 'readium') document.location.href = '/readium/readium.html';else document.location.href = '/roles/neighbourhood.html';
        };
      })(u);
      div.appendChild(span);
      log('Showing online user: ' + u.username + (u.mode === 'public' ? ' (Global)' : u.mode === 'dm' ? ' (DM @' + u.target + ')' : u.mode === 'topic' ? ' (Topics)' : u.mode === 'rekindle' ? ' (ReKindle)' : u.mode === 'readium' ? ' (Readium!)' : ' (Neighborhood)') + ' who ' + (userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles)) && u.username !== myUsername ? 'can' : 'cannot') + ' be kicked. They are live: ' + u.screensharing);
      if (u.username !== myUsername && userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles) && !isAdminUser(userRoles))) {
        var username = u.username;
        kick = document.createElement('button');
        kick.className = 'paper-btn';
        kick.textContent = 'KICK';
        kick.onclick = function () {
          kickUser(username);
        };
        div.appendChild(kick);
      }
      container.appendChild(div);
    },
    u,
    div,
    span,
    un,
    context,
    kick;
  for (var i = 0; i < userList.length; i++) {
    if (_loop()) continue;
  }
}
function watchStream(username) {
  screenShareReceivingInterval = setInterval(function () {
    socket.send(JSON.stringify({
      type: 'scrshare_receive',
      sender: username
    }));
  }, 1000);
}
function stopStream() {
  clearInterval(screenShareReceivingInterval);
  document.querySelector('#scrshare-screen').style = 'display:none;';
}
function appendNeighborhoodPost(data, newestFirst) {
  log('APPEND_POST entry details:', JSON.stringify(data));
  var chatWrapper = document.getElementById('chat-scroll-wrapper');
  var box = document.createElement('div');
  box.className = 'nb-post-box';
  box.id = 'nb-post-' + data.id;
  if (data.is_deleted) {
    box.innerHTML = '<em>[POST RECORD PURGED]</em>';
  } else {
    var timeStr = formatTimeToken(data.timestamp);
    var effectiveUsername = data.username || data.sender || 'UNKNOWN_NODE';
    var postRole = data.role || {};
    var nameDisplay = DOMPurify.sanitize((postRole.prefix || '') + ' @' + effectiveUsername).trim();
    box.innerHTML = '<div class="nb-header" style="cursor:pointer;">' + nameDisplay + ' • ' + timeStr + '</div>' + '<div class="nb-title"></div>' + '<div class="message-text" style="font-size:13px; margin-bottom:10px;"></div>' + '<button class="paper-btn" onclick="toggleCommentsSection(' + data.id + ')">Comments</button>' + '<div class="comment-area" id="comment-area-for-' + data.id + '" data-post-id="' + data.id + '" style="display:' + (openCommentSections[data.id] ? 'block' : 'none') + ';">' + '<div class="comment-list"></div>' + '<div style="margin-top:6px; display:flex;">' + '<input type="text" class="paper-input" placeholder="Write response..." id="input-comment-for-' + data.id + '" style="flex-grow:1; margin-right: 6px;"> ' + '<button class="paper-btn" onclick="submitComment(' + data.id + ')">REPLY</button>' + '</div>' + '</div>';
    box.querySelector('.nb-header').onclick = function () {
      openProfileModal(effectiveUsername);
    };
    box.querySelector('.nb-header').prepend(createProfilePicture(data.image_data));
    box.querySelector('.nb-title').innerHTML = censor(parseMarkup(data.title));
    box.querySelector('.message-text').innerHTML = censor(parseMarkup(data.content));
    var cList = box.querySelector('.comment-list');
    if (data.comments && data.comments.length > 0) {
      for (var i = 0; i < data.comments.length; i++) {
        var c = data.comments[i];
        // log('Appending comment ' + JSON.stringify(c) + '...');
        var cDiv = document.createElement('div');
        cDiv.className = 'comment-item';
        if (c.is_deleted) {
          cDiv.innerHTML = '<em>[Comment Purged]</em>';
        } else {
          var cEffectiveUsername = c.username || c.sender || 'UNKNOWN_NODE';
          var commentRole = c.role || {};
          var cName = DOMPurify.sanitize((commentRole.prefix || '') + '@' + cEffectiveUsername);
          cDiv.innerHTML = '<strong style="cursor:pointer;">' + cName + '</strong>: <span class="c-txt"></span>';
          cDiv.querySelector('strong').prepend(createProfilePicture(c.image_data));
          (function (u) {
            cDiv.querySelector('strong').onclick = function () {
              openProfileModal(u);
            };
          })(cEffectiveUsername);
          cDiv.querySelector('.c-txt').innerHTML = censor(parseMarkup(c.content));
          if (cEffectiveUsername === myUsername || isAdminUser(userRoles) || isModeratorUser(userRoles)) {
            var cDel = document.createElement('button');
            cDel.style = 'float:right; font-size:8px; font-family:monospace; cursor:pointer; background:white; border:1px solid black;';
            cDel.textContent = 'X';
            (function (cid) {
              cDel.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
                var r, _t3;
                return _regenerator().w(function (_context4) {
                  while (1) switch (_context4.n) {
                    case 0:
                      if (!isAdminUser(userRoles)) {
                        _context4.n = 1;
                        break;
                      }
                      _t3 = "Admin doesn't need any reasons";
                      _context4.n = 3;
                      break;
                    case 1:
                      _context4.n = 2;
                      return unPrompt('Reason for purge?');
                    case 2:
                      _t3 = _context4.v;
                    case 3:
                      r = _t3;
                      if (r !== null) {
                        log('Mod Action: Purge Comment id:', cid);
                        socket.send(JSON.stringify({
                          type: 'mod_delete',
                          id: cid,
                          channel: 'neighborhood_comment',
                          reason: r
                        }));
                      }
                    case 4:
                      return _context4.a(2);
                  }
                }, _callee4);
              }));
            })(c.id);
            cDiv.appendChild(cDel);
          }
        }
        cList.appendChild(cDiv);
      }
    }
  }
  injectModTray(box, data, false);
  if (newestFirst && chatWrapper.firstChild) chatWrapper.insertBefore(box, chatWrapper.firstChild);else chatWrapper.appendChild(box);
}
function toggleCommentsSection(postId) {
  var target = document.getElementById('comment-area-for-' + postId);
  var isOpen = target.style.display !== 'block';
  target.style.display = isOpen ? 'block' : 'none';
  openCommentSections[postId] = isOpen;
}
function submitComment(postId) {
  var inp = document.getElementById('input-comment-for-' + postId);
  var text = inp.value.trim();
  if (!text) return;
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    unAlert('Not connected to the server. Your comment was not sent.');
    return;
  }
  log('Broadcasting neighborhood comment packet.');
  socket.send(JSON.stringify({
    type: 'neighborhood_comment',
    post_id: postId,
    content: text
  }));
  inp.value = '';
}
function injectModTray(targetNode, data, isMe) {
  if (!(isAdminUser(userRoles) || isModeratorUser(userRoles)) || !modModeActive || data.id === -1) return;
  var trayDiv = document.createElement('div');
  trayDiv.className = 'mod-action-tray';
  trayDiv.style["float"] = isMe ? 'right' : 'left';
  trayDiv.style.clear = 'both';
  if (!data.is_deleted) {
    var dBtn = document.createElement('button');
    dBtn.className = 'mod-tray-btn';
    dBtn.textContent = 'PURGE';
    dBtn.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
      var r, _t4;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.n) {
          case 0:
            if (!isAdminUser(userRoles)) {
              _context5.n = 1;
              break;
            }
            _t4 = "Admin doesn't need any reasons";
            _context5.n = 3;
            break;
          case 1:
            _context5.n = 2;
            return unPrompt('Reason for purge?');
          case 2:
            _t4 = _context5.v;
          case 3:
            r = _t4;
            if (r !== null) sendModAction('mod_delete', data.id, r);
          case 4:
            return _context5.a(2);
        }
      }, _callee5);
    }));
    trayDiv.appendChild(dBtn);
  } else {
    if (userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles) && data.deleted_by === myUsername)) {
      var rBtn = document.createElement('button');
      rBtn.className = 'mod-tray-btn';
      rBtn.textContent = 'RESTORE';
      rBtn.onclick = function () {
        log('Sending restore packet for id:', data.id);
        sendModAction('mod_restore', data.id);
      };
      trayDiv.appendChild(rBtn);
    }
  }
  targetNode.appendChild(trayDiv);
}
function sendModAction(type, id, reason) {
  log('Dispatching moderator action packet:', type);
  socket.send(JSON.stringify({
    type: type,
    id: id,
    channel: currentMode,
    reason: reason
  }));
}
function kickUser(_x2) {
  return _kickUser.apply(this, arguments);
}
function _kickUser() {
  _kickUser = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9(username) {
    var reason, payload, _t5;
    return _regenerator().w(function (_context9) {
      while (1) switch (_context9.n) {
        case 0:
          if (!(!socket || socket.readyState !== WebSocket.OPEN)) {
            _context9.n = 2;
            break;
          }
          _context9.n = 1;
          return unAlert('Socket offline.');
        case 1:
          return _context9.a(2, _context9.v);
        case 2:
          if (!isAdminUser(userRoles)) {
            _context9.n = 3;
            break;
          }
          _t5 = "Admin doesn't need any reasons";
          _context9.n = 5;
          break;
        case 3:
          _context9.n = 4;
          return unPrompt('Reason for kick?');
        case 4:
          _t5 = _context9.v;
        case 5:
          reason = _t5;
          if (!(!isAdminUser(userRoles) && !reason)) {
            _context9.n = 6;
            break;
          }
          return _context9.a(2);
        case 6:
          payload = {
            type: 'mod_kick',
            target: username,
            reason: reason
          };
          log('Sending mod_kick packet for:', username, payload);
          socket.send(JSON.stringify(payload));
        case 7:
          return _context9.a(2);
      }
    }, _callee9);
  }));
  return _kickUser.apply(this, arguments);
}
function kickAllUsers() {
  var _iterator = _createForOfIteratorHelper(onlineUsers),
    _step;
  try {
    for (_iterator.s(); !(_step = _iterator.n()).done;) {
      var user = _step.value;
      var username = user.username;
      if (username === myUsername || user.userRoles.role.role && isAdminUser(user.userRoles)) continue;
      kickUser(username);
    }
  } catch (err) {
    _iterator.e(err);
  } finally {
    _iterator.f();
  }
}
function jumpPage(val) {
  currentHistoryIndex = Math.max(0, currentHistoryIndex + val);
  loadHistory();
}
function loadHistory() {
  log('Refreshing neighborhood data view. space:', currentMode, 'index:', currentHistoryIndex);
  var wrapper = document.getElementById('chat-scroll-wrapper');
  openCommentSections = Object.create(null);
  var expandedSections = wrapper.querySelectorAll('.comment-area');
  for (var i = 0; i < expandedSections.length; i++) {
    if (expandedSections[i].style.display === 'block') {
      openCommentSections[expandedSections[i].getAttribute('data-post-id')] = true;
    }
  }
  wrapper.innerHTML = '';
  var xhr = new XMLHttpRequest();
  var endpoint = '/neighborhood-history?index=';
  xhr.open('GET', BACKEND_URL + endpoint + currentHistoryIndex, true);
  if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4 && xhr.status === 200) {
      log('History stream synced.');
      var data = JSON.parse(xhr.responseText);
      document.getElementById('page-display-index').textContent = 'PAGE: ' + currentHistoryIndex;
      for (var i = 0; i < data.length; i++) {
        appendNeighborhoodPost(data[i]);
      }
    }
  };
  xhr.send();
}
function sendMessage() {
  return _sendMessage.apply(this, arguments);
}
function _sendMessage() {
  _sendMessage = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
    var input, text, tInput, titleText;
    return _regenerator().w(function (_context0) {
      while (1) switch (_context0.n) {
        case 0:
          input = document.getElementById('content');
          text = input.value.trim();
          if (!(!text || !socket || socket.readyState !== WebSocket.OPEN)) {
            _context0.n = 1;
            break;
          }
          return _context0.a(2);
        case 1:
          tInput = document.getElementById('nb-title-input');
          titleText = tInput.value.trim();
          if (titleText) {
            _context0.n = 3;
            break;
          }
          _context0.n = 2;
          return unAlert('Enter a post heading title.');
        case 2:
          return _context0.a(2, _context0.v);
        case 3:
          socket.send(JSON.stringify({
            type: 'neighborhood_post',
            title: titleText,
            content: text
          }));
          tInput.value = '';
          input.value = '';
        case 4:
          return _context0.a(2);
      }
    }, _callee0);
  }));
  return _sendMessage.apply(this, arguments);
}
document.getElementById('send').onclick = sendMessage;
document.getElementById('content').onkeydown = function (e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
};
document.getElementById('content').oninput = function () {
  this.style.height = 'auto';
  this.style.height = this.scrollHeight + 'px';
};
function openProfileModal(targetUser) {
  log('Pulling profile metadata for:', targetUser);
  var xhr = new XMLHttpRequest();
  xhr.open('GET', BACKEND_URL + '/api/profile/' + encodeURIComponent(targetUser), true);
  xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4 && xhr.status === 200) {
      var p = JSON.parse(xhr.responseText);
      showProfileInModal(p);
    }
  };
  xhr.send();
}
function setProfileAvatarType(type) {
  document.getElementById('edit-avatar').style.display = type === 'emoji' ? '' : 'none';
  document.getElementById('edit-picture-editor').style.display = type === 'picture' ? '' : 'none';
}
function showProfileInModal(p) {
  log('Profile modal view active.');
  var overlay = document.getElementById('modal-overlay');
  overlay.style.top = (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) + 'px';
  if (!p) {
    show('#modal-overlay');
    return;
  }
  document.getElementById('info-display-name').textContent = p.display_name || p.username;
  document.getElementById('info-handle').textContent = '@' + p.username;
  document.getElementById('info-location').textContent = p.location || 'Not set';
  document.getElementById('info-karma').textContent = p.karma == null ? '0' : p.karma;
  document.getElementById('info-bio').textContent = p.bio || 'No bio yet.';
  showProfilePicture(p.image_data, p.avatar_emoji);

  var presence = p.username === 'system' ? 'SYSTEM ACCOUNT' : 'OFFLINE';
  for (var presenceIndex = 0; presenceIndex < onlineUsers.length; presenceIndex++) {
    if (String(onlineUsers[presenceIndex].username).toLowerCase() !== String(p.username).toLowerCase()) continue;
    var onlineUser = onlineUsers[presenceIndex];
    var modeNames = { public: 'GLOBAL CHAT', dm: 'DIRECT MESSAGE', group: 'GROUP CHAT', topic: 'TOPICS', neighborhood: 'NEIGHBOURHOOD', discord: 'UN-CORD', rekindle: 'REKINDLE', readium: 'READIUM' };
    presence = onlineUser.screensharing ? 'ONLINE · LIVE SCREEN' : 'ONLINE · ' + (modeNames[onlineUser.mode] || 'ACTIVE');
    break;
  }
  document.getElementById('info-presence').textContent = presence;
  var tags = document.getElementById('info-tags');
  tags.innerHTML = '';
  function addProfileTag(label) {
    var tag = document.createElement('span');
    tag.className = 'profile-tag';
    tag.textContent = label;
    tags.appendChild(tag);
  }
  if (p.is_admin) addProfileTag('administrator');
  else if (p.is_moderator) addProfileTag('moderator');
  var xpRow = document.getElementById('info-xp-row');
  if (p.username === myUsername && p.xp != null) {
    xpRow.style.display = '';
    document.getElementById('info-xp').textContent = p.xp;
    document.getElementById('info-xp-locked').textContent = p.xp_locked > 0 ? '(' + p.xp_locked + ' starter XP, not sendable)' : '';
  } else xpRow.style.display = 'none';
  var badgeText = p.display_badge || (p.badges && p.badges.length ? p.badges.join(' ') : '');
  document.getElementById('info-badges-row').style.display = badgeText ? '' : 'none';
  document.getElementById('info-badges').textContent = badgeText;
  var isSelf = p.username === myUsername;
  document.getElementById('info-dm-btn').onclick = function () {
    closeInfoModal();
    switchChannel('dm', p.username);
  };
  if (isSelf) {
    document.querySelector('#info-edit-controls').style.display = 'flex';
    hide('#info-dm-btn');
    document.getElementById('edit-avatar').value = p.avatar_emoji;
    document.getElementById('edit-location').value = p.location;
    document.getElementById('edit-bio').value = p.bio;
    setupProfilePictureEditor(p.image_data);
    document.getElementById('edit-avatar-type').value = p.image_data ? 'picture' : 'emoji';
    setProfileAvatarType(document.getElementById('edit-avatar-type').value);
    document.getElementById('change-pass-current').value = '';
    document.getElementById('change-pass-new').value = '';
  } else {
    document.querySelector('#info-edit-controls').style.display = 'none';
    show('#info-dm-btn');
  }
  if (userRoles.is_admin) {
    show('#admin-controls');
    show('#admin-ban-btn');
    show('#admin-pardon-btn');
    show('#admin-timeout-btn');
    document.getElementById('admin-ban-btn').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.n) {
          case 0:
            _context6.n = 1;
            return unConfirm('Ban ' + p.username + '?');
          case 1:
            if (!_context6.v) {
              _context6.n = 2;
              break;
            }
            socket.send(JSON.stringify({
              type: 'mod_ban',
              target: p.username,
              reason: document.getElementById('admin-action-note').value.trim()
            }));
          case 2:
            return _context6.a(2);
        }
      }, _callee6);
    }));
    document.getElementById('admin-pardon-btn').onclick = function () {
      socket.send(JSON.stringify({
        type: 'mod_pardon',
        target: p.username
      }));
    };
    document.getElementById('admin-timeout-btn').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
      var dur, r;
      return _regenerator().w(function (_context7) {
        while (1) switch (_context7.n) {
          case 0:
            dur = document.getElementById('admin-timeout-dur').value;
            r = document.getElementById('admin-action-note').value.trim();
            if (!(!r && !isAdminUser(userRoles))) {
              _context7.n = 2;
              break;
            }
            _context7.n = 1;
            return unAlert('Moderators must provide a timeout note.');
          case 1:
            return _context7.a(2, _context7.v);
          case 2:
            socket.send(JSON.stringify({
              type: 'mod_timeout',
              target: p.username,
              duration: dur,
              reason: r || undefined
            }));
          case 3:
            return _context7.a(2);
        }
      }, _callee7);
    }));
  } else if (userRoles.role.role && isModeratorUser(userRoles) && !isSelf) {
    show('#admin-controls');
    hide('#admin-ban-btn');
    hide('#admin-pardon-btn');
    show('#admin-timeout-btn');
    document.getElementById('admin-timeout-btn').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8() {
      var dur, r;
      return _regenerator().w(function (_context8) {
        while (1) switch (_context8.n) {
          case 0:
            dur = document.getElementById('admin-timeout-dur').value;
            r = document.getElementById('admin-action-note').value.trim();
            if (r) {
              _context8.n = 2;
              break;
            }
            _context8.n = 1;
            return unAlert('Moderators must provide a timeout note.');
          case 1:
            return _context8.a(2, _context8.v);
          case 2:
            socket.send(JSON.stringify({
              type: 'mod_timeout',
              target: p.username,
              duration: dur,
              reason: r
            }));
          case 3:
            return _context8.a(2);
        }
      }, _callee8);
    }));
  } else {
    hide('#admin-controls');
  }
  if (isSelf || p.is_admin) {
    hide('#admin-ban-btn');
    hide('#admin-timeout-btn');
  }
  show('#modal-overlay');
}
function closeInfoModal() {
  hide('#modal-overlay');
}
function saveProfileChanges() {
  var av = document.getElementById('edit-avatar').value.trim();
  var avatarType = document.getElementById('edit-avatar-type').value;
  var loc = document.getElementById('edit-location').value.trim();
  var bio = document.getElementById('edit-bio').value.trim();
  var imageData = avatarType === 'picture' ? getProfilePictureBase64() : '';
  if (avatarType === 'picture' && !imageData) return unAlert('Draw or import a picture before saving.');
  log('Sending profile update packet.');
  var xhr = new XMLHttpRequest();
  xhr.open('POST', BACKEND_URL + '/api/profile', true);
  xhr.setRequestHeader('Content-Type', 'application/json');
  xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4 && xhr.status === 200) {
      closeInfoModal();
      openProfileModal(myUsername);
    }
  };
  xhr.send(JSON.stringify({
    bio: bio,
    location: loc,
    avatar_emoji: av,
    avatar_type: avatarType,
    image_data: imageData
  }));
}
function submitPasswordChange() {
  return _submitPasswordChange.apply(this, arguments);
}
function _submitPasswordChange() {
  _submitPasswordChange = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee10() {
    var currentPass, newPass, xhr;
    return _regenerator().w(function (_context10) {
      while (1) switch (_context10.n) {
        case 0:
          currentPass = document.getElementById('change-pass-current').value;
          newPass = document.getElementById('change-pass-new').value;
          if (!(!currentPass || !newPass)) {
            _context10.n = 2;
            break;
          }
          _context10.n = 1;
          return unAlert('Please fill out both password fields.');
        case 1:
          return _context10.a(2, _context10.v);
        case 2:
          log('Sending security parameter update packet.');
          xhr = new XMLHttpRequest();
          xhr.open('POST', BACKEND_URL + '/api/change-password', true);
          xhr.setRequestHeader('Content-Type', 'application/json');
          xhr.setRequestHeader('Authorization', 'Bearer ' + token);
          xhr.onreadystatechange = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1() {
            var res;
            return _regenerator().w(function (_context1) {
              while (1) switch (_context1.n) {
                case 0:
                  if (!(xhr.readyState === 4)) {
                    _context1.n = 2;
                    break;
                  }
                  res = JSON.parse(xhr.responseText);
                  if (!(xhr.status === 200 && res.success)) {
                    _context1.n = 1;
                    break;
                  }
                  localStorage.setItem("token", res.token);
                  token = res.token;
                  window.location.reload();
                  return _context1.a(2);
                case 1:
                  _context1.n = 2;
                  return unAlert(res.error || 'Failed to update password.');
                case 2:
                  return _context1.a(2);
              }
            }, _callee1);
          }));
          xhr.send(JSON.stringify({
            currentPassword: currentPass,
            newPassword: newPass
          }));
        case 3:
          return _context10.a(2);
      }
    }, _callee10);
  }));
  return _submitPasswordChange.apply(this, arguments);
}
if (token && myUsername) {
  initApp();
}
