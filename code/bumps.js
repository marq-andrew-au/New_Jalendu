const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');

let { version } = require('../environment.json');
const { ids } = require('../config.json');

const bumpsPath = path.join(__dirname, '..', 'data', 'bumps.json');
const ACTIVE_BUMPER_DAYS = 7;

let bumps = {};
let saveQueue = Promise.resolve();
let isSaving = false;
let lastRawContent = '';
let reloadTimeout;
let saveCooldownTimeout;

function reviver(key, value) {
  if (typeof value === 'string' && key.toLowerCase().includes('time')) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed;
  }
  return value;
}

// Initial synchronous load on startup
try {
  lastRawContent = fs.readFileSync(bumpsPath, 'utf8');
  bumps = JSON.parse(lastRawContent, reviver);
} catch (err) {
  if (err.code === 'ENOENT') {
    console.warn('bumps.json not found — starting with empty data.');
  } else {
    console.error('Failed to read or parse bumps.json:', err);
  }
}

async function load() {
  try {
    const fileContent = await fsPromises.readFile(bumpsPath, 'utf8');
    if (fileContent === lastRawContent) return;

    const parsed = JSON.parse(fileContent, reviver);

    for (const key of Object.keys(bumps)) {
      delete bumps[key];
    }
    Object.assign(bumps, parsed);
    lastRawContent = fileContent;

    console.log('Reloaded bumps.json successfully.');
  } catch (err) {
    if (err.code === 'ENOENT') {
      console.warn('bumps.json not found — keeping current data in memory.');
    } else {
      console.error('Failed to read or parse bumps.json (keeping previous data in memory):', err);
    }
  }
}

function save() {
  saveQueue = saveQueue
    .then(async () => {
      clearTimeout(saveCooldownTimeout);
      isSaving = true;

      const json = JSON.stringify(bumps, null, 2);
      const tempPath = `${bumpsPath}.tmp`;

      await fsPromises.mkdir(path.dirname(bumpsPath), { recursive: true });
      await fsPromises.writeFile(tempPath, json, 'utf8');
      await fsPromises.rename(tempPath, bumpsPath);

      lastRawContent = json;
    })
    .catch(err => console.error('Failed to save bumps.json:', err))
    .finally(() => {
      saveCooldownTimeout = setTimeout(() => {
        isSaving = false;
      }, 500);
    });

  return saveQueue;
}

// Watch the data directory for manual edits to bumps.json
fs.mkdirSync(path.dirname(bumpsPath), { recursive: true });
fs.watch(path.dirname(bumpsPath), (eventType, filename) => {
  if (filename === path.basename(bumpsPath) && !isSaving) {
    clearTimeout(reloadTimeout);
    reloadTimeout = setTimeout(() => {
      load();
    }, 500);
  }
});

function extractMessageText(message) {
  if (message.content) return message.content;

  const embed = message.embeds?.[0];
  if (embed) {
    const parts = [];
    if (embed.title) parts.push(embed.title);
    if (embed.description) parts.push(embed.description);
    if (embed.fields?.length) {
      parts.push(embed.fields.map(f => `${f.name}: ${f.value}`).join('\n'));
    }
    if (parts.length) return parts.join('\n').trim();
  }

  const texts = [];
  function walkComponents(components) {
    if (!Array.isArray(components)) return;
    for (const comp of components) {
      if (comp.content) texts.push(comp.content);
      if (comp.components) walkComponents(comp.components);
    }
  }

  walkComponents(message.components);
  return texts.join('\n').trim();
}

