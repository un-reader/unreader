/* Generated from discord-app.js with Babel preset-env for legacy Kobo WebKit. */
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, i, u = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { u = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: u = !1 }; }, e: function e(r) { a = !0, i = r; }, f: function f() { try { if (!u) { var r = _n["return"]; if (null != r && (r = r.call(_n), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (a) throw i; } } }; }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a["return"]) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
var token = localStorage.getItem("token");
var myUsername = localStorage.getItem("username");
var unreadDMs = [];
var currentMode = "discord";
var currentTarget = "general";
var socket = null;
var isRegisterMode = false;
var currentHistoryIndex = 0;
var modModeActive = false;
var replyTarget = null;
var messageAckWaiters = Object.create(null);
var messageAckSequence = 0;
var discordProfilePictures = Object.create(null);
var discordUpscaledProfilePictures = Object.create(null);
function upscaleDiscordProfilePicture(imageData, callback) {
  var sourceUrl = profilePictureDataUrl(imageData);
  if (!sourceUrl) {
    if (callback) callback('');
    return;
  }
  if (discordUpscaledProfilePictures[sourceUrl]) {
    if (callback) callback(discordUpscaledProfilePictures[sourceUrl]);
    return;
  }
  var source = new Image();
  source.onload = function () {
    var canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    var context = canvas.getContext('2d');
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0, 1024, 1024);
    var url = canvas.toDataURL('image/png');
    discordUpscaledProfilePictures[sourceUrl] = url;
    if (callback) callback(url);
  };
  source.src = sourceUrl;
}
// shortcut: suggestions cover users in the latest five messages and live chat; add guild search if broader lookup is needed.
var knownDiscordUsers = Object.create(null);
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
document.getElementById("auth-toggle").onclick = function () {
  isRegisterMode = !isRegisterMode;
  log("Auth mode toggled. isRegisterMode:", isRegisterMode);
  document.getElementById("auth-title").textContent = isRegisterMode ? "REGISTER" : "LOGIN";
  this.textContent = isRegisterMode ? "Already have an account? Login" : "Need an account? Register";
};
document.getElementById("auth-submit-btn").onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
  var username, password, url, xhr;
  return _regenerator().w(function (_context2) {
    while (1) switch (_context2.n) {
      case 0:
        username = document.getElementById("auth-user").value.trim();
        password = document.getElementById("auth-pass").value;
        if (!(!username || !password)) {
          _context2.n = 2;
          break;
        }
        _context2.n = 1;
        return unAlert("Fill in all log credentials.");
      case 1:
        return _context2.a(2, _context2.v);
      case 2:
        url = isRegisterMode ? "/api/register" : "/api/login";
        log("Auth submit. endpoint:", url, "user:", username);
        xhr = new XMLHttpRequest();
        xhr.open("POST", BACKEND_URL + url, true);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.onreadystatechange = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee() {
          var data, errData, _t, _t2;
          return _regenerator().w(function (_context) {
            while (1) switch (_context.p = _context.n) {
              case 0:
                if (!(xhr.readyState === 4)) {
                  _context.n = 8;
                  break;
                }
                log("Auth XHR complete. status:", xhr.status);
                if (!(xhr.status === 200)) {
                  _context.n = 4;
                  break;
                }
                _context.p = 1;
                data = JSON.parse(xhr.responseText);
                localStorage.setItem("token", data.token);
                localStorage.setItem("username", data.username);
                token = data.token;
                myUsername = data.username;
                applySavedPreferences();
                initApp(false);
                _context.n = 3;
                break;
              case 2:
                _context.p = 2;
                _t = _context.v;
                log("Auth JSON parse error:", _t);
                _context.n = 3;
                return unAlert("Server returned an invalid packet signature.");
              case 3:
                _context.n = 8;
                break;
              case 4:
                log("Auth failed. buffer:", xhr.responseText);
                _context.p = 5;
                errData = JSON.parse(xhr.responseText);
                _context.n = 6;
                return unAlert("Server error: " + (errData.error || "Access Denied"));
              case 6:
                _context.n = 8;
                break;
              case 7:
                _context.p = 7;
                _t2 = _context.v;
                _context.n = 8;
                return unAlert("Structural connection failure.");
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
function initApp(secondTry) {
  log("Booting application logic layers.");
  document.getElementById("auth-screen").style.display = "none";
  document.getElementById("user-display").textContent = "@" + myUsername;
  if (socket) {
    try {
      socket.close();
    } catch (e) {}
  }
  log("Opening WS link:", WS_URL);
  socket = new WebSocket(WS_URL);
  socket.onopen = function () {
    log("WS Link connected. Authenticating...");
    socket.send(JSON.stringify({
      type: "auth",
      token: token
    }));
  };
  var scrShareWindow = document.querySelector('#scrshare-screen div');
  var scrShareDisplay = document.querySelector('#scrshare-screen img');
  scrShareDisplay.onload = function () {
    fitDiscordSharedScreen(scrShareWindow, scrShareDisplay);
  };
  socket.onmessage = /*#__PURE__*/function () {
    var _ref3 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3(event) {
      var data;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.n) {
          case 0:
            data = JSON.parse(event.data);
            log("Incoming packet:", data.type);
            if (!(data.type === "terminated")) {
              _context3.n = 2;
              break;
            }
            _context3.n = 1;
            return unAlert(data.reason || "Session expired.");
          case 1:
            localStorage.clear();
            window.location.reload();
            return _context3.a(2);
          case 2:
            if (!(data.type === "auth_success")) {
              _context3.n = 3;
              break;
            }
            if (isAdminUser(data.userRoles)) {
              show('#kick-all-btn');
            }
            socket.send(JSON.stringify({
              type: 'switch_context',
              mode: 'discord',
              target: currentTarget
            }));
            loadDiscordHistory();
            return _context3.a(2);
          case 3:
            if (!(data.type === "error_alert")) {
              _context3.n = 5;
              break;
            }
            _context3.n = 4;
            return unAlert(data.message);
          case 4:
            return _context3.a(2);
          case 5:
            if (!(data.type === "roster_update")) {
              _context3.n = 6;
              break;
            }
            renderUserRoster(data.users);
            return _context3.a(2);
          case 6:
            if (!(data.type === "topics_update")) {
              _context3.n = 7;
              break;
            }
            if (data.user_roles) {
              userRoles = data.user_roles;
              log("Roles updated:", userRoles);
              if (userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles))) {
                document.querySelector('#mod-toggle-container').style.display = "flex";
                localStorage.setItem("unreader-rank", "mod");
              } else {
                localStorage.setItem("unreader-rank", "user");
              }
            }
            return _context3.a(2);
          case 7:
            if (!(data.type === "discord_message")) {
              _context3.n = 8;
              break;
            }
            if ((data.message.channel || 'general') === currentTarget) appendMessage(data.message);
            return _context3.a(2);
          case 8:
            if (!(data.type === 'discord_send_success')) {
              _context3.n = 9;
              break;
            }
            markDiscordMessageSent(data);
            return _context3.a(2);
          case 9:
            if (!(data.type === 'scrshare_frame')) {
              _context3.n = 10;
              break;
            }
            document.querySelector('#scrshare-screen').style = '';
            scrShareDisplay.src = data.frame;
            scrShareDisplay.alt = 'Screen shared by ' + data.sender;
            fitDiscordSharedScreen(scrShareWindow, scrShareDisplay);
            _context3.n = 11;
            break;
          case 10:
            if (!(data.type === 'scrshare_error')) {
              _context3.n = 11;
              break;
            }
            stopStream();
            _context3.n = 11;
            return unAlert(data.error);
          case 11:
            return _context3.a(2);
        }
      }, _callee3);
    }));
    return function (_x) {
      return _ref3.apply(this, arguments);
    };
  }();
  var exit = false;
  socket.onclose = function () {
    log("WS Link disconnected");
    if (!secondTry || secondTry === false) setTimeout(initApp, 5000, true);else exit = true;
  };
  if (exit) {
    localStorage.clear();
    window.location.reload();
  }
}
function changeDiscordChannel() {
  currentTarget = document.getElementById('discord-channel').value;
  clearDiscordReplyTarget();
  document.getElementById('chat-scroll-wrapper').innerHTML = '';
  document.getElementById('content').disabled = currentTarget === 'announcements';
  document.getElementById('send').disabled = currentTarget === 'announcements';
  document.getElementById('emoji-toggle').disabled = currentTarget === 'announcements';
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({
    type: 'switch_context',
    mode: 'discord',
    target: currentTarget
  }));
  loadDiscordHistory();
}
function loadDiscordHistory() {
  var requestedChannel = currentTarget;
  var xhr = new XMLHttpRequest();
  xhr.open('GET', BACKEND_URL + '/discord-history?channel=' + encodeURIComponent(requestedChannel), true);
  xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4 || xhr.status !== 200 || requestedChannel !== currentTarget) return;
    var wrapper = document.getElementById('chat-scroll-wrapper');
    wrapper.innerHTML = '';
    var messages = JSON.parse(xhr.responseText);
    for (var i = 0; i < messages.length; i++) appendMessage(messages[i]);
  };
  xhr.send();
}
var screenShareReceivingInterval;
var onlineUsers = [];
function renderUserRoster(userList) {
  onlineUsers = userList;
  var container = document.getElementById("roster-list");
  container.innerHTML = "";
  var sysDiv = document.createElement("div");
  sysDiv.className = "roster-user";
  sysDiv.style.display = "flex";
  sysDiv.style.justifyContent = "space-between";
  sysDiv.style.alignItems = "center";
  var sysSpan = document.createElement("span");
  sysSpan.className = "roster-name";
  sysSpan.textContent = "system (Global)";
  sysSpan.onclick = function () {
    openProfileModal("system");
  };
  sysDiv.appendChild(sysSpan);
  container.appendChild(sysDiv);
  var _loop = function _loop() {
      u = userList[i];
      if (u.username === "system") return 1; // continue
      log('Received user', u);
      div = document.createElement("div");
      div.className = "roster-user";
      div.style.display = "flex";
      div.style.justifyContent = "space-between";
      div.style.alignItems = "center";
      span = document.createElement("span");
      span.className = "roster-name";
      un = document.createElement("a");
      un.textContent = u.username;
      context = document.createElement("a");
      context.style = 'padding-left:5px;';
      context.textContent = u.screensharing ? "(LIVE)" : u.mode === "discord" ? "(Un-Cord)" : u.mode === "public" ? "(Global)" : u.mode === "dm" ? "(DM @" + u.target + ")" : u.mode === "topic" ? "(Topics)" : u.mode === "rekindle" ? "(reKindle)" : u.mode === "readium" ? "(Readium!)" : "(Neighborhood)";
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
          else if (user.mode === "topic") document.location.href = '/topics/topics.html';else if (user.mode === "rekindle") document.location.href = '/rekindle/rekindle.html';else if (user.mode === "readium") document.location.href = '/readium/readium.html';else document.location.href = '/roles/neighbourhood.html';
        };
      })(u);
      div.appendChild(span);
      log("Showing online user: " + u.username + (u.mode === "discord" ? " (Un-Cord)" : u.mode === "public" ? " (Global)" : u.mode === "dm" ? " (DM @" + u.target + ")" : u.mode === "topic" ? " (Topics)" : u.mode === "rekindle" ? " (ReKindle)" : u.mode === "readium" ? " (Readium!)" : " (Neighborhood)") + " who " + (userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles)) && u.username !== myUsername ? "can" : "cannot") + " be kicked. They are live: " + u.screensharing);
      if (u.username !== myUsername && userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles) && !isAdminUser(userRoles))) {
        var username = u.username;
        kick = document.createElement("button");
        kick.className = "paper-btn";
        kick.textContent = "KICK";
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
function fitDiscordSharedScreen(windowElement, imageElement) {
  if (!windowElement || !imageElement) return;
  var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 800;
  var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 600;
  var maxWidth = Math.floor(viewportWidth * 0.9);
  var maxHeight = Math.floor(viewportHeight * 0.9);
  var imageWidth = imageElement.naturalWidth || maxWidth;
  var imageHeight = imageElement.naturalHeight || Math.floor(maxWidth * 9 / 16);
  if (!imageHeight) imageHeight = Math.floor(maxWidth * 9 / 16);
  var scale = Math.min(maxWidth / imageWidth, maxHeight / imageHeight);
  if (scale > 1) scale = 1;
  var width = Math.max(1, Math.floor(imageWidth * scale));
  var height = Math.max(1, Math.floor(imageHeight * scale));
  windowElement.style.width = width + 'px';
  windowElement.style.height = height + 'px';
}
function stopStream() {
  clearInterval(screenShareReceivingInterval);
  document.querySelector("#scrshare-screen").style = "display:none;";
}
function appendMessage(data) {
  log("APPEND_MESSAGE payload details:", JSON.stringify(data));
  var chatWrapper = document.getElementById("chat-scroll-wrapper");
  var containerDiv = document.createElement("div");
  containerDiv.className = "message-container";
  if (data.client_message_id) containerDiv.dataset.clientMessageId = data.client_message_id;
  var msgDiv = document.createElement("div");
  msgDiv.id = "msg-id-" + Math.random() * 10000000; // Quick drop-in replacement for an ID
  var effectiveUsername = data.username || data.sender || "UNKNOWN_NODE";
  if (data.discord_user_id && !data.is_unreader_account && data.discord_username) {
    rememberDiscordUser({
      id: data.discord_user_id,
      username: data.discord_username,
      display_name: data.discord_display_name || data.discord_username
    });
  }
  (data.mentioned_users || []).forEach(rememberDiscordUser);
  msgDiv.dataset.username = effectiveUsername;
  var isMe = data.isMe !== undefined ? data.isMe : effectiveUsername === myUsername;
  msgDiv.style["float"] = isMe ? "right" : "left";
  var styleClass = "message ";
  styleClass += isMe ? "my-msg" : "other-msg";
  msgDiv.className = styleClass;

  // var timeStr = formatTimeToken(data.timestamp);
  var meta = document.createElement("div");
  meta.className = "message-meta";
  meta.style.cursor = "pointer";
  var nameDisplay = "@" + effectiveUsername;
  var savedProfilePicture = profilePictureDataUrl(discordProfilePictures[effectiveUsername]);
  var profilePicture = createProfilePicture(discordProfilePictures[effectiveUsername] || null);
  var initialUpscaledData = discordProfilePictures[effectiveUsername];
  if (initialUpscaledData) {
    upscaleDiscordProfilePicture(initialUpscaledData, function (upscaledUrl) {
      if (upscaledUrl) profilePicture.src = upscaledUrl;
    });
  }
  if (data.avatar_url && !savedProfilePicture) profilePicture.src = data.avatar_url;
  meta.appendChild(profilePicture);
  if ((data.is_unreader_account || data.isMe) && !Object.prototype.hasOwnProperty.call(discordProfilePictures, effectiveUsername)) {
    discordProfilePictures[effectiveUsername] = null;
    var profileXhr = new XMLHttpRequest();
    profileXhr.open('GET', BACKEND_URL + '/api/profile/' + encodeURIComponent(effectiveUsername), true);
    profileXhr.setRequestHeader('Authorization', 'Bearer ' + token);
    profileXhr.onreadystatechange = function () {
      if (profileXhr.readyState !== 4 || profileXhr.status !== 200) return;
      try {
        var profile = JSON.parse(profileXhr.responseText);
        discordProfilePictures[effectiveUsername] = profile.image_data || null;
        var imageUrl = profilePictureDataUrl(discordProfilePictures[effectiveUsername]);
        if (imageUrl) {
          profilePicture.src = imageUrl;
          upscaleDiscordProfilePicture(discordProfilePictures[effectiveUsername], function (upscaledUrl) {
            if (upscaledUrl) profilePicture.src = upscaledUrl;
          });
        }
      } catch (error) {
        log('Discord profile picture lookup failed:', error);
      }
    };
    profileXhr.send();
  }
  meta.appendChild(document.createTextNode(nameDisplay.trim() /*  + " • " + timeStr */));
  (function (username) {
    meta.onclick = function () {
      if (data.discord_user_id && !data.isMe && !data.is_unreader_account) openDiscordProfileModal(data);else openProfileModal(username);
    };
  })(effectiveUsername);
  var txtBody = document.createElement("div");
  txtBody.className = "message-text";
  txtBody.innerHTML = censor(parseMarkup(data.content));
  renderTwemoji(txtBody);
  msgDiv.appendChild(meta);
  if (data.reply_to) {
    var quote = document.createElement('div');
    quote.className = 'reply-quote';
    quote.textContent = data.reply_to.unavailable ? 'Reply to a Discord message' : 'Reply to @' + data.reply_to.username + ': ' + String(data.reply_to.content || '').replace(/\s+/g, ' ').slice(0, 180);
    msgDiv.appendChild(quote);
  }
  msgDiv.appendChild(txtBody);
  if (data.discord_url) {
    var discordLink = document.createElement('a');
    discordLink.className = 'paper-btn';
    discordLink.href = data.discord_url;
    discordLink.target = '_blank';
    discordLink.rel = 'noopener noreferrer';
    discordLink.textContent = 'OPEN IN DISCORD';
    discordLink.style.display = 'inline-block';
    discordLink.style.marginTop = '6px';
    discordLink.style.fontSize = '10px';
    msgDiv.appendChild(discordLink);
  }
  containerDiv.appendChild(msgDiv);
  containerDiv._discordMessageData = data;
  containerDiv._discordMessageElement = msgDiv;
  if (data.id && currentTarget !== 'announcements') addDiscordReplyButton(containerDiv, data, isMe);
  // if (!data.is_deleted) renderMessageReactions(containerDiv, data, socket);
  chatWrapper.appendChild(containerDiv);
  chatWrapper.scrollTop = chatWrapper.scrollHeight;
}
function sendModAction(type, id, reason) {
  log("Dispatching moderator action packet:", type);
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
  _kickUser = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7(username) {
    var reason,
      payload,
      _args7 = arguments,
      _t3;
    return _regenerator().w(function (_context7) {
      while (1) switch (_context7.n) {
        case 0:
          reason = _args7.length > 1 && _args7[1] !== undefined ? _args7[1] : null;
          if (!(!socket || socket.readyState !== WebSocket.OPEN)) {
            _context7.n = 2;
            break;
          }
          _context7.n = 1;
          return unAlert('Socket offline.');
        case 1:
          return _context7.a(2, _context7.v);
        case 2:
          if (!(reason === null)) {
            _context7.n = 6;
            break;
          }
          if (!isAdminUser(userRoles)) {
            _context7.n = 3;
            break;
          }
          _t3 = 'Admin doesn\'t need any reasons';
          _context7.n = 5;
          break;
        case 3:
          _context7.n = 4;
          return unPrompt('Reason for kick?');
        case 4:
          _t3 = _context7.v;
        case 5:
          reason = _t3;
          if (!(userRoles.role.role && !isAdminUser(userRoles) && !reason)) {
            _context7.n = 6;
            break;
          }
          return _context7.a(2);
        case 6:
          payload = {
            type: 'mod_kick',
            target: username,
            reason: reason
          };
          log('Sending mod_kick packet for:', username, payload);
          socket.send(JSON.stringify(payload));
        case 7:
          return _context7.a(2);
      }
    }, _callee7);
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
      if (user.userRoles.role.role && (username === myUsername || isAdminUser(user.userRoles))) continue;
      kickUser(username);
    }
  } catch (err) {
    _iterator.e(err);
  } finally {
    _iterator.f();
  }
}
function sendMessage() {
  var input = document.getElementById("content");
  var text = input.value.trim();
  if (!text || currentTarget === 'announcements' || !socket || socket.readyState !== WebSocket.OPEN) return;
  log("Sending message:", text);
  var clientMessageId = Date.now().toString(36) + Math.random().toString(36).slice(2);
  var reply = replyTarget ? {
    id: replyTarget.id,
    username: replyTarget.username,
    content: replyTarget.content
  } : null;
  socket.send(JSON.stringify({
    type: "discord_message",
    channel: currentTarget,
    content: text,
    client_message_id: clientMessageId,
    reply_to_id: replyTarget ? replyTarget.id : null,
    reply_to: reply
  }));
  appendMessage({
    content: text,
    username: myUsername,
    isMe: true,
    client_message_id: clientMessageId,
    reply_to: reply
  });
  input.value = "";
  clearDiscordReplyTarget();
  document.getElementById('discord-mention-list').hidden = true;
}

