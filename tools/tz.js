
const { version } = require('../environment.json');

const { token, testtoken, ids } = require('../config.json');

const fs = require('node:fs');

let botname;
let bottoken;

if (version === 'test') {
	botname = 'Jalendu Testing';
	bottoken = testtoken;
}
else {
	botname = 'Jalendu Testing';
	bottoken = testtoken;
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


function getTimezoneOffset(localTimeStr, unixTimestampMs) {
  // 1. Parse local HH:MM into minutes since midnight (e.g., 21:16 -> 1276)
  const [localHours, localMinutes] = localTimeStr.split(':').map(Number);
  const localTotalMinutes = localHours * 60 + localMinutes;

  // 2. Get UTC hours and minutes from the Unix timestamp (e.g., 02:16 -> 136)
  const utcDate = new Date(unixTimestampMs);
  const utcTotalMinutes = utcDate.getUTCHours() * 60 + utcDate.getUTCMinutes();

  // 3. Calculate raw difference in minutes
  let offsetMinutes = localTotalMinutes - utcTotalMinutes;

  // 4. Normalize across midnight into the valid UTC offset range (-12h to +14h)
  // Valid offsets range from -720 mins (-12:00) to +840 mins (+14:00)
  if (offsetMinutes > 840) {
    offsetMinutes -= 1440; // Local clock is on the previous calendar day (e.g., +19h -> -5h)
  } else if (offsetMinutes < -720) {
    offsetMinutes += 1440; // Local clock is on the next calendar day
  }

  // 5. Format as ±HH:MM (e.g., "-05:00")
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absMins = Math.abs(offsetMinutes);
  const hours = String(Math.floor(absMins / 60)).padStart(2, '0');
  const minutes = String(absMins % 60).padStart(2, '0');

  return {
    offsetMinutes,          // -300
    offsetHours: offsetMinutes / 60, // -5
    formatted: `${sign}${hours}:${minutes}`, // "-05:00"
  };
}


client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Ready! Logged in as ${readyClient.user.tag}`);

  if (client.user.username !== botname) {
    await client.user.setUsername(botname).catch(console.error);
  }

	client.user.setActivity('Secret.');
  client.user.setStatus('online');

	const channel = await client.channels.fetch(ids.channels.botCommands);

  if (!channel || !channel.isTextBased()) {
    return console.error('Target channel not found or is not a text channel.');
  }

	const args = process.argv.slice(2);

  const mode = args[0];

	let messages = [];

	if (mode === 'full'){

		const entireHistory = await fetchMoreMessages(channel, Infinity);
		//const entireHistory = await fetchMoreMessages(channel, 2000);

    for (const message of entireHistory) {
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

			msg = {};
			msg.author = message.author.id;
			msg.name = message.author.username;
			msg.created = message.createdTimestamp;
			msg.fullText = fullText;

			messages.push(msg);
		}

		fs.writeFileSync('messages.json', JSON.stringify(messages, null, 2), 'utf8');
	}
	else {
		const rawData = fs.readFileSync('messages.json', 'utf8');
		messages = JSON.parse(rawData);
	}

	timeZones = [];

	for (const [i, msg] of messages.entries()) {
	  const prevMsg = messages[i - 1]; // undefined on the first item (i === 0)
	  const nextMsg = messages[i + 1]; // undefined on the last item

		if(msg.author === '471091072546766849'){
			if (msg.fullText.includes('it is currently')) {
				const words = msg.fullText.split('**');
				timeZone = words[1];
				time = words[5];

				if (prevMsg.fullText === 'Yes '){
					tz = {};
					tz.memberId = prevMsg.author;
					//tz.name = prevMsg.name;
					tz.timeZone = timeZone;
					//tz.created = new Date(msg.created);
					//tz.offset = getTimezoneOffset(time, msg.created).offsetHours;
					timeZones.push(tz);
				}
			}
		}
  }

	console.log(timeZones);

	fs.writeFileSync('./data/timeZones.json', JSON.stringify(timeZones, null, 2), 'utf8');

  console.log('Scan complete!');
});



try {
  client.login(bottoken);
} catch (e) {
  console.log(e);
  process.kill(1);
}
