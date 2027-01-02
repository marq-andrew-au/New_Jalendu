
console.time('Total Initialisation Time');

let { version } = require('./environment.json');

let { token, testtoken, ids } = require('./config.json');

const welcome = require('./data/welcome.json');
const neutralNames = require('./data/neutralNames.json');

let username = 'Jalendu';

if (version === 'test') {
	username = 'Jalendu Testing';
	token = testtoken;
}

function reviver(key, value) {
  if (typeof value === "string" && key.includes('time')) {
    return new Date(value);
  }
  return value;
}

const https = require('node:https');

const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');

const { Agent } = require('undici');

console.log('Creating Client');

console.time('DNS Lookup');

dns.lookup('discord.com', (err, address) => {
  console.timeEnd('DNS Lookup');
  console.log(`Resolved to: ${address}`);
});

const { Client, Events, GatewayIntentBits, EmbedBuilder, ChannelType, Partials,
	 Invite, time, TimestampStyles, ActivityType } = require('discord.js');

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
		Partials.Message,
		Partials.Channel,
		Partials.Reaction,
	],
	rest: {
	  timeout: 30_000, // Gives headroom for large file uploads while still catching stuck requests
	  agent: new Agent({
	    connections: 100,
	    keepAliveTimeout: 10_000,
	    connect: {
	      timeout: 10_000,
	    },
	  }),
	},
});


if (version === 'test') {
  client.on('debug', (info) => console.log(`[DEBUG] ${info}`));
}

client.on('warn', (info) => console.warn(`[WARN] ${info}`));
client.on('error', (error) => console.error('[ERROR]', error));

client.on('shardReady', (id) => console.log(`[SHARD ${id}] Ready and cached`));
client.on('shardReconnecting', (id) => console.warn(`[SHARD ${id}] Reconnecting...`));
client.on('shardDisconnect', (event, id) => console.warn(`[SHARD ${id}] Disconnected (${event.code})`));


const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');

mkdirSync('./data', { recursive: true });

console.log('Loading DB');

const db = require('./code/text_database.js');

db.load(version);

console.log('Loading Member DB');

const memberdb = require('./code/memberdb.js');

memberdb.load(version);

var maint = require('./code/maint.js');

maint.fullSpamScan = false;

console.log('Initialising vcmon');

var vcmon = require('./code/vcmon.js');

vcmon.init();

console.log('Initialising automod');

var automod = require('./code/automod.js');

automod.setup();

console.log('Initialising qotd');

var qotd = require('./code/qotd.js');

qotd.qotd('init');

const vlc = require('./code/vlc.js');

const bumps = require('./code/bumps.js');

const makeYourOwn = require('./code/makeYourOwn.js');

const jalendu = require('./code/jalendu.js');

const serverGuide = require('./code/serverGuideAI.js');

function getElapsedTime(start, end) {
  const diffInMs = Math.abs(end - start);

  const days = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffInMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffInMs % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diffInMs % (1000 * 60)) / 1000);

  return {
    days, hours, minutes, seconds,
    formatted: `${days}d ${hours}h ${minutes}m ${seconds}s`
  };
}

let timers;

try {
  timers = JSON.parse(readFileSync('./data/timers.json', 'utf8'), reviver);
} catch (err) {
  if (err.code !== 'ENOENT') throw err; // Re-throw if the JSON is corrupted or permissions fail
  timers = {};
}

console.timeEnd('Total Initialisation Time');
console.time('Total Login Time');