// -----------------------------------------------------------------
var sendBtn = document.querySelector("#send");
var msgInput = document.querySelector("#content");
var enterPressed = false;
sendBtn.onclick = sendMessage;
msgInput.onkeydown = function (e) {
  if (e.key === "Enter" && !e.shiftKey) {
    enterPressed = true;
    e.preventDefault();
    sendBtn.classList.add('shadow-pressed');
    sendMessage();
  }
};
msgInput.onkeyup = function (e) {
  if (e.key === "Enter" && !e.shiftKey && enterPressed) {
    sendBtn.classList.remove('shadow-pressed');
  }
};
msgInput.oninput = function () {
  this.style.height = "auto";
  this.style.height = this.scrollHeight + "px";
  updateDiscordMentionList();
};
function rememberDiscordUser(user) {
  if (!user || !user.id || !user.username) return;
  knownDiscordUsers[String(user.id)] = {
    id: String(user.id),
    username: user.username,
    display_name: user.display_name || user.username
  };
}
function updateDiscordMentionList() {
  var input = document.getElementById('content');
  var before = input.value.slice(0, input.selectionStart);
  var match = before.match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
  var list = document.getElementById('discord-mention-list');
  if (!match) {
    list.hidden = true;
    return;
  }
  var query = match[1].toLowerCase();
  var users = Object.keys(knownDiscordUsers).map(function (id) {
    return knownDiscordUsers[id];
  }).filter(function (user) {
    return user.username.toLowerCase().indexOf(query) >= 0;
  }).slice(0, 8);
  list.innerHTML = '';
  if (!users.length) {
    list.hidden = true;
    return;
  }
  list.hidden = false;
  for (var i = 0; i < users.length; i++) {
    (function (user) {
      var option = document.createElement('button');
      option.type = 'button';
      option.className = 'discord-mention-option';
      option.textContent = '@' + user.username + ' (' + user.display_name + ')';
      option.onclick = function () {
        var start = before.lastIndexOf('@');
        var selectionEnd = input.selectionEnd;
        input.value = before.slice(0, start) + '@' + user.username + ' ' + input.value.slice(selectionEnd);
        var nextPosition = start + user.username.length + 2;
        input.focus();
        input.setSelectionRange(nextPosition, nextPosition);
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
        list.hidden = true;
        updateDiscordMentionList();
      };
      list.appendChild(option);
    })(users[i]);
  }
}
function setDiscordReplyTarget(data) {
  replyTarget = data;
  document.getElementById('discord-reply-context-text').textContent = 'Reply to @' + (data.username || 'Discord user') + ': ' + String(data.content || '').replace(/\s+/g, ' ').slice(0, 140);
  document.getElementById('discord-reply-context').hidden = false;
  document.getElementById('content').focus();
}
function clearDiscordReplyTarget() {
  replyTarget = null;
  var context = document.getElementById('discord-reply-context');
  if (context) context.hidden = true;
}
function addDiscordReplyButton(container, data, isMe) {
  if (container._discordReplyButton || !data.id) return;
  var replyButton = document.createElement('button');
  replyButton.type = 'button';
  replyButton.className = 'paper-btn message-reply-button';
  replyButton.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="vertical-align:middle" aria-hidden="true" focusable="false"><path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>';
  replyButton.title = 'Reply';
  replyButton.setAttribute('aria-label', 'Reply');
  replyButton.onclick = function () {
    setDiscordReplyTarget(data);
  };
  container._discordReplyButton = replyButton;
  (container._discordMessageElement || container).appendChild(replyButton);
}
function markDiscordMessageSent(result) {
  var containers = document.getElementsByClassName('message-container');
  for (var i = 0; i < containers.length; i++) {
    if (containers[i].dataset.clientMessageId !== result.client_message_id) continue;
    var data = containers[i]._discordMessageData;
    data.id = result.message_id;
    data.discord_url = result.discord_url;
    addDiscordReplyButton(containers[i], data, true);
    var link = document.createElement('a');
    link.className = 'paper-btn';
    link.href = result.discord_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'OPEN IN DISCORD';
    link.style.display = 'inline-block';
    link.style.marginTop = '6px';
    link.style.fontSize = '10px';
    containers[i]._discordMessageElement.appendChild(link);
    return;
  }
}
function openProfileModal(targetUser) {
  log("Pulling profile metadata for:", targetUser);
  var xhr = new XMLHttpRequest();
  xhr.open("GET", BACKEND_URL + "/api/profile/" + encodeURIComponent(targetUser), true);
  xhr.setRequestHeader("Authorization", "Bearer " + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4 && xhr.status === 200) {
      var p = JSON.parse(xhr.responseText);
      showProfileInModal(p);
    }
  };
  xhr.send();
}
function openDiscordProfileModal(message) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', BACKEND_URL + '/discord-profile/' + encodeURIComponent(message.discord_user_id), true);
  xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) return;
    if (xhr.status === 200) {
      var discordProfile = JSON.parse(xhr.responseText);
      discordProfile.bio = 'Discord user';
      discordProfile.location = 'Discord';
      discordProfile.avatar_emoji = '';
      discordProfile.is_admin = false;
      discordProfile.is_moderator = false;
      discordProfile.profile_source = 'discord';
      showProfileInModal(discordProfile);
    } else {
      openProfileModal(message.discord_username || message.username);
    }
  };
  xhr.send();
}
function setProfileAvatarType(type) {
  document.getElementById("edit-avatar").style.display = type === "emoji" ? "" : "none";
  document.getElementById("edit-picture-editor").style.display = type === "picture" ? "" : "none";
}
function showProfileInModal(p) {
  log("Profile modal view active.");
  var overlay = document.getElementById("modal-overlay");
  overlay.style.top = (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) + "px";
  if (!p) {
    show('#modal-overlay');
    return;
  }
  document.getElementById("info-display-name").textContent = p.display_name || p.username;
  document.getElementById("info-handle").textContent = '@' + p.username;
  document.getElementById("info-location").textContent = p.location || 'Not set';
  document.getElementById("info-karma").textContent = p.karma == null ? "0" : p.karma;
  document.getElementById("info-bio").textContent = p.bio || 'No bio yet.';
  var presence = p.profile_source === 'discord' ? 'DISCORD PROFILE' : 'OFFLINE';
  if (p.profile_source !== 'discord' && p.username === 'system') presence = 'SYSTEM ACCOUNT';
  for (var presenceIndex = 0; p.profile_source !== 'discord' && presenceIndex < onlineUsers.length; presenceIndex++) {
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
  if (p.is_moderator) addProfileTag('moderator');
  if (p.profile_source === 'discord') addProfileTag('Discord');
  var karmaRow = document.getElementById('info-karma-row');
  if (karmaRow) karmaRow.style.display = p.karma == null ? 'none' : '';
  var xpRow = document.getElementById('info-xp-row');
  if (xpRow) {
    xpRow.style.display = p.username === myUsername && p.xp != null ? '' : 'none';
    if (p.username === myUsername && p.xp != null) {
      document.getElementById('info-xp').textContent = p.xp;
      document.getElementById('info-xp-locked').textContent = p.xp_locked > 0 ? '(' + p.xp_locked + ' starter XP, not sendable)' : '';
    }
  }
  var badgesRow = document.getElementById('info-badges-row');
  var badgesText = p.display_badge || (p.badges && p.badges.length ? p.badges.join(' ') : '');
  if (badgesRow) {
    badgesRow.style.display = badgesText ? '' : 'none';
    document.getElementById('info-badges').textContent = badgesText;
  }
  if (p.avatar_url) {
    var discordAvatar = document.getElementById('info-avatar');
    discordAvatar.innerHTML = '';
    var avatarImage = document.createElement('img');
    avatarImage.src = p.avatar_url;
    avatarImage.alt = 'Profile picture';
    avatarImage.width = avatarImage.height = 64;
    avatarImage.style.width = avatarImage.style.height = '64px';
    discordAvatar.appendChild(avatarImage);
  } else showProfilePicture(p.image_data, p.avatar_emoji);
  var isSelf = p.username === myUsername;
  document.getElementById("info-dm-btn").onclick = function () {
    closeInfoModal();
    switchChannel("dm", p.username);
  };
  if (p.profile_source === 'discord') hide('#info-dm-btn');else if (p.username !== myUsername) show('#info-dm-btn');
  if (isSelf) {
    document.querySelector('#info-edit-controls').style.display = 'flex';
    hide('#info-dm-btn');
    document.getElementById("edit-avatar").value = p.avatar_emoji;
    document.getElementById("edit-location").value = p.location;
    document.getElementById("edit-bio").value = p.bio;
    setupProfilePictureEditor(p.image_data);
    document.getElementById("edit-avatar-type").value = p.image_data ? "picture" : "emoji";
    setProfileAvatarType(document.getElementById("edit-avatar-type").value);
    document.getElementById("change-pass-current").value = "";
    document.getElementById("change-pass-new").value = "";
  } else {
    document.querySelector('#info-edit-controls').style.display = 'none';
    if (p.profile_source === 'discord') hide('#info-dm-btn');
    else show('#info-dm-btn');
  }
  if (isAdminUser(userRoles)) {
    show('#admin-controls');
    show('#admin-ban-btn');
    show('#admin-pardon-btn');
    show('#admin-timeout-btn');
    document.getElementById("admin-ban-btn").onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
      return _regenerator().w(function (_context4) {
        while (1) switch (_context4.n) {
          case 0:
            _context4.n = 1;
            return unConfirm("Ban " + p.username + "?");
          case 1:
            if (!_context4.v) {
              _context4.n = 2;
              break;
            }
            socket.send(JSON.stringify({
              type: "mod_ban",
              target: p.username,
              reason: document.getElementById("admin-action-note").value.trim()
            }));
          case 2:
            return _context4.a(2);
        }
      }, _callee4);
    }));
    document.getElementById("admin-pardon-btn").onclick = function () {
      socket.send(JSON.stringify({
        type: "mod_pardon",
        target: p.username
      }));
    };
    document.getElementById("admin-timeout-btn").onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
      var dur, r;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.n) {
          case 0:
            dur = document.getElementById("admin-timeout-dur").value;
            r = document.getElementById("admin-action-note").value.trim();
            if (!(!r && !isAdminUser(userRoles))) {
              _context5.n = 2;
              break;
            }
            _context5.n = 1;
            return unAlert("Moderators must provide a timeout note.");
          case 1:
            return _context5.a(2, _context5.v);
          case 2:
            socket.send(JSON.stringify({
              type: "mod_timeout",
              target: p.username,
              duration: dur,
              reason: r || undefined
            }));
          case 3:
            return _context5.a(2);
        }
      }, _callee5);
    }));
  } else if (userRoles.role.role && isModeratorUser(userRoles) && !isSelf) {
    show('#admin-controls');
    hide('#admin-ban-btn');
    hide('#admin-pardon-btn');
    show('#admin-timeout-btn');
    document.getElementById("admin-timeout-btn").onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
      var dur, r;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.n) {
          case 0:
            dur = document.getElementById("admin-timeout-dur").value;
            r = document.getElementById("admin-action-note").value.trim();
            if (r) {
              _context6.n = 2;
              break;
            }
            _context6.n = 1;
            return unAlert("Moderators must provide a timeout note.");
          case 1:
            return _context6.a(2, _context6.v);
          case 2:
            if (r) socket.send(JSON.stringify({
              type: "mod_timeout",
              target: p.username,
              duration: dur,
              reason: r
            }));
          case 3:
            return _context6.a(2);
        }
      }, _callee6);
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
  var av = document.getElementById("edit-avatar").value.trim();
  var avatarType = document.getElementById("edit-avatar-type").value;
  var loc = document.getElementById("edit-location").value.trim();
  var bio = document.getElementById("edit-bio").value.trim();
  var imageData = avatarType === "picture" ? getProfilePictureBase64() : "";
  if (avatarType === "picture" && !imageData) return unAlert("Draw or import a picture before saving.");
  log("Sending profile update packet.");
  var xhr = new XMLHttpRequest();
  xhr.open("POST", BACKEND_URL + "/api/profile", true);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.setRequestHeader("Authorization", "Bearer " + token);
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
  _submitPasswordChange = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9() {
    var currentPass, newPass, xhr;
    return _regenerator().w(function (_context9) {
      while (1) switch (_context9.n) {
        case 0:
          currentPass = document.getElementById("change-pass-current").value;
          newPass = document.getElementById("change-pass-new").value;
          if (!(!currentPass || !newPass)) {
            _context9.n = 2;
            break;
          }
          _context9.n = 1;
          return unAlert("Please fill out both password fields.");
        case 1:
          return _context9.a(2, _context9.v);
        case 2:
          log("Sending security parameter update packet.");
          xhr = new XMLHttpRequest();
          xhr.open("POST", BACKEND_URL + "/api/change-password", true);
          xhr.setRequestHeader("Content-Type", "application/json");
          xhr.setRequestHeader("Authorization", "Bearer " + token);
          xhr.onreadystatechange = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8() {
            var res;
            return _regenerator().w(function (_context8) {
              while (1) switch (_context8.n) {
                case 0:
                  if (!(xhr.readyState === 4)) {
                    _context8.n = 2;
                    break;
                  }
                  res = JSON.parse(xhr.responseText);
                  if (!(xhr.status === 200 && res.success)) {
                    _context8.n = 1;
                    break;
                  }
                  localStorage.setItem("token", res.token);
                  token = res.token;
                  window.location.reload();
                  return _context8.a(2);
                case 1:
                  _context8.n = 2;
                  return unAlert(res.error || "Failed to update password.");
                case 2:
                  return _context8.a(2);
              }
            }, _callee8);
          }));
          xhr.send(JSON.stringify({
            currentPassword: currentPass,
            newPassword: newPass
          }));
        case 3:
          return _context9.a(2);
      }
    }, _callee9);
  }));
  return _submitPasswordChange.apply(this, arguments);
}
if (token && myUsername) {
  initApp(false);
}
