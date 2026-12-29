var token = localStorage.getItem('token');
      var myUsername = localStorage.getItem('username');
      var currentMode = 'topic';
      var currentTarget = '';
      var socket = null;
      var isRegisterMode = false;
      var currentHistoryIndex = 0;
      var modModeActive = false;
      var userRoles = {
        role: { role: '', prefix: '', style: '', class: '' },
        is_banned: false,
        timeout_until: 0,
        last_ip: null,
      };

      function isAdminUser(roles) {
        return !!(
          roles &&
          (roles.is_admin || (roles.role && roles.role.role === 'admin'))
        );
      }

      function isModeratorUser(roles) {
        return !!(
          roles &&
          (roles.is_moderator ||
            (roles.role && roles.role.role === 'moderator'))
        );
      }

      function log(...args) {
        if (DO_LOGGING) console.log(`[CLIENT]`, ...args);
      }

      function formatTimeToken(unixTimestamp) {
        if (!unixTimestamp) return 'MOMENTS AGO';
        var parsedNum = Number(unixTimestamp);
        if (isNaN(parsedNum)) return 'MOMENTS AGO';
        var d = new Date(parsedNum);
        return (
          d.toLocaleDateString() +
          ' ' +
          d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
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
        document.getElementById('auth-title').textContent = isRegisterMode
          ? 'REGISTER'
          : 'LOGIN';
        this.textContent = isRegisterMode
          ? 'Already have an account? Login'
          : 'Need an account? Register';
      };

      document.getElementById('auth-submit-btn').onclick = async function () {
        var username = document.getElementById('auth-user').value.trim();
        var password = document.getElementById('auth-pass').value;
        if (!username || !password)
          return await unAlert('Fill in all log credentials.');
        var url = isRegisterMode ? '/api/register' : '/api/login';
        log('Auth submit. endpoint:', url, 'user:', username);
        var xhr = new XMLHttpRequest();
        xhr.open('POST', BACKEND_URL + url, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.onreadystatechange = async function () {
          if (xhr.readyState === 4) {
            log('Auth XHR complete. status:', xhr.status);
            if (xhr.status === 200) {
              try {
                var data = JSON.parse(xhr.responseText);
                localStorage.setItem('token', data.token);
                localStorage.setItem('username', data.username);
                token = data.token;
                myUsername = data.username;
                applySavedPreferences();
                initApp();
              } catch (e) {
                log('Auth JSON parse error:', e);
                await unAlert('Server returned an invalid packet signature.');
              }
            } else {
              log('Auth failed. buffer:', xhr.responseText);
              try {
                var errData = JSON.parse(xhr.responseText);
                await unAlert(
                  'Server error: ' + (errData.error || 'Access Denied'),
                );
              } catch (e) {
                await unAlert('Structural connection failure.');
              }
            }
          }
        };
        xhr.send(JSON.stringify({ username: username, password: password }));
      };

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
          socket.send(JSON.stringify({ type: 'auth', token: token }));
        };
        socket.onmessage = async function (event) {
          var data = JSON.parse(event.data);
          log('Incoming packet:', data.type);
          if (data.type === 'terminated') {
              if (showTimeoutCountdown(data.timeout_until, data.reason)) return
              await unAlert(data.reason || "Session expired.")
              return
          }
          if (data.type === 'auth_success') {
            if (data.userRoles.role.role && isAdminUser(data.userRoles)) {
              show('#kick-all-btn');
            }
            return;
          }
          if (data.type === 'error_alert') {
            await unAlert(data.message);
            return;
          }
          if (data.type === 'live_message') {
            if (data.channel === 'topic' && data.target) promoteTopic(data.target);
            if (
              data.channel === 'topic' &&
              currentMode === 'topic' &&
              currentHistoryIndex === 0 &&
              data.target === currentTarget
            )
              appendMessage(data.message);
            return;
          }
          if (data.type === 'message_reactions_update') {
            if (
              data.channel === 'topic' &&
              currentMode === 'topic' &&
              data.target === currentTarget
            ) {
              updateMessageReactions(data, socket);
            }
            return;
          }
          if (data.type === 'refresh_feed') {
            log('Broadcast: refresh_feed received.');
            loadHistory();
            return;
          }
          if (data.type === 'roster_update') {
            renderUserRoster(data.users);
            return;
          }
          if (data.type === 'topics_update') {
            renderTopicList(data.topics);
            if (data.user_roles) {
              userRoles = data.user_roles;
              log('Roles updated:', userRoles);
              if (isAdminUser(userRoles) || isModeratorUser(userRoles)) {
                document.querySelector('#mod-toggle-container').style.display =
                  'flex';
                localStorage.setItem('unreader-rank', 'mod');
              } else {
                localStorage.setItem('unreader-rank', 'user');
              }
            }
            if (data.topics && data.topics.length > 0 && !currentTarget) {
              switchChannel('topic', data.topics[0].slug);
            }
            return;
          }

          const scrShareWindow = document.querySelector('#scrshare-screen div');
          const scrShareDisplay = document.querySelector(
            '#scrshare-screen img',
          );
          if (data.type === 'scrshare_frame') {
            document.querySelector('#scrshare-screen').style = '';
            scrShareDisplay.src = data.frame;
            scrShareDisplay.alt = 'Screen shared by ' + data.sender;
            scrShareWindow.style =
              'aspect-ratio:' +
              scrShareDisplay.clientWidth +
              '/' +
              scrShareDisplay.clientHeight +
              ';';
          } else if (data.type === 'scrshare_error') {
            stopStream();
            await unAlert(data.error);
          }
          if (currentHistoryIndex === 0) loadHistory();
        };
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

        for (var i = 0; i < userList.length; i++) {
          var u = userList[i];
          if (u.username === 'system') continue;
          log('Received user', u);
          var div = document.createElement('div');
          div.className = 'roster-user';
          div.style.display = 'flex';
          div.style.justifyContent = 'space-between';
          div.style.alignItems = 'center';
          var span = document.createElement('span');
          span.className = 'roster-name';
          var un = document.createElement('a');
          un.textContent = u.username;
          var context = document.createElement('a');
          context.style = 'padding-left:5px;';
          context.textContent = u.screensharing
            ? '(LIVE)'
            : u.mode === 'public'
              ? '(Global)'
              : u.mode === 'dm'
                ? '(DM @' + u.target + ')'
                : u.mode === 'topic'
                  ? '(Topics)'
                  : u.mode === 'rekindle'
                    ? '(reKindle)'
                    : u.mode === 'readium'
                      ? '(Readium!)'
                      : '(Neighborhood)';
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
              else if (user.mode === 'public')
                document.location.href = '/chat/chat.html';
              // else if (user.mode === "dm") document.location.href = '/chat/chat.html?dm=' + user.target
              // else if (user.mode === 'topic') document.location.href = '/topics/topics.html';
              else if (user.mode === 'rekindle')
                document.location.href = '/rekindle/rekindle.html';
              else if (user.mode === 'readium')
                document.location.href = '/readium/readium.html';
              else document.location.href = '/roles/neighbourhood.html';
            };
          })(u);
          div.appendChild(span);
          log(
            'Showing online user: ' +
              u.username +
              (u.mode === 'public'
                ? ' (Global)'
                : u.mode === 'dm'
                  ? ' (DM @' + u.target + ')'
                  : u.mode === 'topic'
                    ? ' (Topics)'
                    : u.mode === 'rekindle'
                      ? ' (ReKindle)'
                      : u.mode === 'readium'
                        ? ' (Readium!)'
                        : ' (Neighborhood)') +
              ' who ' +
              (userRoles.role.role &&
              (isAdminUser(userRoles) || isModeratorUser(userRoles)) &&
              u.username !== myUsername
                ? 'can'
                : 'cannot') +
              ' be kicked. They are live: ' +
              u.screensharing,
          );
          if (
            u.username !== myUsername &&
            userRoles.role.role &&
            (isAdminUser(userRoles) ||
              (isModeratorUser(userRoles) && !isAdminUser(userRoles)))
          ) {
            const username = u.username;
            var kick = document.createElement('button');
            kick.className = 'paper-btn';
            kick.textContent = 'KICK';
            kick.onclick = function () {
              kickUser(username);
            };
            div.appendChild(kick);
          }
          container.appendChild(div);
        }
      }

      function watchStream(username) {
        screenShareReceivingInterval = setInterval(() => {
          socket.send(
            JSON.stringify({ type: 'scrshare_receive', sender: username }),
          );
        }, 1000);
      }

      function stopStream() {
        clearInterval(screenShareReceivingInterval);
        document.querySelector('#scrshare-screen').style = 'display:none;';
      }

      function renderTopicList(topics) {
        var container = document.getElementById('topic-list');
        container.innerHTML = '';
        for (var i = 0; i < topics.length; i++) {
          var t = topics[i];
          var div = document.createElement('div');
          div.className = 'nav-item';
          div.id = 'nav-topic-' + t.slug;
          div.textContent = '# ' + t.title;
          (function (slug) {
            div.onclick = function () {
              switchChannel('topic', slug);
            };
          })(t.slug);
          if (currentTarget === t.slug) {
            div.className = 'nav-item nav-item-active';
          }
          container.appendChild(div);
        }
      }

      function promoteTopic(slug) {
        var container = document.getElementById('topic-list');
        var item = document.getElementById('nav-topic-' + slug);
        if (!container || !item || container.firstChild === item) return;
        container.insertBefore(item, container.firstChild);
      }

      function triggerCreateTopic() {
        var inp = document.getElementById('topic-target-input');
        var title = inp.value.trim();
        if (!title) return;
        if (socket && socket.readyState === WebSocket.OPEN) {
          log('Sending create_topic request.');
          socket.send(JSON.stringify({ type: 'create_topic', title: title }));
        }
        inp.value = '';
      }

      function switchChannel(mode, target) {
        log('Switching topic room. target:', target);
        currentMode = 'topic';
        currentTarget = target || '';
        currentHistoryIndex = 0;

        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              type: 'switch_context',
              mode: 'topic',
              target: target,
            }),
          );
        }

        var items = document.getElementsByClassName('nav-item');
        for (var i = 0; i < items.length; i++) items[i].className = 'nav-item';
        var node = document.getElementById('nav-topic-' + target);
        if (node) node.className = 'nav-item nav-item-active';
        loadHistory();
      }

      function appendMessage(data) {
        log('APPEND_MESSAGE payload details:', JSON.stringify(data));
        var chatWrapper = document.getElementById('chat-scroll-wrapper');
        var containerDiv = document.createElement('div');
        containerDiv.className = 'message-container';
        var msgDiv = document.createElement('div');
        msgDiv.id = 'msg-id-' + data.id;
        var effectiveUsername = data.username || data.sender || 'UNKNOWN_NODE';
        var isMe = effectiveUsername === myUsername;
        msgDiv.style.float = isMe ? 'right' : 'left';
        msgDiv.style.cssText += data.role.style;

        var styleClass = 'message ';
        if (data.is_deleted) styleClass += 'purged-msg';
        else {
          styleClass += isMe ? 'my-msg' : 'other-msg';
        }
        styleClass += ` ${data.role.class || ''}`;
        msgDiv.className = styleClass;
        applyMessageBackground(msgDiv, effectiveUsername);

        var timeStr = formatTimeToken(data.timestamp);
        var meta = document.createElement('div');
        meta.className = 'message-meta';
        meta.style.cursor = 'pointer';
        var nameDisplay = (data.role.prefix || '') + ' @' + effectiveUsername;
        meta.appendChild(createProfilePicture(data.image_data));
        meta.appendChild(
          document.createTextNode(nameDisplay.trim() + ' • ' + timeStr),
        );
        (function (username) {
          meta.onclick = function () {
            openProfileModal(username);
          };
        })(effectiveUsername);

        var txtBody = document.createElement('div');
        txtBody.className = 'message-text';
        msgDiv.appendChild(meta);
        msgDiv.appendChild(txtBody);

        if (data.is_deleted) {
          txtBody.innerHTML = '<em>[MESSAGE PURGED]</em>';
        } else {
          txtBody.innerHTML = censor(parseMarkup(data.content));
          if (isMe && data.id !== -1) {
            var selfDelBtn = document.createElement('button');
            selfDelBtn.className = 'user-delete-btn';
            selfDelBtn.textContent = 'X';
            selfDelBtn.onclick = async function () {
              if (await unConfirm('Delete message?'))
                sendModAction('mod_delete', data.id);
            };
            msgDiv.appendChild(selfDelBtn);
          }
        }
        containerDiv.appendChild(msgDiv);
        renderMessageReactions(containerDiv, data, socket);
        injectModTray(containerDiv, data, isMe);
        chatWrapper.appendChild(containerDiv);
        chatWrapper.scrollTop = chatWrapper.scrollHeight;
      }

      function injectModTray(targetNode, data, isMe) {
        if (
          !(isAdminUser(userRoles) || isModeratorUser(userRoles)) ||
          !modModeActive ||
          data.id === -1
        )
          return;
        var trayDiv = document.createElement('div');
        trayDiv.className = 'mod-action-tray';
        trayDiv.style.float = isMe ? 'right' : 'left';
        trayDiv.style.clear = 'both';

        if (!data.is_deleted) {
          var dBtn = document.createElement('button');
          dBtn.className = 'mod-tray-btn';
          dBtn.textContent = 'PURGE';
          dBtn.onclick = async function () {
            var r = isAdminUser(userRoles)
              ? "Admin doesn't need any reasons"
              : await unPrompt('Reason for purge?');
            if (r !== null) sendModAction('mod_delete', data.id, r);
          };
          trayDiv.appendChild(dBtn);
        } else {
          if (
            userRoles.role.role &&
            (isAdminUser(userRoles) ||
              (isModeratorUser(userRoles) && data.deleted_by === myUsername))
          ) {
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
        socket.send(
          JSON.stringify({
            type: type,
            id: id,
            channel: currentMode,
            reason: reason,
          }),
        );
      }

      async function kickUser(username) {
        if (!socket || socket.readyState !== WebSocket.OPEN)
          return await unAlert('Socket offline.');
        var reason = isAdminUser(userRoles)
          ? "Admin doesn't need any reasons"
          : await unPrompt('Reason for kick?');
        if (!isAdminUser(userRoles) && !reason) return;
        var payload = {
          type: 'mod_kick',
          target: username,
          reason: reason,
        };
        log('Sending mod_kick packet for:', username, payload);
        socket.send(JSON.stringify(payload));
      }

      function kickAllUsers() {
        for (const user of onlineUsers) {
          const username = user.username;
          if (
            username === myUsername ||
            (user.userRoles.role.role && isAdminUser(user.userRoles))
          )
            continue;
          kickUser(username);
        }
      }

      function jumpPage(val) {
        currentHistoryIndex = Math.max(0, currentHistoryIndex + val);
        loadHistory();
      }

      function loadHistory() {
        if (!currentTarget) {
          document.getElementById('chat-scroll-wrapper').innerHTML =
            '<div style="padding:20px; text-align:center; font-style:italic; font-size:12px;">Please select or create a topic from the sidebar.</div>';
          return;
        }
        log(
          'Refreshing topic data view. space:',
          currentMode,
          'target:',
          currentTarget,
          'index:',
          currentHistoryIndex,
        );
        var wrapper = document.getElementById('chat-scroll-wrapper');
        wrapper.innerHTML = '';
        var xhr = new XMLHttpRequest();
        var endpoint = '/topic-history?slug=' + currentTarget + '&index=';
        xhr.open('GET', BACKEND_URL + endpoint + currentHistoryIndex, true);
        if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4 && xhr.status === 200) {
            log('History stream synced.');
            var data = JSON.parse(xhr.responseText);
            document.getElementById('page-display-index').textContent =
              'PAGE: ' + currentHistoryIndex;
            for (var i = 0; i < data.length; i++) {
              appendMessage(data[i]);
            }
          }
        };
        xhr.send();
      }

      async function sendMessage() {
        var input = document.getElementById('content');
        var text = input.value.trim();
        if (!text || !socket || socket.readyState !== WebSocket.OPEN) return;
        if (!currentTarget)
          return await unAlert('Please select a topic room first.');
        log('Dispatching topic message.');
        socket.send(
          JSON.stringify({
            type: 'topic_message',
            content: text,
            target: currentTarget,
          }),
        );
        input.value = '';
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
        overlay.style.top =
          (window.pageYOffset ||
            document.documentElement.scrollTop ||
            document.body.scrollTop ||
            0) + 'px';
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
          document.getElementById('edit-background').value = p.message_background || 'none';
          document.getElementById('edit-show-peer-backgrounds').checked = peerMessageBackgroundsVisible();
          document.getElementById('change-pass-current').value = '';
          document.getElementById('change-pass-new').value = '';
          (function lockUnownedBackgrounds() {
            var xhr = new XMLHttpRequest();
            xhr.open('GET', BACKEND_URL + '/api/xp/inventory', true);
            xhr.setRequestHeader('Authorization', 'Bearer ' + token);
            xhr.onreadystatechange = function () {
              if (xhr.readyState !== 4 || xhr.status !== 200) return;
              var owned = [];
              try { owned = JSON.parse(xhr.responseText).backgrounds || []; } catch (e) { }
              var select = document.getElementById('edit-background');
              for (var i = 0; i < select.options.length; i++) {
                var option = select.options[i];
                var free = option.value === 'none' || option.value === 'dots' || option.value === 'ruled';
                option.disabled = !free && owned.indexOf(option.value) < 0;
              }
            };
            xhr.send();
          })();
        } else {
          document.querySelector('#info-edit-controls').style.display = 'none';
          show('#info-dm-btn');
        }

        if (isAdminUser(userRoles)) {
          show('#admin-controls');
          show('#admin-ban-btn');
          show('#admin-pardon-btn');
          show('#admin-timeout-btn');
          document.getElementById('admin-ban-btn').onclick = async function () {
            if (await unConfirm('Ban ' + p.username + '?'))
              socket.send(
                JSON.stringify({
                  type: 'mod_ban',
                  target: p.username,
                  reason: document
                    .getElementById('admin-action-note')
                    .value.trim(),
                }),
              );
          };
          document.getElementById('admin-pardon-btn').onclick = function () {
            socket.send(
              JSON.stringify({ type: 'mod_pardon', target: p.username }),
            );
          };
          document.getElementById('admin-timeout-btn').onclick =
            async function () {
              var dur = document.getElementById('admin-timeout-dur').value;
              var r = document.getElementById('admin-action-note').value.trim();
              if (!r && !isAdminUser(userRoles))
                return await unAlert('Moderators must provide a timeout note.');
              socket.send(
                JSON.stringify({
                  type: 'mod_timeout',
                  target: p.username,
                  duration: dur,
                  reason: r || undefined,
                }),
              );
            };
        } else if (
          userRoles.role.role &&
          isModeratorUser(userRoles) &&
          !isSelf
        ) {
          show('#admin-controls');
          hide('#admin-ban-btn');
          hide('#admin-pardon-btn');
          show('#admin-timeout-btn');
          document.getElementById('admin-timeout-btn').onclick =
            async function () {
              var dur = document.getElementById('admin-timeout-dur').value;
              var r = document.getElementById('admin-action-note').value.trim();
              if (!r)
                return await unAlert('Moderators must provide a timeout note.');
              socket.send(
                JSON.stringify({
                  type: 'mod_timeout',
                  target: p.username,
                  duration: dur,
                  reason: r,
                }),
              );
            };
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
        var background = document.getElementById('edit-background').value;
        setPeerMessageBackgroundsVisible(document.getElementById('edit-show-peer-backgrounds').checked);
        log('Sending profile update packet.');
        var xhr = new XMLHttpRequest();
        xhr.open('POST', BACKEND_URL + '/api/profile', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.setRequestHeader('Authorization', 'Bearer ' + token);
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4 && xhr.status === 200) {
            closeInfoModal();
            forgetMessageBackground(myUsername);
            loadHistory();
            openProfileModal(myUsername);
          } else if (xhr.readyState === 4) {
            var profileError = {};
            try { profileError = JSON.parse(xhr.responseText); } catch (e) { }
            unAlert(profileError.error || 'Could not save that profile.');
          }
        };
        xhr.send(
          JSON.stringify({
            bio: bio,
            location: loc,
            avatar_emoji: av,
            avatar_type: avatarType,
            image_data: imageData,
            message_background: background,
          }),
        );
      }

      async function submitPasswordChange() {
        var currentPass = document.getElementById('change-pass-current').value;
        var newPass = document.getElementById('change-pass-new').value;
        if (!currentPass || !newPass)
          return await unAlert('Please fill out both password fields.');
        log('Sending security parameter update packet.');
        var xhr = new XMLHttpRequest();
        xhr.open('POST', BACKEND_URL + '/api/change-password', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.setRequestHeader('Authorization', 'Bearer ' + token);
        xhr.onreadystatechange = async function () {
          if (xhr.readyState === 4) {
            var res = JSON.parse(xhr.responseText);
            if (xhr.status === 200 && res.success) {
              localStorage.setItem("token", res.token);
              token = res.token;
              window.location.reload();
              return;
            } else await unAlert(res.error || 'Failed to update password.');
          }
        };
        xhr.send(
          JSON.stringify({
            currentPassword: currentPass,
            newPassword: newPass,
          }),
        );
      }

      if (token && myUsername) {
        initApp();
      }
