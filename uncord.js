import { Client, Events, GatewayIntentBits } from 'discord.js';
import { pathToFileURL } from 'node:url';
import { log } from './shared.js';

let callback = msg => log('Discord bot received a message:', msg)
const channels = new Map();
const webhooks = new Map();
const channelIds = () => ({ general: process.env.DISCORD_CHANNEL_ID, memes: process.env.DISCORD_MEMES_CHANNEL_ID || '1507092945336012922', announcements: process.env.DISCORD_ANNOUNCEMENTS_CHANNEL_ID || '1522798303396237482' });
function channelKey(id) { return Object.keys(channelIds()).find(key => channelIds()[key] === id); }
const discordUsers = new Map();
const discordUsernames = new Map();

const dc = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  rest: { rejectOnRateLimit: ['/webhooks', '/channels/:id/messages'] },
})

function discordErrorDetails(error) {
  return JSON.stringify({ name: error.name, code: error.code, status: error.status, message: error.message, method: error.method, url: error.url });
}

function rememberDiscordUser(user, member) {
  if (!user || !user.id || !user.username || user.bot) return null;
  const nickname = member && member.nickname ? member.nickname : null;
  const record = {
    id: user.id,
    username: user.username,
    nickname,
    display_name: nickname || user.globalName || user.displayName || user.username,
    avatar_url: user.displayAvatarURL({ extension: 'png', size: 64 }),
  };
  const previous = discordUsers.get(record.id);
  if (previous && discordUsernames.get(previous.username.toLowerCase()) === record.id)
    discordUsernames.delete(previous.username.toLowerCase());
  discordUsers.delete(record.id);
  discordUsers.set(record.id, record);
  discordUsernames.set(record.username.toLowerCase(), record.id);
  if (discordUsers.size > 200) {
    const oldestId = discordUsers.keys().next().value;
    const oldest = discordUsers.get(oldestId);
    discordUsers.delete(oldestId);
    if (oldest && discordUsernames.get(oldest.username.toLowerCase()) === oldestId)
      discordUsernames.delete(oldest.username.toLowerCase());
  }
  return record;
}

// One line that carries both identities: the nickname this server gave the
// member (when there is one) and the real Discord handle, which never changes
// per server and is what mentions and profile lookups use.
function discordIdentity(user, member) {
  if (!user) return 'Discord user';
  const real = String(user.username || 'unknown');
  const nickname = member && member.nickname ? member.nickname : null;
  const shown = nickname || user.globalName || user.displayName || real;
  return shown.toLowerCase() === real.toLowerCase() ? real : `${shown} (${real})`;
}

function resolveDiscordMentions(content) {
  const userIds = [];
  const resolvedContent = String(content || '').replace(/(^|[^A-Za-z0-9_.])@([A-Za-z0-9_.-]{2,32})\b/g, (match, before, username) => {
    const userId = discordUsernames.get(username.toLowerCase());
    if (!userId) return match;
    if (userIds.indexOf(userId) < 0) userIds.push(userId);
    return `${before}<@${userId}>`;
  }).replace(/<@!?([0-9]+)>/g, (match, userId) => {
    if (!discordUsers.has(userId)) return match;
    if (userIds.indexOf(userId) < 0) userIds.push(userId);
    return `<@${userId}>`;
  });
  return { content: resolvedContent, userIds };
}

dc.on(Events.Error, error => log('Discord gateway error:', discordErrorDetails(error)));
dc.rest.on('rateLimited', info => log(`Discord rate limited: route=${info.route} global=${info.global} retryAfter=${info.retryAfter}ms`));
dc.on('warn', warning => log('Discord gateway warning:', warning));
dc.on('shardDisconnect', (event, shardId) => log(`Discord shard disconnected: shard=${shardId} code=${event.code} reason=${event.reason || '(none)'}`));
dc.on('shardReconnecting', shardId => log(`Discord shard reconnecting: shard=${shardId}`));
dc.on('shardResume', (shardId, replayed) => log(`Discord shard resumed: shard=${shardId} replayed=${replayed}`));

