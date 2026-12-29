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
        if (!sourceUrl) { if (callback) callback(''); return; }
        if (discordUpscaledProfilePictures[sourceUrl]) { if (callback) callback(discordUpscaledProfilePictures[sourceUrl]); return; }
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
          class: ''
        },
        is_banned: false,
        timeout_until: 0,
        last_ip: null
      };

      function isAdminUser(roles) {
        return !!(roles && (roles.is_admin || (roles.role && roles.role.role === 'admin')));
      }

      function isModeratorUser(roles) {
        return !!(roles && (roles.is_moderator || (roles.role && roles.role.role === 'moderator')));
      }

      document.getElementById("auth-toggle").onclick = function () {
        isRegisterMode = !isRegisterMode;
        log("Auth mode toggled. isRegisterMode:", isRegisterMode);
        document.getElementById("auth-title").textContent = isRegisterMode ?
          "REGISTER" :
          "LOGIN";
        this.textContent = isRegisterMode ?
          "Already have an account? Login" :
          "Need an account? Register";
      };

      document.getElementById("auth-submit-btn").onclick = async function () {
        var username = document.getElementById("auth-user").value.trim();
        var password = document.getElementById("auth-pass").value;
        if (!username || !password)
          return await unAlert("Fill in all log credentials.");
        var url = isRegisterMode ? "/api/register" : "/api/login";
        log("Auth submit. endpoint:", url, "user:", username);
        var xhr = new XMLHttpRequest();
        xhr.open("POST", BACKEND_URL + url, true);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.onreadystatechange = async function () {
          if (xhr.readyState === 4) {
            log("Auth XHR complete. status:", xhr.status);
            if (xhr.status === 200) {
              try {
                var data = JSON.parse(xhr.responseText);
                localStorage.setItem("token", data.token);
                localStorage.setItem("username", data.username);
                token = data.token;
                myUsername = data.username;
                applySavedPreferences();
                initApp(false);
              } catch (e) {
                log("Auth JSON parse error:", e);
                await unAlert("Server returned an invalid packet signature.");
              }
            } else {
              log("Auth failed. buffer:", xhr.responseText);
              try {
                var errData = JSON.parse(xhr.responseText);
                await unAlert("Server error: " + (errData.error || "Access Denied"));
              } catch (e) {
                await unAlert("Structural connection failure.");
              }
            }
          }
        };
        xhr.send(JSON.stringify({
          username: username,
          password: password
        }));
      };

      function initApp(secondTry) {
        log("Booting application logic layers.");
        document.getElementById("auth-screen").style.display = "none";
        document.getElementById("user-display").textContent = "@" + myUsername;

        if (socket) {
          try {
            socket.close();
          } catch (e) { }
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
        const scrShareWindow = document.querySelector('#scrshare-screen div');
        const scrShareDisplay = document.querySelector('#scrshare-screen img');
        scrShareDisplay.onload = function () {
          fitDiscordSharedScreen(scrShareWindow, scrShareDisplay);
        };
        socket.onmessage = async function (event) {
          var data = JSON.parse(event.data);
          log("Incoming packet:", data.type);
          if (data.type === "terminated") {
            await unAlert(data.reason || "Session expired.");
            localStorage.clear();
            window.location.reload();
            return;
          }
          if (data.type === "auth_success") {
            if (isAdminUser(data.userRoles)) {
              show('#kick-all-btn')
            }
            socket.send(JSON.stringify({ type: 'switch_context', mode: 'discord', target: currentTarget }));
            loadDiscordHistory();
            return;
          }
          if (data.type === "error_alert") {
            await unAlert(data.message);
            return;
          }
          if (data.type === "roster_update") {
            renderUserRoster(data.users);
            return;
          }
          if (data.type === "topics_update") {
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
            return;
          }
          if (data.type === "discord_message") {
            if ((data.message.channel || 'general') === currentTarget) appendMessage(data.message);
            return;
          }
          if (data.type === 'discord_send_success') {
            markDiscordMessageSent(data);
            return;
          }

          if (data.type === 'scrshare_frame') {
            document.querySelector('#scrshare-screen').style = '';
            scrShareDisplay.src = data.frame;
            scrShareDisplay.alt = 'Screen shared by ' + data.sender;
            fitDiscordSharedScreen(scrShareWindow, scrShareDisplay);
          } else if (data.type === 'scrshare_error') {
            stopStream();
            await unAlert(data.error);
          }
        };
        let exit = false;
        socket.onclose = function () {
          log("WS Link disconnected");
          if (!secondTry || secondTry === false)
            setTimeout(initApp, 5000, true);
          else
            exit = true;
        }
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
        if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'switch_context', mode: 'discord', target: currentTarget }));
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

      let screenShareReceivingInterval;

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

        for (var i = 0; i < userList.length; i++) {
          var u = userList[i];
          if (u.username === "system") continue;
          log('Received user', u)
          var div = document.createElement("div");
          div.className = "roster-user";
          div.style.display = "flex";
          div.style.justifyContent = "space-between";
          div.style.alignItems = "center";
          var span = document.createElement("span");
          span.className = "roster-name";
          var un = document.createElement("a");
          un.textContent = u.username;
          var context = document.createElement("a");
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
              else if (user.mode === "topic") document.location.href = '/topics/topics.html';
              else if (user.mode === "rekindle") document.location.href = '/rekindle/rekindle.html';
              else if (user.mode === "readium") document.location.href = '/readium/readium.html';
              else document.location.href = '/roles/neighbourhood.html';
            };
          })(u);
          div.appendChild(span);
          log("Showing online user: " + u.username +
            (u.mode === "discord" ? " (Un-Cord)" : u.mode === "public" ? " (Global)" : u.mode === "dm" ? " (DM @" + u.target + ")" : u.mode === "topic" ? " (Topics)" : u.mode === "rekindle" ? " (ReKindle)" : u.mode === "readium" ? " (Readium!)" : " (Neighborhood)") +
            " who " + (userRoles.role.role && (isAdminUser(userRoles) || isModeratorUser(userRoles)) &&
              u.username !== myUsername ? "can" : "cannot") + " be kicked. They are live: " + u.screensharing);
          if (u.username !== myUsername &&
            userRoles.role.role && (isAdminUser(userRoles) ||
              (isModeratorUser(userRoles) &&
                !isAdminUser(userRoles)))) {
            const username = u.username;
            var kick = document.createElement("button");
            kick.className = "paper-btn";
            kick.textContent = "KICK";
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
          socket.send(JSON.stringify({ type: 'scrshare_receive', sender: username }))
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
          rememberDiscordUser({ id: data.discord_user_id, username: data.discord_username, display_name: data.discord_display_name || data.discord_username });
        }
        (data.mentioned_users || []).forEach(rememberDiscordUser);
        msgDiv.dataset.username = effectiveUsername;
        var isMe = data.isMe !== undefined ? data.isMe : effectiveUsername === myUsername;
        msgDiv.style.float = isMe ? "right" : "left";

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
            } catch (error) { log('Discord profile picture lookup failed:', error); }
          };
          profileXhr.send();
        }
        meta.appendChild(document.createTextNode(nameDisplay.trim()/*  + " • " + timeStr */));
        (function (username) {
          meta.onclick = function () {
            if (data.discord_user_id && !data.isMe && !data.is_unreader_account) openDiscordProfileModal(data);
            else openProfileModal(username);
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
          quote.textContent = data.reply_to.unavailable
            ? 'Reply to a Discord message'
            : 'Reply to @' + data.reply_to.username + ': ' + String(data.reply_to.content || '').replace(/\s+/g, ' ').slice(0, 180);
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
        socket.send(
          JSON.stringify({
            type: type,
            id: id,
            channel: currentMode,
            reason: reason,
          }),
        );
      }

      async function kickUser(username, reason = null) {
        if (!socket || socket.readyState !== WebSocket.OPEN)
          return await unAlert('Socket offline.');
        if (reason === null) {
          reason = isAdminUser(userRoles) ? 'Admin doesn\'t need any reasons' : await unPrompt('Reason for kick?');
          if (userRoles.role.role && !isAdminUser(userRoles) && !reason) return;
        }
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
          if (user.userRoles.role.role && (username === myUsername || isAdminUser(user.userRoles))) continue;
          kickUser(username);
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
          content: replyTarget.content,
        } : null;
        socket.send(
          JSON.stringify({
            type: "discord_message",
            channel: currentTarget,
            content: text,
            client_message_id: clientMessageId,
            reply_to_id: replyTarget ? replyTarget.id : null,
            reply_to: reply,
          }),
        );
        appendMessage({
          content: text,
          username: myUsername,
          isMe: true,
          client_message_id: clientMessageId,
          reply_to: reply,
        })
        input.value = "";
        clearDiscordReplyTarget();
        document.getElementById('discord-mention-list').hidden = true;
      }

      // -----------------------------------------------------------------
      const sendBtn = document.querySelector("#send")
      const msgInput = document.querySelector("#content")
      let enterPressed = false
      sendBtn.onclick = sendMessage;
      msgInput.onkeydown = function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          enterPressed = true
          e.preventDefault();
          sendBtn.classList.add('shadow-pressed')
          sendMessage();
        }
      };
      msgInput.onkeyup = function (e) {
        if (e.key === "Enter" && !e.shiftKey && enterPressed) {
          sendBtn.classList.remove('shadow-pressed')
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
          display_name: user.display_name || user.username,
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
        var users = Object.keys(knownDiscordUsers).map(function (id) { return knownDiscordUsers[id]; })
          .filter(function (user) { return user.username.toLowerCase().indexOf(query) >= 0; })
          .slice(0, 8);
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
        replyButton.onclick = function () { setDiscordReplyTarget(data); };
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
          show('#modal-overlay')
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
        if (p.profile_source === 'discord') hide('#info-dm-btn');
        else if (p.username !== myUsername) show('#info-dm-btn');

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
          show('#admin-controls')
          show('#admin-ban-btn')
          show('#admin-pardon-btn')
          show('#admin-timeout-btn')
          document.getElementById("admin-ban-btn").onclick = async function () {
            if (await unConfirm("Ban " + p.username + "?"))
              socket.send(JSON.stringify({
                type: "mod_ban",
                target: p.username,
                reason: document.getElementById("admin-action-note").value.trim(),
              }));
          };
          document.getElementById("admin-pardon-btn").onclick = function () {
            socket.send(
              JSON.stringify({
                type: "mod_pardon",
                target: p.username
              }),
            );
          };
          document.getElementById("admin-timeout-btn").onclick = async function () {
            var dur = document.getElementById("admin-timeout-dur").value;
            var r = document.getElementById("admin-action-note").value.trim();
            if (!r && !isAdminUser(userRoles))
              return await unAlert("Moderators must provide a timeout note.");
            socket.send(
              JSON.stringify({
                type: "mod_timeout",
                target: p.username,
                duration: dur,
                reason: r || undefined,
              }),
            );
          };
        } else if (userRoles.role.role && isModeratorUser(userRoles) && !isSelf) {
          show('#admin-controls')
          hide('#admin-ban-btn')
          hide('#admin-pardon-btn')
          show('#admin-timeout-btn')
          document.getElementById("admin-timeout-btn").onclick = async function () {
            var dur = document.getElementById("admin-timeout-dur").value;
            var r = document.getElementById("admin-action-note").value.trim();
            if (!r)
              return await unAlert("Moderators must provide a timeout note.");
            if (r)
              socket.send(
                JSON.stringify({
                  type: "mod_timeout",
                  target: p.username,
                  duration: dur,
                  reason: r,
                }),
              );
          };
        } else {
          hide('#admin-controls')
        }
        if (isSelf || p.is_admin) {
          hide('#admin-ban-btn');
          hide('#admin-timeout-btn');
        }
        show('#modal-overlay')
      }

      function closeInfoModal() {
        hide('#modal-overlay')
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

      async function submitPasswordChange() {
        var currentPass = document.getElementById("change-pass-current").value;
        var newPass = document.getElementById("change-pass-new").value;
        if (!currentPass || !newPass)
          return await unAlert("Please fill out both password fields.");
        log("Sending security parameter update packet.");
        var xhr = new XMLHttpRequest();
        xhr.open("POST", BACKEND_URL + "/api/change-password", true);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.setRequestHeader("Authorization", "Bearer " + token);
        xhr.onreadystatechange = async function () {
          if (xhr.readyState === 4) {
            var res = JSON.parse(xhr.responseText);
            if (xhr.status === 200 && res.success) {
              localStorage.setItem("token", res.token);
              token = res.token;
              window.location.reload();
              return;
            } else await unAlert(res.error || "Failed to update password.");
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
        initApp(false);
      }
