
let { version } = require('../environment.json');

let { token, testtoken, ids } = require('../config.json');

let { severeSpamDomains } = require('../data/spam-domains.json');

let botname = 'Jalendu';

if (version === 'test') {
	botname = 'Jalendu Testing';
	token = testtoken;
}

const { Client, Events, GatewayIntentBits, EmbedBuilder, ChannelType, Partials } = require('discord.js');

const client = new Client({
	intents: [
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMembers,
		GatewayIntentBits.GuildModeration,
		GatewayIntentBits.GuildEmojisAndStickers,
		GatewayIntentBits.GuildIntegrations,
		GatewayIntentBits.GuildWebhooks,
		GatewayIntentBits.GuildInvites,
		GatewayIntentBits.GuildVoiceStates,
		GatewayIntentBits.GuildPresences,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.GuildMessageReactions,
		//GatewayIntentBits.GuildMessageTyping,
		GatewayIntentBits.DirectMessages,
		GatewayIntentBits.DirectMessageReactions,
		//GatewayIntentBits.DirectMessageTyping,
		GatewayIntentBits.MessageContent,
		GatewayIntentBits.GuildScheduledEvents,
		GatewayIntentBits.AutoModerationConfiguration,
		GatewayIntentBits.AutoModerationExecution,
		GatewayIntentBits.GuildMessagePolls,
		GatewayIntentBits.DirectMessagePolls,
	],
	partials: [
		Partials.Channel,
		Partials.Message,
	],
});


/**
 * Fetches up to `maxMessages` from a channel by paginating in batches of 100.
 * Pass `Infinity` as `maxMessages` to fetch the entire channel history.
 */
async function fetchMoreMessages(channel, maxMessages = 500) {
  const allMessages = [];
  let lastId;

  while (allMessages.length < maxMessages) {
    const remaining = maxMessages - allMessages.length;
    const options = {
      limit: Math.min(remaining, 100), // Never exceed Discord's 100-message cap
      cache: false, // Prevents bloating your bot's RAM when fetching large histories
    };

    if (lastId) {
      options.before = lastId;
    }

    const batch = await channel.messages.fetch(options);

    // Stop if there are no older messages left in the channel
    if (batch.size === 0) break;

    allMessages.push(...batch.values());
    lastId = batch.last().id;

    process.stdout.write(`Fetched ${allMessages.length}\r`);

    // If Discord returned fewer messages than requested, we hit the beginning of the channel
    if (batch.size < options.limit) break;
  }

  process.stdout.write('\nDone!\n');

  return allMessages;
}


function buildSevereSpamRegex() {

  if (!Array.isArray(severeSpamDomains) || severeSpamDomains.length === 0) {
    return /(?!)/; // Matches nothing if the list is empty
  }

  const escaped = severeSpamDomains
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  return new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?(?:${escaped.join('|')})(?:\\/\\S*)?`, 'i');

}


const SEVERE_SPAM_REGEX = buildSevereSpamRegex();
const ANY_LINK_REGEX = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z]{2,})+\/\S*/i;
const DISCORD_INVITE_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[a-z0-9-]+/i;

const save = [
  '1027124490834018344'
];

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Ready! Logged in as ${readyClient.user.tag}`);

  if (client.user.username !== botname) {
    await client.user.setUsername(botname).catch(console.error);
  }

  client.user.setActivity('Scanning landing zone log for old high risk spam.');
  client.user.setStatus('online');

  // 1. Fetch the target channel first
  const channel = await client.channels.fetch(ids.channels.landingZoneLog);

  if (!channel || !channel.isTextBased()) {
    return console.error('Target channel not found or is not a text channel.');
  }

  // 2. Fetch history (entireHistory is already a plain Array, so no .values() needed)
  const entireHistory = await fetchMoreMessages(channel, Infinity);
  console.log(`Scanning ${entireHistory.length} messages...`);

  for (const message of entireHistory) {
    // Gather plain text + all embed text into one searchable string

    const embedText = message.embeds
      .map((e) => [
        e.title,
        e.description,
        e.url,
        e.author?.name,
        e.footer?.text,
        ...e.fields.map((f) => `${f.name} ${f.value}`),
      ].filter(Boolean).join(' '))
      .join(' ');

    const fullText = `${message.content} ${embedText}`;

    if (message.author.bot) {
      if (message.author.id === '1099301136302870689'){
        console.log(`Deleting message by Jalendu Testing ${message.id}:`, fullText.trim());
        await message.delete().catch((err) => console.error(`Failed to delete ${message.id}:`, err));
      }
    }

    if (save.includes(message.id)) {
      console.log(`SAVED ${message.id}:`, fullText.trim());
    }
    else if (SEVERE_SPAM_REGEX.test(fullText)){
      console.log(`Matched severe spam links in message ${message.id}:`, fullText.trim());
      await message.delete().catch((err) => console.error(`Failed to delete ${message.id}:`, err));
    }
    else if (DISCORD_INVITE_REGEX.test(fullText)){
      console.log(`Matched discord invitation in message ${message.id}:`, fullText.trim());
      await message.delete().catch((err) => console.error(`Failed to delete ${message.id}:`, err));
    }
    else if (ANY_LINK_REGEX.test(fullText)){
      console.log(`Matched other links in message ${message.id}:`, fullText.trim());
      await message.delete().catch((err) => console.error(`Failed to delete ${message.id}:`, err));
    }
    else if (message.embeds?.length > 0) {
      console.log(`Found embeds in message ${message.id}:`, fullText.trim());
      await message.delete().catch((err) => console.error(`Failed to delete ${message.id}:`, err));
    }
    else if (message.attachments?.size > 0) {
      console.log(`Found images/attachments in message ${message.id}:`, fullText.trim());
    }
    else if (message.stickers?.size > 0) {
      console.log(`Found stickers in message ${message.id}:`, fullText.trim());
    }
    else if (Boolean(message.poll)) {
      console.log(`Found polls in message ${message.id}:`, fullText.trim());
    }
    else if ((message.messageSnapshots?.size ?? 0) > 0) {
      console.log(`Found snapshot/forward in message ${message.id}:`, fullText.trim());
    }
    else if (!message.content) {
    }
  }

  console.log('Scan complete!');
});



try {
  client.login(token);
} catch (e) {
  console.log(e);
  process.kill(1);
}