function formatDiscordMessage(message) {
  const attachments = [...message.attachments.values()].map(file => file.url);
  const raw = [message.cleanContent || message.content || '', ...attachments].filter(Boolean).join('\n');
  const isBridge = !!message.webhookId && [...webhooks.values()].some(hook => hook.id === message.webhookId);
  const match = raw.match(/^\[([^\]]+)\]:\s*([\s\S]*)$/);
  const member = message.member || null;
  const identity = discordIdentity(message.author, member);
  rememberDiscordUser(message.author, member);
  const mentionedUsers = message.mentions.members && message.mentions.members.size
    ? [...message.mentions.members.values()].map(m => rememberDiscordUser(m.user, m)).filter(Boolean)
    : [...message.mentions.users.values()].map(user => rememberDiscordUser(user)).filter(Boolean);
  const referenced = message.referencedMessage;
  const referencedRaw = referenced && (referenced.cleanContent || referenced.content || '');
  const referencedMatch = referencedRaw && referencedRaw.match(/^\[([^\]]+)\]:\s*([\s\S]*)$/);
  return {
    id: message.id,
    channel: channelKey(message.channelId),
    username: match ? match[1] : identity,
    sender: match ? match[1] : identity,
    discord_user_id: message.author.id,
    discord_display_name: member ? member.displayName : message.author.displayName,
    discord_nickname: member ? member.nickname : null,
    discord_username: message.author.username,
    avatar_url: message.author.displayAvatarURL({ extension: 'png', size: 64 }),
    mentioned_users: mentionedUsers,
    reply_to: message.reference && message.reference.messageId ? {
      id: message.reference.messageId,
      username: referencedMatch ? referencedMatch[1] : referenced ? discordIdentity(referenced.author, referenced.member) : 'Discord user',
      content: referenced ? (referencedMatch ? referencedMatch[2] : referencedRaw) : '',
      unavailable: !referenced,
    } : null,
    is_unreader_account: isBridge || !!match,
    content: match ? match[2] : raw,
    timestamp: message.createdTimestamp,
    discord_url: message.url,
    isMe: false,
    role: {},
    reactions: [],
  };
}

dc.on(Events.MessageCreate, async msg => {
  if (!channelKey(msg.channelId)) return;
  if (msg.author.id === dc.user.id || (msg.webhookId && [...webhooks.values()].some(hook => hook.id === msg.webhookId))) return;
  if (msg.reference && msg.reference.messageId) { try { msg.referencedMessage = await msg.fetchReference(); } catch {} }
  log(`Discord inbound: channel=${msg.channelId} user=${msg.author.username} id=${msg.id} attachments=${msg.attachments.size}`);
  switch (channelKey(msg.channelId) === 'announcements' ? '' : msg.content.trim().toLowerCase()) {
    case 'all hail the great tockdev!':
      msg.reply(':saluting_face:')
      return
    case 'all hail the great kodigaming!':
      msg.reply(':saluting_face:')
      return
    case 'all hail the great lmaokasdf123!':
      msg.reply(':saluting_face:')
      return
    case 'interlope':
      msg.reply('TO T.D, K.G and L.K')
      msg.reply('/portal-2d.html')
      msg.reply('console: INTERLOPE')
      msg.reply('Uncaught Error: Unknown command: INTERLOPE')
      msg.reply('    get https://unreader-2lz0.onrender.com/interlope.js:9')
      msg.reply('console: get("s.interlope.pull:27015")')
      msg.reply({
        files: [{
          attachment: 'https://static.wikitide.net/interloperwiki/3/33/Uman.jpg',
          name: 'Uman.jpg',
        }],
      })
      return
    default:
      try { callback(formatDiscordMessage(msg)); }
      catch (error) { log('Discord inbound relay callback failed:', discordErrorDetails(error)); }
  }
})