client.once(Events.ClientReady, async (readyClient) => {
	console.timeEnd('Total Login Time');

	console.log(`Ready! Logged in as ${readyClient.user.tag}`);

	timers.bot_restart_time = new Date();

	if(!Object.hasOwn(timers,'bot_heartbeat_time')) {
		timers.bot_heartbeat_time = new Date();
  }

	writeFileSync('./data/timers.json', JSON.stringify(timers));

	const guild = await client.guilds.fetch(ids.gayMenMeditating);

	let downtime = (timers.bot_restart_time - timers.bot_heartbeat_time) / (1000);

	const owner = client.users.cache.get(ids.members.owner)
  ?? await client.users.fetch(ids.members.owner).catch(() => null);

	owner?.send(`${username} has restarted at ${timers.bot_restart_time}. Down time was ${downtime} seconds.`).catch(err => console.log(err));

	if (client.user.username !== username) {
    await client.user.setUsername(username).catch(console.error);
  }

	client.user.setActivity({
	  name: 'Custom Status',
	  type: ActivityType.Custom,
	  state: '🏳️‍🌈 Helping Gay+ Men Meditating',
	});

	client.user.setStatus('online');

	// const response = await jalendu.aiResponse('hello!');
	// console.log(response);

	await makeYourOwn.cleanup(client);

	serverGuide.initServerGuide(client);

	memberdb.fullload(client);

	maint.newcomers(client);
	maint.budelete("data");
	maint.budelete("db");
	automod.message_cleanup(client);
	qotd.ask(client);

	checkminutes = 24 * 60;
	checkthe_interval = checkminutes * 60 * 1000;

	setInterval(function() {
		maint.newcomers(client);
		maint.budelete("data");
		maint.budelete("db");
		maint.vcstats(client, false);
		automod.message_cleanup(client);
		qotd.ask(client);
	  memberdb.fullload(client);
	}, checkthe_interval);

	checkminutes = 1;
  checkthe_interval = checkminutes * 60 * 1000;

  setInterval(function() {
    db.filesave();
		memberdb.checkExpiredStreaks(client);
  }, checkthe_interval);

	checkminutes = 1;
	checkthe_interval = checkminutes * 30 * 1000;

	setInterval(function() {
		//vcmon.check_camera_on(client);
		heartbeat();
		timers.bot_heartbeat_time = new Date();
	  writeFileSync('./data/timers.json', JSON.stringify(timers));
		bumps.remind(client);
	}, checkthe_interval);

	checkminutes = 10;
	checkthe_interval = checkminutes * 60 * 1000;

	setInterval(function() {
		maint.spamscan(client, false);
		maint.updatetz(client);
	}, checkthe_interval);

	vcmon.startCameraGuard(client, ids.gayMenMeditating);

	// await client.application.commands.set([]);
  // console.log('Cleared all global commands.');
  // await guild.commands.set([]);
  // console.log('Cleared all guild commands.');

	const globalCommands = await client.application.commands.fetch();
	console.log('Global commands:', globalCommands.map(c => `${c.name} (${c.id})`));

	const guildCommands = await guild.commands.fetch();
	console.log('Guild commands:', guildCommands.map(c => `${c.name} (${c.id})`));
});


try {
  client.login(token);
} catch (e) {
  console.log(e);
  process.kill(1);
}


async function dismsg(message,note){
  try {
	  let msg = await message.channel.send('```' + note + '```').catch(err => console.log(err));
	  setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
  } catch (error) {
		console.log(`Error: ${error}`);
  }
}


function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}


fileContent = readFileSync('./data/aliases.json');
let aliases = JSON.parse(fileContent);

const thirtyDaysAgo = new Date();
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 3);

aliases = aliases.filter(alias => new Date(alias.assigned) >= thirtyDaysAgo);

async function anon(client,message,channelid){
	let aliasname = 'none';
	for (const alias of aliases) {
    if(alias.id === message.author.id){
			aliasname = alias.alias;
		}
  }

  if(aliasname === 'none'){
		newalias = new Object();
    newalias.id = message.author.id;
		newalias.name = message.author.username;
		newalias.assigned = new Date();
		newalias.alias = neutralNames.neutralNames[Math.floor(Math.random() * neutralNames.neutralNames.length)];
		aliasname = newalias.alias;
		aliases.push(newalias);
	}

	const jsonData = JSON.stringify(data, null, 2);

  writeFileSync('./data/aliases.json', JSON.stringify(aliases, null, 2), 'utf8', (err) => {
    if (err) {
			console.log("An error occurred while writing JSON Object to File." + err);
      return;
    }
  });

	console.log(aliases);

	try {
    const channel = client.channels.cache.get(channelid) ?? await client.channels.fetch(channelid);
    if (channel.isTextBased()) {
			const files = Array.from(message.attachments.values());
			channel.send({
			   content: `${aliasname}: ${message.content.slice(2)}`,
			   files: files
			});
    }
  } catch (error) {
    message.reply('Anonymous relay failed.').catch(err => console.log(err));
  }
}


