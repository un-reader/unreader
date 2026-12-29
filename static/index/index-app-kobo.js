/* Generated from index-app.js with Babel preset-env for legacy Kobo WebKit. */
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function setStorageItem(key, value) {
  localStorage.setItem(key, value);
  document.cookie = key + "=" + encodeURIComponent(value) + "; path=/; max-age=31536000;";
}
function getStorageItem(key) {
  var val = localStorage.getItem(key);
  if (!val) {
    var pairs = document.cookie.split('; ');
    for (var i = 0; i < pairs.length; i++) {
      var parts = pairs[i].split('=');
      if (parts[0] === key) return decodeURIComponent(parts[1]);
    }
  }
  return val;
}
if (getStorageItem('dark-mode') === 'true') document.body.classList.add('dark-mode');
if (getStorageItem('dyslexic-font') === 'true') document.body.classList.add('dyslexic-font');
var token = getStorageItem("token");
var myUsername = getStorageItem("username");
var isRegisterMode = false;
document.getElementById('user-status').textContent = myUsername ? "@" + myUsername : 'Guest Mode';
var FEATURED_DATABASE = [{
  name: 'CHAT',
  desc: 'Now with... less pixels? (and private GCs)',
  url: '/chat/chat.html'
}, {
  name: 'TOPICS',
  desc: 'Discuss anything!',
  url: '/topics/topics.html'
}, {
  name: 'NEIGHBOURHOOD',
  desc: 'Posts! Share your thoughts!',
  url: '/roles/neighbourhood.html'
}, {
  name: 'UN-CORD',
  desc: 'un-reader Discord server on un-reader web!',
  url: '/chat/discord.html'
}, {
  name: 'UN-CLOUD',
  desc: 'Run virtual machines online! (BETA)',
  url: 'https://undroid-server.onrender.com/'
}, {
  name: 'GITHUB',
  desc: 'Manage and edit GitHub repos on e-ink.',
  url: '/github/github.htm'
}];
var COMMUNICATION_DATABASE = [{
  name: 'CHAT',
  desc: 'Chat rooms and private conversations.',
  url: '/chat/chat.html'
}, {
  name: 'TOPICS',
  desc: 'Discuss anything.',
  url: '/topics/topics.html'
}, {
  name: 'NEIGHBOURHOOD',
  desc: 'Community posts and thoughts.',
  url: '/roles/neighbourhood.html'
}, {
  name: 'UN-CORD',
  desc: 'Un-Reader Discord rooms on the web.',
  url: '/chat/discord.html'
}, {
  name: 'IRC',
  desc: 'Connect to IRC networks through a WebSocket gateway.',
  url: '/irc/irc.html'
}, {
  name: 'MAIL',
  desc: 'Read mail over secure IMAP or POP3.',
  url: '/mail/mail.html'
}];
var PLATFORM_DATABASE = [{
  name: 'SEARCH',
  desc: 'Find any public message, topic or forum post.',
  url: '/search/search.html',
  req: 'user'
}, {
  name: 'XP & KARMA',
  desc: 'Check your site XP, claim daily XP, visit the shop, and see your Karma reputation.',
  url: '/xp/xp.html',
  req: 'user'
}, {
  name: 'SITES I FIND KINDA COOL',
  desc: 'A shared launcher for interesting websites. Admins manage the directory.',
  url: '/sites/sites.html'
}, {
  name: 'LYRICS',
  desc: 'Search song lyrics with LRCLIB.',
  url: '/lyrics/lyrics.html'
}, {
  name: 'SUGGESTIONS',
  desc: "Suggestions! Just please don't suggest stupid things...",
  url: '/suggestions/suggestions.html'
}, {
  name: 'KOBO BROWSER PROBE',
  desc: 'Check Kobo browser features and optionally send a compatibility report.',
  url: '/kobo/probe.html'
}, {
  name: 'PROFILE PICTURE EDITOR',
  desc: 'Draw or import your profile picture.',
  url: '/profile/profile-picture.html'
}, {
  name: 'SCREENSAVER',
  desc: 'Widgets, weather, your own background. Make it yours.',
  url: '/screensaver/screensaver.html'
}, {
  name: 'CHANGELOG',
  desc: 'A changelog for the site. What more do you want? Also expect the site to lag behind the commits, because deployment time may depend.',
  url: '/changelog/changelog.html'
}, {
  name: 'UNREADER DESKTOP',
  desc: '(BETA) Desktop client for unreader!',
  url: 'https://github.com/SuprUsr123/UnReader.NET/releases/',
  external: true
}, {
  name: 'CALCULATOR',
  desc: 'A simple calculator, what did you expect?',
  url: '/calculator/calc.html'
}, {
  name: 'ROT13 ENCRYPTER',
  desc: 'Rotate every letter 13 places. Same button encodes and decodes.',
  url: '/rot13/rot13.html'
}, {
  name: 'POKEDEX',
  desc: "Gotta catch 'em all!",
  url: '/pokedex/pokedex.html'
}, {
  name: 'FANDOM',
  desc: 'The Fandom Wiki, now at your fingertips! (again!)',
  url: '/fandom/fandom.html'
}];
var SYSTEM_DATABASE = [{
  name: 'MODERATION',
  desc: 'User moderation and XP management.',
  url: '/moderation/modmenu.html',
  req: 'mod'
}, {
  name: 'PROFILE MODERATION',
  desc: 'Profile Picture Manager & Moderation.',
  url: '/moderation/mod-pfps.html',
  req: 'mod'
}, {
  name: 'KOBO PROBE REPORTS',
  desc: 'Review user-submitted Kobo browser compatibility reports.',
  url: '/kobo/reports.html',
  req: 'admin'
}, {
  name: 'ROLE MANAGER',
  desc: 'Manage community roles.',
  url: '/roles/roles.html',
  req: 'admin'
}];
var ACHIEVEMENTS_DATABASE = [{
  name: 'ACHIEVEMENTS',
  desc: 'Coming soon. This feature is currently unavailable.',
  disabled: true
}];
var GAMES_DATABASE = [{
  name: 'CASINO',
  desc: "XP Casino: Blackjack, Slots, Roulette, Half-or-Nothing, Texas Hold'em. Play free or bet XP.",
  url: '/casino/casino.html'
}, {
  name: 'OREGON TRAIL',
  desc: "Play the original 1970 teletext version!",
  url: '/oregon/oregon_trail.html'
}, {
  name: 'REVERSI',
  desc: 'A remake of Reversi.',
  url: '/reversi/reversi.html'
}, {
  name: 'OASIS STEWARD',
  desc: 'Protect an oasis from the desert. Build, trade and survive the seasons. (CURRENTLY BETA)',
  url: '/oasis/oasis.html'
}, {
  name: 'PORTAL: THE KINDLE VERSION',
  desc: "Why don't we think with portals for a bit? (Level update! holy shit i made it)",
  url: '/portal/portal-2d.html'
}, {
  name: 'UN-CHESS',
  desc: "Play chess against AI bots on your Kindle!",
  url: '/unchess/unchess.html'
}, {
  name: 'SLEDGEHAMMER EDITOR',
  desc: "GLaDOS' lair (Admin only).",
  url: '/portal/portal-2d-editor.html',
  req: 'admin'
}, {
  name: 'GAME OF LIFE',
  desc: 'Easiest thing ever, wow!',
  url: '/conways/cwol.html'
}, {
  name: 'CLAUDE JUMP',
  desc: 'A Doodle Jump clone! Featuring a character that may or may not be copyrighted.',
  url: '/doodle/doodle.html'
}, {
  name: 'WHAT BEATS ROCK?',
  desc: 'I finally remembered that this game exists!',
  url: '/whatbeats/whatbeatsrock.html'
}, {
  name: 'RHYTHM RUNNER REIMAGINED',
  desc: 'A fully working clone of Geometry Dash! Currently in beta. (With 2.1 compatibility, and partial 2.2 compatibility! Also when you want to exit just press go to previous page, there\'s no home button yet for this beta. Never will tbh screw y\'all)',
  url: 'https://suprusr123.github.io/rhythm-runner-reimagined-beta/'
}, {
  name: 'RACEPEDIA',
  desc: 'Race in Wikipedia navigation! WIP: only singleplayer mode available',
  url: '/racepedia/racepedia.html'
}, {
  name: 'THREE POINTS',
  desc: 'A cool climbing game',
  url: '/three points/three-points.html'
}, {
  name: 'YOUR ONLY MOVE IS E-INK',
  desc: 'Your only move is hustle rip off lwk its good',
  url: '/your-only-move-is-eink/your-only-move-is-e-ink.html'
}];
var ROLE_LEVEL = {
  guest: 0,
  user: 1,
  mod: 2,
  moderator: 2,
  admin: 3
};
function meetsRoleRequirement(currentRole, requirement) {
  if (!requirement) return true;
  var roleLevel = ROLE_LEVEL[String(currentRole || 'guest').toLowerCase()];
  var requiredRoles = Array.isArray(requirement) ? requirement : [requirement];
  return requiredRoles.some(function (requiredRole) {
    var requiredLevel = ROLE_LEVEL[String(requiredRole).toLowerCase()];
    return requiredLevel !== undefined && roleLevel !== undefined && roleLevel >= requiredLevel;
  });
}
var dashboardRank = 'guest';
function renderAppList(container, appsList, currentRank, query) {
  container.innerHTML = '';
  var shown = 0;
  appsList.forEach(function (app) {
    if (!meetsRoleRequirement(currentRank, app.req)) return;
    if (query && (app.name + ' ' + app.desc).toLowerCase().indexOf(query) === -1) return;
    var div = document.createElement('div');
    div.className = app.disabled ? 'app-item app-item-disabled' : 'app-item';
    if (app.disabled) div.setAttribute('aria-disabled', 'true');
    div.innerHTML = '<div class="app-name">' + app.name + '</div><div class="app-desc">' + app.desc + '</div>';
    if (app.disabled) {
      container.appendChild(div);
      shown += 1;
      return;
    }
    div.onclick = function () {
      if (app.action === 'settings') {
        document.getElementById('settings-view').style.display = 'block';
        return;
      }
      if (app.external) {
        window.open(app.url, '_blank');
      } else {
        window.location.href = app.url;
      }
    };
    container.appendChild(div);
    shown += 1;
  });
  var box = container.closest('.featured-box');
  if (box) box.classList.toggle('app-filter-hidden', Boolean(query) && shown === 0);
  return shown;
}
function buildDashboardGrid(currentRank, query) {
  var featuredContainer = document.getElementById('apps-container');
  var communicationContainer = document.getElementById('communication-apps-container');
  var platformContainer = document.getElementById('platform-apps-container');
  var systemContainer = document.getElementById('system-apps-container');
  var achievementsContainer = document.getElementById('achievements-apps-container');
  var gamesContainer = document.getElementById('games-apps-container');
  dashboardRank = currentRank || 'guest';
  var filter = String(query || '').trim().toLowerCase();
  var shown = renderAppList(featuredContainer, FEATURED_DATABASE, dashboardRank, filter);
  shown += renderAppList(communicationContainer, COMMUNICATION_DATABASE, dashboardRank, filter);
  shown += renderAppList(platformContainer, PLATFORM_DATABASE, dashboardRank, filter);
  shown += renderAppList(systemContainer, SYSTEM_DATABASE, dashboardRank, filter);
  shown += renderAppList(achievementsContainer, ACHIEVEMENTS_DATABASE, dashboardRank, filter);
  shown += renderAppList(gamesContainer, GAMES_DATABASE, dashboardRank, filter);
  var empty = document.getElementById('app-filter-empty');
  if (empty) empty.hidden = !(filter && shown === 0);
}
function initAppFilter() {
  var input = document.getElementById('app-filter');
  if (!input) return;
  input.addEventListener('input', function () {
    buildDashboardGrid(dashboardRank, this.value);
  });
  input.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || !this.value) return;
    this.value = '';
    buildDashboardGrid(dashboardRank, '');
  });
}
function loadDashboardRole() {
  if (!token || !myUsername) {
    buildDashboardGrid('guest');
    return;
  }
  buildDashboardGrid('user');
  var xhr = new XMLHttpRequest();
  xhr.open('GET', (typeof BACKEND_URL !== 'undefined' ? BACKEND_URL : '') + '/api/profile/' + encodeURIComponent(myUsername), true);
  xhr.setRequestHeader('Authorization', 'Bearer ' + token);
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) return;
    var role = 'user';
    if (xhr.status === 200) {
      try {
        var profile = JSON.parse(xhr.responseText);
        role = profile.is_admin ? 'admin' : profile.is_moderator ? 'mod' : 'user';
      } catch (err) {}
    }
    setStorageItem('unreader-rank', role);
    buildDashboardGrid(role);
  };
  xhr.send();
}
document.getElementById('settings-trigger').onclick = function () {
  return document.getElementById('settings-view').style.display = 'block';
};
document.getElementById('theme-toggle').onclick = function () {
  var enabled = !document.body.classList.contains('dark-mode');
  document.body.classList.toggle('dark-mode', enabled);
  setStorageItem('dark-mode', enabled);
  localStorage.setItem('unreader-darkmode', enabled ? 'enabled' : 'disabled');
};
var nekoToggle = document.getElementById('neko-toggle');
var updateNekoToggle = function updateNekoToggle() {
  var enabled = localStorage.getItem('unreader-neko-enabled') !== 'false';
  nekoToggle.textContent = enabled ? 'Enabled' : 'Disabled';
  nekoToggle.setAttribute('aria-pressed', String(enabled));
};
updateNekoToggle();
document.getElementById('pet-creator-btn').onclick = function () {
  window.location.href = '/neko/pet-creator.html';
};
nekoToggle.onclick = function () {
  var enabled = localStorage.getItem('unreader-neko-enabled') === 'false';
  setNekoEnabled(enabled);
  updateNekoToggle();
};
var aiProvider = document.getElementById('system-ai-provider');
var aiKeySettings = document.getElementById('system-ai-key-settings');
var aiModel = document.getElementById('system-ai-model');
var aiEndpointWrap = document.getElementById('system-ai-endpoint-wrap');
var aiAccountWrap = document.getElementById('system-ai-account-wrap');
var aiConfigKey = 'unreader-system-ai-config';
var aiDefaults = {
  cloudflare: {
    model: '@cf/qwen/qwen3.8-27b'
  },
  groq: {
    model: 'qwen/qwen3.8-27b'
  },
  openai: {
    model: 'gpt-4o-mini'
  },
  openrouter: {
    model: 'openai/gpt-oss-120b'
  },
  custom: {
    model: ''
  }
};
var aiConfig = {};
try {
  aiConfig = JSON.parse(localStorage.getItem(aiConfigKey) || '{}');
} catch (e) {}
if (!aiConfig || _typeof(aiConfig) !== 'object') aiConfig = {};
if (['qwen', 'cloudflare', 'groq', 'openai', 'openrouter', 'custom'].includes(aiConfig.provider)) aiProvider.value = aiConfig.provider;
document.getElementById('system-ai-key').value = aiConfig.key || '';
document.getElementById('system-ai-account').value = aiConfig.accountId || '';
aiModel.value = aiConfig.model || (aiDefaults[aiProvider.value] || {}).model || '';
document.getElementById('system-ai-endpoint').value = aiConfig.endpoint || '';
var lastAIProvider = aiProvider.value;
function updateAIProviderFields() {
  var personal = ['cloudflare', 'groq', 'openai', 'openrouter', 'custom'].includes(aiProvider.value);
  aiKeySettings.style.display = personal ? 'block' : 'none';
  aiEndpointWrap.style.display = aiProvider.value === 'custom' ? 'block' : 'none';
  aiAccountWrap.style.display = aiProvider.value === 'cloudflare' ? 'block' : 'none';
  if (personal && aiProvider.value !== lastAIProvider) aiModel.value = (aiDefaults[aiProvider.value] || {}).model || '';
  lastAIProvider = aiProvider.value;
  if (!personal) {
    aiConfig.provider = aiProvider.value;
    localStorage.setItem(aiConfigKey, JSON.stringify(aiConfig));
  }
  document.getElementById('system-ai-status').textContent = aiConfig.key && personal ? 'Personal provider is enabled on this browser.' : '';
}
aiProvider.onchange = updateAIProviderFields;
document.getElementById('system-ai-save').onclick = function () {
  var model = aiModel.value.trim();
  var key = document.getElementById('system-ai-key').value.trim();
  var accountId = document.getElementById('system-ai-account').value.trim();
  var endpoint = document.getElementById('system-ai-endpoint').value.trim();
  if (!key || !model || aiProvider.value === 'cloudflare' && !/^[a-f0-9]{32}$/i.test(accountId) || aiProvider.value === 'custom' && !/^https:\/\//i.test(endpoint)) {
    document.getElementById('system-ai-status').textContent = 'Enter a key and model; Cloudflare also needs a valid Account ID, and custom endpoints must use HTTPS.';
    return;
  }
  aiConfig = {
    provider: aiProvider.value,
    key: key,
    model: model,
    endpoint: endpoint,
    accountId: accountId
  };
  localStorage.setItem(aiConfigKey, JSON.stringify(aiConfig));
  document.getElementById('system-ai-status').textContent = 'Personal provider settings saved in this browser.';
};
document.getElementById('system-ai-clear').onclick = function () {
  localStorage.removeItem(aiConfigKey);
  document.getElementById('system-ai-key').value = '';
  document.getElementById('system-ai-account').value = '';
  aiConfig = {};
  aiProvider.value = 'qwen';
  aiModel.value = '';
  document.getElementById('system-ai-endpoint').value = '';
  document.getElementById('system-ai-status').textContent = 'Personal key removed from this browser.';
  updateAIProviderFields();
};
updateAIProviderFields();
document.getElementById('font-toggle').onclick = function () {
  document.body.classList.toggle('dyslexic-font');
  setStorageItem('dyslexic-font', document.body.classList.contains('dyslexic-font'));
};
document.getElementById('flush-btn').onclick = function () {
  var overlay = document.createElement('div');
  overlay.className = 'flash-overlay';
  document.body.appendChild(overlay);
  setTimeout(function () {
    return overlay.remove();
  }, 150);
};
document.getElementById("modal-auth-toggle").onclick = function () {
  isRegisterMode = !isRegisterMode;
  document.getElementById("modal-auth-title").textContent = isRegisterMode ? "REGISTER" : "LOGIN";
  this.textContent = isRegisterMode ? "Already have an account? Login" : "Need an account? Register";
};
document.getElementById("modal-auth-submit").onclick = function () {
  var usernameInput = document.getElementById("modal-auth-user").value.trim();
  var passwordInput = document.getElementById("modal-auth-pass").value;
  var errorDisplay = document.getElementById("modal-error-log");
  if (!usernameInput || !passwordInput) {
    errorDisplay.textContent = "Please fill in all login credentials.";
    errorDisplay.style.display = "block";
    return;
  }
  var url = isRegisterMode ? "/api/register" : "/api/login";
  var xhr = new XMLHttpRequest();
  xhr.open("POST", (typeof BACKEND_URL !== 'undefined' ? BACKEND_URL : '') + url, true);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4) {
      if (xhr.status === 200) {
        try {
          var data = JSON.parse(xhr.responseText);
          setStorageItem("token", data.token);
          setStorageItem("username", data.username);
          location.reload();
        } catch (e) {
          errorDisplay.textContent = "Server returned an unexpected response.";
          errorDisplay.style.display = "block";
        }
      } else {
        try {
          var errData = JSON.parse(xhr.responseText);
          errorDisplay.textContent = "Error: " + (errData.error || "Access Denied");
        } catch (e) {
          errorDisplay.textContent = "Connection Failed.";
        }
        errorDisplay.style.display = "block";
      }
    }
  };
  xhr.send(JSON.stringify({
    username: usernameInput,
    password: passwordInput
  }));
};
if (token && myUsername) {
  document.getElementById('auth-status').textContent = 'User: ' + myUsername;
  document.getElementById('auth-btn').textContent = 'Log Out';
  document.getElementById('auth-btn').onclick = function () {
    localStorage.clear();
    document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;";
    document.cookie = "username=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;";
    document.cookie = "unreader-rank=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;";
    location.reload();
  };
} else {
  document.getElementById('auth-btn').onclick = function () {
    document.getElementById('settings-view').style.display = 'none';
    document.getElementById('login-modal-view').style.display = 'block';
  };
}
initAppFilter();
loadDashboardRole();
