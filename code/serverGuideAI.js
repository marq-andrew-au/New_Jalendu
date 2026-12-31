const { version } = require('../environment.json');

const { geminiAPIKey, ids, dmCommands } = require('../config.json');

const { GoogleGenAI, Type } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: geminiAPIKey });

const fs = require('fs');
const path = require('path');

const EXTRAS_PATH = path.join(__dirname, '..', 'documents', 'guideExtras.md');


const INFO_CHANNELS = {
  welcome: ids.channels.welcome,
  etiquette: ids.channels.etiquette,
  channelsDirectory: ids.channels.channelsDirectory,
  adultDirectory: ids.channels.adultChannelsDirectory,
  announcements: ids.channels.serverAnnouncements
};

const INFO_CHANNEL_IDS = new Set(Object.values(INFO_CHANNELS));

let serverKnowledgeBase = '';
// Store active chat sessions per user: Map<userId, { chat, lastActive }>
const userChats = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes of inactivity resets chat

/**
* Resolves <#1234567890> tags into "#channel-name (<#1234567890>)"
* so Gemini understands the channel name AND can output clickable mentions.
*/
function resolveChannelMentions(text, client) {
  if (!text) return '';
  return text
    // 1. Convert standard <#1234567890> tags
    .replace(/<#(\d+)>/g, (match, channelId) => {
      const channel = client.channels.cache.get(channelId);
      return channel ? `[Channel: ${channel.name} | Mention: <#${channelId}>]` : match;
    })
    // 2. Auto-heal any copied Discord UI links like "⁠Gay+ Men Meditating⁠roles"
    .replace(/\u2060?Gay\+ Men Meditating\u2060([a-z0-9-_]+)/gi, (match, name) => {
      const channel = client.channels.cache.find(c => c.name === name.toLowerCase());
      return channel ? `[Channel: ${channel.name} | Mention: <#${channel.id}>]` : `#${name}`;
    });
}


/**
* Extracts plain text + embeds from a Discord message and resolves channel mentions
*/
function extractMessageText(msg, client) {
  const parts = [];
  if (msg.content?.trim()) {
    parts.push(resolveChannelMentions(msg.content.trim(), client));
  }

  for (const embed of msg.embeds) {
    if (embed.title) {
      parts.push(`### ${resolveChannelMentions(embed.title, client)}`);
    }
    if (embed.description) {
      parts.push(resolveChannelMentions(embed.description, client));
    }
    for (const field of embed.fields ?? []) {
      const name = resolveChannelMentions(field.name, client);
      const value = resolveChannelMentions(field.value, client);
      parts.push(`**${name}:** ${value}`);
    }
  }
  return parts.join('\n');
}


async function refreshServerKnowledge(client) {
  const sections = [];

  // 1. Fetch the 4 Discord info channels
  for (const [label, channelId] of Object.entries(INFO_CHANNELS)) {
    try {
      const channel = await client.channels.fetch(channelId);
      if (!channel?.isTextBased()) continue;

      const messages = await channel.messages.fetch({ limit: 50 });
      const ordered = [...messages.values()].reverse();
      const body = ordered
        .map((msg) => extractMessageText(msg, client))
        .filter(Boolean)
        .join('\n\n');

      sections.push(`=== Channel: ${channel.name} | Mention: <#${channel.id}> (${label}) ===\n${body}`);
    } catch (err) {
      console.error(`[ServerGuide] Failed to fetch ${label} (${channelId}):`, err);
    }
  }

  // 2. Append extra notes from guideExtras.md (if the file exists)
  try {
    const rawExtras = await fs.readFileSync(EXTRAS_PATH, 'utf8');
    if (rawExtras.trim()) {
      sections.push(resolveChannelMentions(rawExtras.trim(), client));
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('[ServerGuide] Failed to read guideExtras.md:', err);
    }
  }

  serverKnowledgeBase = sections.join('\n\n');
  userChats.clear();
  console.log(`[ServerGuide] Knowledge base loaded (${serverKnowledgeBase.length} chars).`);
}


function getSystemInstruction() {
  return `You are Jalendu, the helpful, calm, and grounded guide for our Discord meditation community.
  Answer members' questions about the server, welcome steps, etiquette, and channel directories using ONLY the official server reference below.

  Rules:
- Keep answers clear, friendly, calm, concise, and formatted cleanly for Discord.
- Never use the word "wonderful".
- Only greet the user on the first message of a conversation; on follow-up messages, answer directly without repeating "Hello!".
- When referencing a channel from the guide, output ONLY its exact numeric Discord mention tag (e.g., <#827891914216177685>) rather than plain #text, and never put text or a channel name inside <#...>.
- Note that adult channels are opt-in/restricted if someone asks about them, and only share what is documented in the adult channels directory.
- If a question isn't answered by the server reference below, say so honestly and suggest asking a moderator rather than guessing.

  --- SERVER REFERENCE ---
  ${serverKnowledgeBase}`;
}