client.on('messageCreate', async message => {
	if (!message) return;

	if (message.channel?.id === ids.channels.botCommands){
		await bumps.bumps(message);
	}

	if (message.author?.bot) return;

	let guild, mem, dm, channel_name, channelid;

	if (!message.guild) {
		guild = client.guilds.cache.get(ids.gayMenMeditating);
		mem = guild.members.cache.get(message.author.id);
		if (!mem) {
			try {
				mem = await guild.members.fetch(message.author.id);
			} catch {
				return;
			}
		}
		dm = true;
		channel_name = 'dm';
		channelid = '0';
	}
	else {
		guild = message.guild;
		mem = message.member ?? guild.members.cache.get(message.author.id);
		if (!mem) return;
		dm = false;
		channel_name = message.channel.name;
		channelid = message.channel.id;
	}

	const moderator = mem.roles.cache.has(ids.roles.moderator);
	const admin = mem.roles.cache.has(ids.roles.admin);
	const owner = client.users.cache.get(ids.members.owner)
	?? await client.users.fetch(ids.members.owner).catch(() => null);

	if (dm){
		if (mem?.roles.cache.has(ids.roles.newcomer)) {
			const automodResult = await automod.dmautomod(message, guild, mem);
			console.log(automodResult);
			if (automodResult.type === "none"){
				const aiResult = await jalendu.newcomers(message, owner, mem);
			  console.log(aiResult);
				if (aiResult.action !== "verify") {
					await message
					.reply(
						`I (bot) couldn't automatically verify you yet because some details from our intro questions appear to be missing or unclear.\n\n` +
					  `Please reply with your answers to all three questions (or message a moderator for help):\n` +
						`1. Tell us a bit about yourself (age, gender, sexuality, location etc.).\n` +
					  `2. What is your experience with meditation or yoga, if any?\n` +
					  `3. Why would you like to join this group?`
					)
					.catch((err) => console.log(err));
				}
			}
			else if (automodResult.type !== "verify") {
				await message
				.reply(
					`I (bot) couldn't automatically verify you yet because your answer contained disallowed extraeneous content.\n\n` +
					`Please reply ONLY with your answers to all three questions (or message a moderator for help):\n` +
					`1. Tell us a bit about yourself (age, gender, sexuality, location etc.).\n` +
					`2. What is your experience with meditation or yoga, if any?\n` +
					`3. Why would you like to join this group?`
				)
				.catch((err) => console.log(err));
			}
		}
		else if (message.content.startsWith('.qo')) {
			qotd.qotd(message, moderator, admin);
		}
		else if (message.content.startsWith('.tzset')) {
			memberdb.tzset(message);
		}
		else if (message.content.startsWith('.knowledge')) {
			serverGuide.refreshServerKnowledge(client);
		}
		else if (message.content.startsWith('.datacheck')) {
			automod.datacheck(message);
		}
		else if (message.content.startsWith('.mydata')) {
			memberdb.mydata(message);
		}
		else if (message.content.startsWith('#')) {
			if (message.content.startsWith('#a')) {
				anon(client,message,ids.channels.anonymousMessages);
			}
			else if (message.content.startsWith('#q')) {
				anon(client,message,ids.channels.qotw);
			}
			else if (message.content.startsWith('#p')) {
				anon(client,message,ids.channels.polls);
			}
			else {
				message.reply(`Anonymous messages must begin with #a for the anonymous messages channel or #q for the qotw channel or #p for the polls channel.`).catch(err => console.log(err));
			}
		}
		else if (message.content.startsWith('.relay')) {
			if(!moderator){
				return message.reply(`${message.content} is mod only.`).catch(err => console.log(err));
			}

			const content = message.content.trim();
			const match = content.split(/\s+/)[1]?.match(/^(?:<#)?(\d{17,20})>?$/);
			const channelId = match?.[1];

			if (!channelId) {
				return message.reply("Please provide a valid channel ID or mention.").catch(err => console.log(err));
			}

			const channel = client.channels.cache.get(channelId) ?? await client.channels.fetch(channelId);

			if (!channel) {
				return message.reply(`Channel ${channelId} not found or inaccessible by me.`).catch(() => null);
			}

			channel.send(content.replace(/^\S+\s+\S+\s*/, "")).catch(() => null);
		}
		else if (message.content.startsWith('.refresh stats')) {
			if(!moderator){
				return message.reply(`${message.content} is mod only.`).catch(err => console.log(err));
			}
			maint.vcstats(client, true);
		}
		else if (message.content.startsWith('.spamscan')) {
			if(!moderator){
				return message.reply(`${message.content} is mod only.`).catch(err => console.log(err));
			}
			maint.spamscan(client, true);
		}
		else if (message.content.startsWith('.etiquette')) {
			if(!moderator){
				return message.reply(`${message.content} is mod only.`).catch(err => console.log(err));
			}
			maint.postEtiquetteEmbeds(client);
		}
		else if (message.content.startsWith('.channels')) {
			if(!admin){
				return message.reply(`${message.content} is admin only.`).catch(err => console.log(err));
			}

			maint.channels(client,ids.roles.verified,ids.channels.channelsDirectory);
			maint.channels(client,ids.roles.age18,ids.channels.adultChannelsDirectory);
		}
		else if (message.content.startsWith('.welcome')) {
			if(!admin){
				return message.reply(`${message.content} is admin only.`).catch(err => console.log(err));
			}

			let landing_zone;

			if (version === 'prod') {
				landing_zone = client.channels.cache.get(ids.channels.landingZone);
			}
			else {
				landing_zone = client.channels.cache.get(ids.channels.test_landingZone);
			}

			const fetched = await landing_zone.messages.fetch({ limit: 100 });

			const welcomeMessage = fetched.find(
				msg => msg.author.id === client.user.id && msg.embeds?.[0]?.title?.startsWith('Welcome to Gay+ Men Meditating!')
			);

			let infoMessage;

			infoMessage = fetched.find(
				msg => msg.author.id === client.user.id && msg.embeds?.[0]?.title?.startsWith('Gay+ Men Meditating')
			);

			const warningMessage = fetched.find(
				msg =>
				msg.author.id === client.user.id &&
					msg.embeds?.[0]?.description?.startsWith('```ansi\n\u001b')
			);

			const welcomeEmbed = new EmbedBuilder(welcome);

			welcomeEmbed.setThumbnail(landing_zone.guild.iconURL());

			if (!welcomeMessage) {
				if (fetched.size > 0) {
					await landing_zone.bulkDelete(fetched.size, true).catch(console.log);
				}

				await landing_zone.send({ embeds: [welcomeEmbed] })
				.then((msg) => {
					msg.pin();
				})
				.catch(console.log);

				infoMessage = false;
				warningMessage = false;
			}
			else {
				await welcomeMessage.edit({ embeds: [welcomeEmbed] });
			}

			if(!infoMessage){
				const info = new EmbedBuilder()
				.setColor(0x0099FF)
				.setTitle('Gay+ Men Meditating')
				.setDescription('Server statistics pending...');

				await landing_zone.send({ embeds: [info] }).catch(console.log);
			}

			const warningDescription = [
				'```ansi',
				'\u001b[1;33mNew members:\u001b[0;33m We prioritise the privacy and security of our members. ' +
				'Write only simple text messages in this channel. ' +
				'Messages with links, attachments etc. will be immediately deleted. ' +
				'\u001b[0;31mThose with links to known high-risk domains will trigger a ban. ' +
				'\u001b[0;32mTo get access to all of the members and channels of this group, ' +
				'please reply to the questions above within 5 days of joining.\u001b[0m' +
				'```'
			].join('\n');

			const warningEmbed = new EmbedBuilder()
			.setColor(0xED4245)
			.setDescription(warningDescription);

			if (!warningMessage) {
				//await landing_zone.send({ embeds: [warningEmbed] }).catch(console.log);
			} else if (warningMessage.embeds[0]?.description !== warningDescription) {
				//await warningMessage.edit({ embeds: [warningEmbed] }).catch(console.log);
			}
		}
		else if (message.content.startsWith('.spam')) {
			if(!moderator){
				return message.reply(`${message.content} is mod only.`).catch(err => console.log(err));
			}
			maint.spamdata(message);
		}
		else {
			//message.reply(`Hello ${message.author}. I am a bot. I only understand what I have been programmed to understand. I don't understand your message.`).catch(err => console.log(err));
		}

		if (message.author.id !== ids.members.owner) {
			owner?.send(`${message.author} sent a message to the bot > ${message.content}`).catch(err => console.log(err));
		}

		return;
	}

	memberdb.activity(client,message.member,'messages');

	if (message.content.startsWith('.verify')) {
		if(!moderator){
			dismsg(message,'.verify is for moderators only.')
			return;
		}

		let member;

		const agerole = message.mentions.roles.first();

		if(message.mentions.members.size > 0){
			member = message.mentions.members.first();
			userid = member.id;
		}
		else {
			member = null;
			match = message.content.match(/<@!?(\d{17,19})>/);
			if (match) {
				userid = match[1];
			}
			else {
				userid = null;
			}
		}

		if(member && !member.roles.cache.has(ids.roles.verified)) {
			automod.verify(client,member,agerole);
		}
		else {
			if (userid) {
				try {
					const user = client.users.cache.get(userid) ?? await client.users.fetch(userid).catch(() => null);
					if (!Object.hasOwn(db.db,'autoverify')){
						db.db.autoverify = new Array();
					}
					av = new Object();
					av.userid = user?.id;
					av.username = user?.username;
					if (agerole) {
						av.agerole = agerole.id;
					}
					else {
						av.agerole = null;
					}
					av.update = new Date();

					const i = db.db.autoverify.findIndex(xav => xav.userid === user.id);

					if (i > -1) {
						db.db.autoverify[i] = av;
					} else {
						db.db.autoverify.push(av);
					}
					db.save = true;

					console.log(JSON.stringify(db.db.autoverify,null,2));
				} catch (error) {
					dismsg(message,'usage: .verify @member|@user [@agerole]')
				}
			} else {
				dismsg(message,'usage: .verify @member|@user [@agerole]')
			}
		}

		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.data')) {
		if(!moderator){
			dismsg(message,'.data is for moderators only.')
			return;
		}

		automod.data(message);
	}
	else if (message.content.startsWith('.tzset')) {
		memberdb.tzset(message);
	}
	else if (message.content.startsWith('.test')) {
		const result = automod.test(automod.msglc(message));
		message.reply(`${result.type}: ${result.rule}`).catch(err => console.log(err));
		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.autoverify')){
		if(message.mentions.members.size > 0){
			const member = message.mentions.members.first();
			automod.autoverify(client,member);
		}
	}
	else if (message.content.startsWith('.cleanup')) {
		if(!moderator){
			dismsg(message,'.cleanup is for moderators only.')
			return;
		}

		automod.message_cleanup(client);

		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.evalavatar')) {
	  const userId = message.mentions.users.first()?.id || message.author.id;
	  const member = await message.guild.members.fetch(userId).catch(() => null);

	  if (!member) return message.reply('Could not find that member in this server.');

	  const avatarEval = await jalendu.evaluateAvatar(member);
	  await message.reply(`\`\`\`json\n${JSON.stringify(avatarEval, null, 2)}\n\`\`\``).catch(console.error);
	}
	else if (message.content.startsWith('.avatar')) {

		if(message.mentions.members.size === 0){
			try {
				let msg = await message.channel.send('```usage: .avatar @member```').catch(err => console.log(err));
				setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
			} catch (error) {
				console.log("Error:" + error);
			}
			return;
		}

		const member = message.mentions.members.first();

		const embed = new EmbedBuilder()
		.setTitle(member.displayName + " " + member.user.username + " " + member.user.id )
		.setColor(0x00ffff)
		.setImage(member.user.displayAvatarURL({ format: 'png', size: 2048 }));

		message.channel.send({ embeds: [embed] }).catch(err => console.log(err));

		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.qo')) {
		qotd.qotd(message, moderator, admin);
	}
	else if (message.content.startsWith('.vcmon')) {
		vcmon.commands(message);
	}
	else if (message.content.startsWith('.vlc')) {
		vlc.message(message);
	}
	else if (message.content.startsWith('.spamscan')) {
		maint.spamscan(client, true);
	}
	else if (message.content.startsWith('.spam')) {
		if (message.reference && message.reference.messageId) {
			try {
				const repliedMessage = await message.fetchReference();
				maint.spamdata(repliedMessage, true);
			} catch (error) {
				console.log(error);
			}
		}
		else {
			maint.spamdata(message, false);
		}

		if (message) message.delete().catch(err => console.log(err));
	}

	const TWENTY_EIGHT_DAYS_MS = 28 * 24 * 60 * 60 * 1000;

	const joinedRecently = message.member.joinedTimestamp !== null &&
		Date.now() - message.member.joinedTimestamp < TWENTY_EIGHT_DAYS_MS;

	if(message.channel.id === ids.channels.landingZone) {
		if (message.member?.roles.cache.has(ids.roles.verified)) return;
		await jalendu.setTZ(message, false);
		const automodResult = await automod.automod(message);
		console.log(JSON.stringify(automodResult,null,2));
		if (message && automodResult.type === "none" || (automodResult.type === "verify" && automodResult.selfie === "required")){
			const aiResult = await jalendu.newcomers(message, owner, mem);
			console.log(JSON.stringify(aiResult,null,2));
		}
	}
	else if (message.channel.id === ids.channels.test_landingZone) {
		if (message.member?.roles.cache.has(ids.roles.test_verified)) return;
		console.log(JSON.stringify(await automod.automod(message, true),null,2));
	}
	else if (joinedRecently) {
		const automodResult = await automod.test(await automod.msglc(message));
		const ok = ['none', 'verify'];

		if (!ok.includes(automodResult.type)) {
			const report =
			`Recently joined member <@${message.author.id}> sent a message classified as ` +
			`${automodResult.type} to <#${message.channel.id}>:\n>>> ${message.content}<<<`;
			owner?.send(report).catch(err => console.log(err));
		}
	}

	if (message.channel.id === ids.channels.memberShortBios){
		await jalendu.setTZ(message,true);
	}
	else {
		await jalendu.setTZ(message,true);
	}

	await maint.spamcheck(message);
});


client.on('messageUpdate', async (oldMessage, newMessage) => {
	if (!newMessage) return;

  if (newMessage.partial) {
    try {
      await newMessage.fetch();
    } catch (err) {
      if (err?.code === 10008) return;
      return;
    }
  }

	if (newMessage.channel?.id === ids.channels.botCommands){
		bumps.bumps(newMessage);
	}

	if (newMessage.author?.bot || !newMessage.guild) return;

  if (newMessage.channel.id === ids.channels.landingZone) {
    if (newMessage.member?.roles.cache.has(ids.roles.verified)) return;
    console.log(JSON.stringify(await automod.automod(newMessage), null, 2));
  } else if (newMessage.channel.id === ids.channels.test_landingZone) {
    if (newMessage.member?.roles.cache.has(ids.roles.test_verified)) return;
    console.log(JSON.stringify(await automod.automod(newMessage, true), null, 2));
  }
});


client.on('voiceStateUpdate', async (oldState, newState) => {
	await vcmon.ping(client, oldState, newState);
	await vcmon.update(client, oldState, newState);
	await vlc.cinema(newState);
	await makeYourOwn.voiceStateUpdate(oldState, newState);
});



// for(key in db.db){
// 	if(key.startsWith('undefined')){
// 		console.log(key);
// 		delete db.db[key];
// 	}
// 	db.save=true;
// }


async function heartbeat() {

	let landingZone;

	if (version === 'prod') {
		landingZone = client.channels.cache.get(ids.channels.landingZone);
	}
	else {
		landingZone = client.channels.cache.get(ids.channels.test_landingZone);
	}

  if (!landingZone?.isTextBased()) return;

  try {
		const lzmessages = await landingZone.messages.fetch({ limit: 30 });

    // Find the specific bot message directly instead of looping through all 30
		const targetMessage = lzmessages.find(
      msg => msg.author.id === client.user.id && msg.embeds[0]?.title === 'Gay+ Men Meditating'
    );

    if (!targetMessage) return;

    // Single-pass count over guild members for better performance
    let verified = 0;
    let unverified = 0;
    let online = 0;
    let unverifiedOnline = 0;
		let modsOnline = 0;

    for (const member of targetMessage.guild.members.cache.values()) {
      if (member.user.bot) continue;

      const isOnline = Boolean(member.presence && member.presence.status !== 'offline');

      if (member.roles.cache.has(ids.roles.verified)) {
        verified++;
        if (isOnline) online++;
      }
      if (member.roles.cache.has(ids.roles.newcomer)) {
        unverified++;
        if (isOnline) unverifiedOnline++;
      }
      if (isOnline && member.roles.cache.has(ids.roles.moderator)) {
        modsOnline++;
      }
    }

    const now = new Date();
    const exactTime = time(now, TimestampStyles.ShortDateMediumTime);
    const relativeTime = time(now, TimestampStyles.RelativeTime);

    const info = new EmbedBuilder()
      .setColor(12320813)
      .setTitle('Gay+ Men Meditating')
      .setDescription(
        `Verified members: ${verified}, Online: ${online}\n` +
        `Unverified members: ${unverified}, Online: ${unverifiedOnline}\n` +
        `Moderators online: ${modsOnline}\n\n` +
        `<:heart_rainbow_flag:880767689017155635> ${exactTime} (${relativeTime})`
      )
			//.setThumbnail(targetMessage.guild.iconURL())
			;

    await targetMessage.edit({ embeds: [info] });
  } catch (err) {
    console.error('Heartbeat update failed:', err);
  }
}


client.on('guildMemberAdd', async member => {
	if (version === 'test') {
		// return;
	}

	try {
		const systemMessages = client.channels.cache.get(ids.channels.systemMessages);
		const landingZone = client.channels.cache.get(ids.channels.landingZone);
		const landingZoneLog = client.channels.cache.get(ids.channels.landingZoneLog);

		if (!systemMessages || !landingZone || !landingZoneLog) {
			console.log("Could not find either systemMessages, landingZone or landingZoneLog channels.");
			return;
		}

    if (member.roles.cache.has(ids.roles.member)) {
      await systemMessages.send(`New member ${member.user} was previously a verified member.`).catch(console.log);
    }

		await member.roles.add(ids.roles.newcomer).catch(err => console.log('Failed to add newcomer role:', err));

		const ONE_DAY_MS = 24 * 60 * 60 * 1000; // Adjust to 48 * 60 * 60 * 1000 if you prefer 2 days

		const username = member.user.username;
		const globalName = member.user.globalName ?? '';
		const displayName = member.displayName;

		const bannedInUser = automod.banned(username);
		const bannedInDisplay = automod.banned(globalName) || automod.banned(displayName);
		const badIdMatch =
		automod.badid(username) ||
			automod.badid(globalName) ||
			automod.badid(displayName);

		const avatarEval = await jalendu.evaluateAvatar(member);

		if (avatarEval.flagged){
			landingZoneLog.send(`${member}'s avatar is flagged as ${avatarEval.category}. ${avatarEval.reason}`);
		}

		if (bannedInUser || bannedInDisplay) {
			const label = bannedInUser ? 'user name' : 'display name';
			await member.roles.add([ids.roles.newcomerMuted, ids.roles.newcomerBadid]).catch(console.log);
			await member.roles.remove(ids.roles.newcomer).catch(console.log);
			await landingZone
			.send(`Excuse me ${member}, the ${label} that you have chosen indicates that you are an arsehole. We are an inclusive group but regretfully, we cannot accept arseholes as members at this time.`)
			.catch(console.log);
			await landingZoneLog
			.send(`${member}'s username or display name contains arseholic symbols. Member muted and enlarged avatar will not be posted.`)
			.catch(console.log);
		}
		else if (badIdMatch) {
			const accountAgeMs = Date.now() - member.user.createdTimestamp;
			const accountAgeHours = (accountAgeMs / (1000 * 60 * 60)).toFixed(1);

			// Never fetch, download, or embed the avatar on badid matches
			if (accountAgeMs < ONE_DAY_MS) {
				await landingZoneLog
				  .send(`🔨 Banning ${member} (\`${username}\` / \`${displayName}\`) — matched badid \`${badIdMatch}\` on a brand-new account (${accountAgeHours}h old). Avatar not fetched.`)
				  .catch(console.log);
				// await member
				//   .ban({ deleteMessageSeconds: 86400, reason: `Bad ID (${badIdMatch}) + throwaway account (${accountAgeHours}h old)` })
				//   .catch(console.log);
			} else {
				// Older account: leave unmuted for the landing-zone keyword honeypot; text-only alert to systemMessages
				await landingZoneLog
				  .send(`⚠️ ${member} (\`${username}\` / \`${displayName}\`) matched badid keyword \`${badIdMatch}\` (account age: ${Math.floor(accountAgeMs / ONE_DAY_MS)}d). Avatar withheld; watching in landing-zone.`)
				  .catch(console.log);
			}
		}
		else {
		  const avatarEval = await jalendu.evaluateAvatar(member);

		  const flagNote = avatarEval?.flagged && avatarEval.confidence >= 80
		    ? `⚠️ **Avatar Flagged (${avatarEval.category}, ${avatarEval.confidence}%):** ${avatarEval.reason}`
		    : null;

		  const embed = new EmbedBuilder()
		    .setTitle(`${member.displayName} (${member.user.username})`)
		    .setColor(flagNote ? 'Red' : 'Random')
		    .setImage(member.displayAvatarURL({ extension: 'png', size: 2048 }));

		  if (flagNote) {
		    embed.setDescription(flagNote);
		  }

		  await landingZoneLog.send({
		    content: `<@${member.id}>`,
		    embeds: [embed],
		  }).catch(console.error);

		  automod.autoverify(client, member);
		}


		memberdb.memdbset(member);
		memberdb.save();

	} catch (error) {
		console.log('Error handling guildMemberAdd:' + error);
	}
});


client.on("guildMemberUpdate", async (oldMember, newMember) => {
  if (oldMember.roles.cache.size > newMember.roles.cache.size) {
    oldMember.roles.cache.forEach(role => {
      if (!newMember.roles.cache.has(role.id)) {
				console.log(`role ${role.name} removed from ${oldMember.user.username}`);
      }
    });
  } else if (oldMember.roles.cache.size < newMember.roles.cache.size) {
    newMember.roles.cache.forEach(role => {
      if (!oldMember.roles.cache.has(role.id)) {
				console.log(`role ${role.name} added to ${oldMember.user.username}`);
      }
    });
  }

	if (oldMember.avatar !== newMember.avatar && newMember.avatar) {
	  const avatarEval = await jalendu.evaluateAvatar(newMember);

	  if (avatarEval?.flagged && avatarEval.confidence >= 80) {
	    const landingZoneLog = client.channels.cache.get(ids.channels.landingZoneLog);

	    if (landingZoneLog) {
	      const embed = new EmbedBuilder()
	        .setTitle(`${newMember.displayName} (${newMember.user.username})`)
	        .setDescription(
	          `⚠️ **New Server Avatar Flagged (${avatarEval.category}, ${avatarEval.confidence}%):** ${avatarEval.reason}`
	        )
	        .setColor('Red')
	        .setImage(newMember.displayAvatarURL({ extension: 'png', size: 2048 }));

	      await landingZoneLog.send({
	        content: `<@${newMember.id}>`,
	        embeds: [embed],
	      }).catch(console.error);
	    }
	  }
	}

	memberdb.memdbset(newMember);
	memberdb.save();
});


client.on(Events.GuildScheduledEventCreate, (guildScheduledEvent) => {
  maint.eventSpam(client);
});

client.on(Events.GuildScheduledEventUpdate, (oldGuildScheduledEvent, newGuildScheduledEvent) => {
  maint.eventSpam(client);
});


let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down bot cleanly...`);

  // Force exit after 5 seconds if client.destroy() hangs
  const forceExitTimer = setTimeout(() => {
    console.log('Shutdown timed out, forcing exit.');
    process.exit(1);
  }, 5000);
  forceExitTimer.unref();

  try {
    db.save = true;
    await db.filesave();
    await qotd.qotd('tojson');

    timers.bot_heartbeat_time = new Date();
    writeFileSync('./data/timers.json', JSON.stringify(timers, null, 2));
		console.log(timers.bot_heartbeat_time);

    await client.destroy(); // Disconnects from Discord Gateway cleanly
    console.log('Shutdown complete.');
    process.exit(0);
  } catch (err) {
		console.log('Error during shutdown:' + err);
    process.exit(1);
  }
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGQUIT', () => shutdown('SIGQUIT'));
