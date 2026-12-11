
let { version } = require('../environment.json');

let { token, testtoken, ids } = require('../config.json');

const fs = require('fs');
const path = require('path');

let botname = 'Jalendu';

if (version === 'test') {
	botname = 'Jalendu Testing';
	token = testtoken;
}

//scp root@170.64.204.247:/opt/jalendu-bot/data/memberdb.json ../../memberdb.json

function reviver(key, value) {
  if (typeof value === "string" && key.includes('time') && key !== 'timeZone') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed;
  }
  return value;
}

const fileContent = fs.readFileSync('../../memberdb.json', 'utf8');
const memberdb = JSON.parse(fileContent, reviver);

const { Client, Events, GatewayIntentBits, EmbedBuilder, ChannelType, Partials } = require('discord.js');

const { City } = require('country-state-city');

// 1. Add common server/intro words and sentence-starter false positives
const ignoredWords = new Set([
  // Common intro & identity terms in your server
  'Male', 'Gay', 'Bi', 'Trans', 'Queer', 'Cis', 'Man', 'Men', 'Guy', 'Guys',
  'Meditation', 'Meditating', 'Buddhist', 'Zen', 'Mindfulness', 'Yoga',
  // Common capitalized sentence starters / English words that happen to be towns
  'I', 'Hi', 'Hello', 'Hey', 'My', 'Im', 'Nice', 'Good', 'Best', 'Hope',
  'Looking', 'New', 'Old', 'Spring', 'Summer', 'Fall', 'Winter', 'May', 'March', 'August',
  'Mobile', 'Reading', 'Bath', 'Orange', 'Normal', 'Young', 'Long', 'Little', 'Grand'
]);

const allCities = new Set(City.getAllCities().map(c => c.name));

function findCitiesCapitalized(text) {
  // Split into sentences first so we know which words are sentence-starters
  const sentences = text.split(/[.!?\n]+/);
  const found = new Set();

  for (const sentence of sentences) {
    const words = sentence
      .replace(/[^\w\s-]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    for (let i = 0; i < words.length; i++) {
      for (let len = 3; len >= 1; len--) {
        if (i + len <= words.length) {
          const phrase = words.slice(i, i + len).join(' ');

          // Skip if it's in our blocklist
          if (ignoredWords.has(phrase)) continue;

          // Skip 1-word matches at the very start of a sentence (e.g. "Hope you're well", "Nice to meet you")
          if (len === 1 && i === 0) continue;

          if (allCities.has(phrase)) {
            found.add(phrase);
            i += len - 1;
            break;
          }
        }
      }
    }
  }

  return [...found];
}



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


const CACHE_FILE = path.join(__dirname, '../../landing-zone-history.json');

async function getHistory(channel, forceRefresh = false) {
  // 1. Load from disk if the cache file exists and we aren't forcing a refresh
  if (!forceRefresh && fs.existsSync(CACHE_FILE)) {
    console.log('Loading message history from local cache...');
    const raw = fs.readFileSync(CACHE_FILE, 'utf8');
    return JSON.parse(raw);
  }

  // 2. Otherwise fetch from Discord
  console.log('Fetching message history from Discord API...');
  const rawMessages = await fetchMoreMessages(channel, Infinity);

  // 3. Serialize only the plain properties we need so JSON.stringify is fast and compact
  const serialized = rawMessages.map(msg => ({
    id: msg.id,
    content: msg.content,
    createdTimestamp: msg.createdTimestamp,
    mentionedUserIds: [...msg.mentions.users.keys()],
  }));

  fs.writeFileSync(CACHE_FILE, JSON.stringify(serialized, null, 2), 'utf8');
  console.log(`Saved ${serialized.length} messages to ${CACHE_FILE}`);

  return serialized;
}



client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Ready! Logged in as ${readyClient.user.tag}`);

  if (client.user.username !== botname) {
    await client.user.setUsername(botname).catch(console.error);
  }

  client.user.setActivity('Scanning landing zone log for old high risk spam.');
  client.user.setStatus('online');

  const channel = await client.channels.fetch(ids.channels.landingZoneLog);

  if (!channel || !channel.isTextBased()) {
    return console.error('Target channel not found or is not a text channel.');
  }

	//const entireHistory = await fetchMoreMessages(channel, Infinity);
	//const entireHistory = await fetchMoreMessages(channel, 1000);

	const entireHistory = await getHistory(channel,false);

  console.log(`Scanning ${entireHistory.length} messages...`);

	let skipNextMessage = false;
	let currentUser = null;

	await channel.guild.members.fetch();

	//console.log(memberdb['909716694883241985']);

	for (const message of entireHistory.toReversed()) {
	  if (!message.content) continue;

	  // 1. Header message: "@User wrote:"
	  if (message.content.includes("wrote:")) {
	    const userId = message.mentionedUserIds[0];

			if (!userId || !channel.guild.members.cache.has(userId) ||
		    !memberdb[userId] || memberdb[userId].timeZone) {
	      skipNextMessage = true;
	      currentUser = null;
	    } else {
	      skipNextMessage = false;
				currentUser = userId;
	    }
	    continue;
	  }

	  if (skipNextMessage || !currentUser) continue;

	  const city = findCitiesCapitalized(message.content);
	  if (city.length > 0) {
			console.log(`${ memberdb[currentUser].displayName} (${currentUser}): ${city.join(', ')} >>${message.content}<<`);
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