function getOrCreateChat(userId) {
  const existing = userChats.get(userId);
  if (existing && Date.now() - existing.lastActive < SESSION_TTL_MS) {
    existing.lastActive = Date.now();
    return existing.chat;
  }

  const chat = ai.chats.create({
    model: 'gemini-3.5-flash-lite',
    config: {
      systemInstruction: getSystemInstruction(),
      temperature: 0.4, // Low temperature keeps answers accurate to your rules
    },
  });

  userChats.set(userId, { chat, lastActive: Date.now() });
  return chat;
}


// Pre-compute lowercase command prefixes once on startup
const DM_COMMANDS = (dmCommands ?? []).map((cmd) => cmd.toLowerCase());

function isDmCommand(text) {
  const lower = text.trim().toLowerCase();
  return DM_COMMANDS.some((cmd) => lower.startsWith(cmd));
}


/**
* Returns true if the user is a member of the guild and has the newcomer role
*/
async function isNewcomer(client, userId) {
  try {
    const guild = client.guilds.cache.get(ids.gayMenMeditating);
    if (!guild) return false;

    // Check cache first; fall back to fetching from Discord API
    const member =
    guild.members.cache.get(userId) ??
    (await guild.members.fetch(userId).catch(() => null));

    if (!member) return false;

    return member.roles.cache.has(ids.roles.newcomer);
  } catch (err) {
    console.error(`[ServerGuide] Failed to check newcomer role for ${userId}:`, err);
    return false;
  }
}


async function initServerGuide(client) {
  // 1. Load immediately if already ready, otherwise wait for clientReady
  if (client.isReady()) {
    await refreshServerKnowledge(client);
  } else {
    client.once('clientReady', () => refreshServerKnowledge(client));
  }

  // 2. Auto-refresh if you edit/post/delete in any of the 4 guide channels
  client.on('messageUpdate', (_, newMsg) => {
    if (INFO_CHANNEL_IDS.has(newMsg.channelId)) refreshServerKnowledge(client);
  });
  client.on('messageCreate', (msg) => {
    if (INFO_CHANNEL_IDS.has(msg.channelId)) refreshServerKnowledge(client);
  });
  client.on('messageDelete', (msg) => {
    if (INFO_CHANNEL_IDS.has(msg.channelId)) refreshServerKnowledge(client);
  });

  // 3. Respond to DMs or @Jalendu mentions
  client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    const isInfoChannel = INFO_CHANNEL_IDS.has(message.channelId);
    const isMentioned = message.mentions.has(client.user);
    const isDM = !message.guild;

    if (isInfoChannel && !isMentioned) return;
    if (!isDM && !isMentioned) return;

    // Strip @Jalendu mention if used in a server channel
    const cleanPrompt = message.content
    .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
    .trim();

    // Ignore empty pings or any configured command prefix (case-insensitive)
    if (!cleanPrompt || isDmCommand(cleanPrompt)) return;

    // Block members with the newcomer role
    if (await isNewcomer(client, message.author.id)) return;

    try {
      await message.channel.sendTyping();
      const chat = getOrCreateChat(message.author.id);
      const response = await chat.sendMessage({ message: cleanPrompt });
      const replyText = response.text || "I couldn't put together an answer just now—please try asking again.";

      // Discord enforces a 2000-character limit per message
      if (replyText.length <= 2000) {
        await message
          .reply({
            content: replyText,
            failIfNotExists: false,
            allowedMentions: { repliedUser: false },
          })
          .catch((err) => console.log('Failed to send AI reply:', err));
      } else {
        const chunks = replyText.match(/[\s\S]{1,1990}/g) ?? [];
        for (const chunk of chunks) {
          await message.channel.send(chunk).catch((err) => console.log('Failed to send AI reply:', err));
        }
      }
    } catch (err) {
      console.error('[ServerGuide] Gemini error:', err);
      await message
      .reply({
        content: 'Sorry, I hit a snag checking the server guide. Please try again in a moment.',
        failIfNotExists: false,
        allowedMentions: { repliedUser: false },
      })
      .catch((err) => console.log('Failed to send AI reply:', err));
    }
  });
}


module.exports = {
  refreshServerKnowledge,
  initServerGuide
};