function extractReplyTime(text) {
  if (!text) return null;

  // 1. Check for Discord timestamp tags: <t:1795329006:R> or <t:1795329006>
  const tagMatch = text.match(/<t:(\d+)(?::[tTdDfFR])?>/);
  if (tagMatch) {
    return new Date(Number(tagMatch[1]) * 1000);
  }

  // 2. Fallback: Check for relative durations like "5 hours, 30 minutes" or "45m"
  const durationRegex = /(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/gi;
  let totalMs = 0;
  let matched = false;

  for (const match of text.matchAll(durationRegex)) {
    matched = true;
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();

    if (unit.startsWith('h')) totalMs += amount * 60 * 60 * 1000;
    else if (unit.startsWith('m')) totalMs += amount * 60 * 1000;
    else if (unit.startsWith('s')) totalMs += amount * 1000;
  }

  return matched && totalMs > 0 ? new Date(Date.now() + totalMs) : null;
}

async function trackBumps(message) {
  const isBumpCommand =
    message.interaction?.commandName === 'bump' ||
    (message.interactionMetadata && Boolean(bumps[message.author.id]));

  if (!isBumpCommand) return;

  const senderMeta = message.interaction?.user ?? message.interactionMetadata?.user;
  if (!senderMeta) return;

  const key = message.author.id;
  const replyText = extractMessageText(message);
  const replyTime = extractReplyTime(replyText);

  const cleanText = replyText
    .replace(/<t:\d+(?::[tTdDfFR])?>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const keyText = cleanText.split(/[.,!\n]/)[0].trim() || 'unknown_reply';

  bumps[key] ??= { perUser: false, senders: {}, replies: {} };
  const bot = bumps[key];
  bot.perUser ??= false;
  bot.botname = message.author.username;
  bot.bumptime = new Date();

  bot.senders ??= {};
  bot.senders[senderMeta.id] ??= { count: 0 };

  const sender = bot.senders[senderMeta.id];
  sender.name = senderMeta.username;
  sender.lasttime = bot.bumptime;
  sender.count = (sender.count ?? 0) + 1;

  bot.replies ??= {};
  bot.replies[keyText] ??= { reset: true, rebumpMinutes: 120, success: false };

  const reply = bot.replies[keyText];
  reply.rebumpMinutes ??= 120;
  reply.success ??= false;

  const timerTarget = bot.perUser ? sender : bot;

  if (replyTime) {
    timerTarget.remindertime = replyTime;
    timerTarget.reminded = false;
  } else if (reply.reset) {
    const nextTime = new Date();
    nextTime.setMinutes(nextTime.getMinutes() + reply.rebumpMinutes);
    timerTarget.remindertime = nextTime;
    timerTarget.reminded = false;
  }

  if (reply.success) {
    sender.successes = (sender.successes ?? 0) + 1;
  }

  await save();
}

function isBumperActive(senderData) {
  const cutoff = Date.now() - ACTIVE_BUMPER_DAYS * 24 * 60 * 60 * 1000;
  return senderData?.lasttime instanceof Date && senderData.lasttime.getTime() >= cutoff;
}

function getActiveMentions(senders = {}) {
  return Object.entries(senders)
    .filter(([, data]) => isBumperActive(data))
    .map(([id]) => `<@${id}>`)
    .join(' ');
}

async function pruneDepartedMembers(guild) {
  let removedAny = false;
  const memberStatus = new Map();

  for (const bot of Object.values(bumps)) {
    if (!bot.senders) continue;

    for (const senderId of Object.keys(bot.senders)) {
      if (!memberStatus.has(senderId)) {
        if (guild.members.cache.has(senderId)) {
          memberStatus.set(senderId, true);
        } else {
          try {
            await guild.members.fetch(senderId);
            memberStatus.set(senderId, true);
          } catch (err) {
            // Discord API error 10007 = Unknown Member (left/kicked/banned)
            if (err.code === 10007) {
              memberStatus.set(senderId, false);
            } else {
              console.warn(`Could not verify member ${senderId}:`, err.message);
              memberStatus.set(senderId, true); // Keep on transient API errors
            }
          }
        }
      }

      if (!memberStatus.get(senderId)) {
        console.log(`Removing departed member ${bot.senders[senderId]?.name ?? senderId} (${senderId}) from ${bot.botname} bumps.`);
        delete bot.senders[senderId];
        removedAny = true;
      }
    }
  }

  return removedAny;
}

async function remind(client) {
  let botCommands;
  let shouldSave = false;
  const now = new Date();

  let botCommandsId = ids.channels.botCommands;
  if (version === 'test') {
    botCommandsId = ids.channels.test_systemMessages;
  }

  try {
    botCommands = client.channels.cache.get(botCommandsId)
      ?? await client.channels.fetch(botCommandsId);

    // Clean up users who are no longer in the server before sending reminders
    if (botCommands?.guild) {
      const pruned = await pruneDepartedMembers(botCommands.guild);
      if (pruned) shouldSave = true;
    }

    for (const bot of Object.values(bumps)) {
      if (bot.perUser) {
        for (const [senderid, sender] of Object.entries(bot.senders || {})) {
          if (!sender.reminded && sender.remindertime instanceof Date && now > sender.remindertime) {
            if (isBumperActive(sender)) {
              await botCommands.send(`Reminder to /bump ${bot.botname}: <@${senderid}>`);
            }
            sender.reminded = true;
            shouldSave = true;
          }
        }
      } else if (!bot.reminded && bot.remindertime instanceof Date && now > bot.remindertime) {
        const mentions = getActiveMentions(bot.senders);
        const prompt = mentions
          ? `Reminder to /bump ${bot.botname}: ${mentions}`
          : `Reminder to /bump ${bot.botname}!`;

        await botCommands.send(prompt);
        bot.reminded = true;
        shouldSave = true;
      }
    }
  } catch (err) {
    console.error('Failed during bump reminder check:', err);
  }

  if (shouldSave) {
    await save();
  }
}

module.exports = {
  load,
  save,
  bumps: trackBumps,
  remind,
  extractMessageText,
};