export async function initDiscord(inboundCallback) {
  log(`Discord login starting: token=${process.env.DISCORD_TOKEN ? 'configured' : 'missing'} channel=${process.env.DISCORD_CHANNEL_ID || 'missing'}`);
  await dc.login(process.env.DISCORD_TOKEN)
  log(`Discord login accepted: bot=${dc.user?.tag || dc.user?.username || 'unknown'}`);
  callback = inboundCallback
  return {
    history: async function (key = 'general') {
      const general = channels.get(key);
      if (!general) throw new Error('Discord channel is not ready.');
      log('Discord history request: latest 5');
      const messages = [...(await general.messages.fetch({ limit: 5 })).values()];
      await Promise.all(messages.map(async message => { if (message.reference && message.reference.messageId) { try { message.referencedMessage = await message.fetchReference(); } catch {} } }));
      return messages.reverse().map(formatDiscordMessage);
    },
    profile: async function (userId) {
      const user = await dc.users.fetch(userId);
      // The member object carries this server's nickname; fall back to the last
      // nickname we saw in a message when the guild lookup is unavailable.
      const guild = dc.guilds.cache.first();
      let member = null;
      if (guild) { try { member = await guild.members.fetch(userId); } catch { member = null; } }
      const known = discordUsers.get(userId);
      const nickname = member && member.nickname ? member.nickname : (known && known.nickname) || null;
      log(`Discord profile request: id=${userId}`);
      return {
        username: user.username,
        nickname,
        display_name: nickname || user.globalName || user.displayName || user.username,
        avatar_url: user.displayAvatarURL({ extension: 'png', size: 128 }),
      };
    },
    send: async function (payload) {
      const key = payload.channel || 'general';
      if (key !== 'general' && key !== 'memes') throw new Error('Channel is read-only or invalid.');
      const channel = channels.get(key);
      if (!channel) throw new Error('Discord channel is not ready.');
      const hook = webhooks.get(key);
      const resolved = resolveDiscordMentions(payload.content);
      const allowedMentions = { parse: [], users: resolved.userIds };
      let quote = '';
      if (payload.replyTo) {
        const reference = await channel.messages.fetch(payload.replyTo);
        const excerpt = String(reference.cleanContent || reference.content || '[attachment]').replace(/[\r\n]+/g, ' ').slice(0, 150);
        quote = `> Replying to ${discordIdentity(reference.author, reference.member)}: ${excerpt}\n> ${reference.url}\n\n`;
      }
      // Discord webhooks do not support native message references. A link to the
      // verified target preserves reply context while retaining the user's avatar.
      if (hook) {
        const options = { content: quote + resolved.content, username: payload.username, allowedMentions };
        if (payload.avatarURL) options.avatarURL = payload.avatarURL;
        try { return await hook.send(options); }
        catch (error) {
          if (options.avatarURL && error.status === 400) { delete options.avatarURL; return hook.send(options); }
          throw error;
        }
      }
      return channel.send({ content: `[${payload.username}]: ${resolved.content}`, allowedMentions,
        ...(payload.replyTo ? { reply: { messageReference: payload.replyTo, failIfNotExists: true } } : {}) });
    },
    ready: await new Promise((resolve, reject) => {
      const ready = async client => {
        try {
          for (const [key, id] of Object.entries(channelIds())) {
            if (!id) continue;
            try {
              const channel = await client.channels.fetch(id);
              if (!channel || !channel.messages) throw new Error('Channel is unavailable');
              channels.set(key, channel);
              if (key !== 'announcements') {
                try {
                  const hooks = await channel.fetchWebhooks();
                  const hook = hooks.find(item => item.name === 'UnReader account bridge' && item.token) || await channel.createWebhook({ name: 'UnReader account bridge' });
                  webhooks.set(key, hook);
                } catch (error) { log(`Discord webhook unavailable for ${key}:`, discordErrorDetails(error)); }
              }
            } catch (error) { log(`Discord channel unavailable: ${key}`, discordErrorDetails(error)); }
          }
          resolve(true);
        } catch (error) { reject(error); }
      };
      if (dc.isReady()) ready(dc); else dc.once(Events.ClientReady, ready);
    })
  }
}

// Mirror a suggestion through the bot when no dedicated webhook is configured.
// Keep mention parsing disabled because suggestion content is user supplied.
export async function sendSuggestionEmbed(embed, channelId) {
  if (!channelId || !dc.isReady()) return false;
  try {
    const channel = await dc.channels.fetch(String(channelId));
    if (!channel || typeof channel.send !== 'function') {
      log(`Discord suggestion delivery skipped: channel=${channelId} is unavailable or not text-capable.`);
      return false;
    }
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    log(`Discord suggestion delivered through bot: channel=${channelId}`);
    return true;
  } catch (error) {
    log(`Discord suggestion delivery failed through bot: channel=${channelId} ${discordErrorDetails(error)}`);
    return false;
  }
}

// Standalone test (portable main-module check; `import.meta.main` needs Node 24+)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bot = await initDiscord(message => log(message.content))
  // bot.send('un-cord is up and running!')
}
