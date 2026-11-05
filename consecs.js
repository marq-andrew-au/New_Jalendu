const version = 'test';

let { token, testtoken } = require('./config.json');

let username = 'Jalendu';

if (version === 'test') {
	username = 'Jalendu Testing';
	token = testtoken;
}

const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');

console.log('Creating Client');

const { Client, Events, GatewayIntentBits, EmbedBuilder, ChannelType, Partials, Invite } = require('discord.js');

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
});

const db = require('./code/text_database.js');

db.load('prod');

console.log('Loading Member DB');

const memberdb = require('./code/memberdb.js');

memberdb.load('prod');

var automod = require('./code/automod.js');

automod.setup();

try {
  client.login(token);
} catch (e) {
  console.log(e);
  process.kill(1);
}


/*
@Rico wrote:
36, US, Gay - I do meditate sometimes but not often I need someone to encourage me to keeping up the habit , and I feel this place will be like a safe place for me and type of dude I am love y’all @moderator
*/

function gettruedays(member, activity){
	if(!member["last_" + activity + "_time"]){
		return 0;
	}

	if(!member["consecutive_" + activity + "_days"]){
		return 0;
	}

	const activityday = new Date(member["last_" + activity + "_time"]);
  activityday.setHours(0, 0, 0, 0);

	const yesterday = new Date();
	yesterday.setDate(yesterday.getDate() - 1);
	yesterday.setHours(0, 0, 0, 0);

	if (activityday < yesterday){
		console.log(`${member.displayName}'s ${activity} reset.`)
		return 0;
	}
	{
		return member["consecutive_" + activity + "_days"];
	}
}

function consec(){
	consecs = new Object();
	consecs.meditation = new Array();
	consecs.yoga = new Array();
	let truedays;

	for (const [id, member] of Object.entries(memberdb.memberdb)) {
		truedays = gettruedays(member, "meditation");
		consecs.meditation[truedays] = (consecs.meditation[truedays] || 0) + 1;
		truedays = gettruedays(member, "yoga");
		consecs.yoga[truedays] = (consecs.meditation[truedays] || 0) + 1;
	}

	consecs.meditation = Array.from(consecs.meditation, val => val ?? 0);
	consecs.yoga = Array.from(consecs.yoga, val => val ?? 0);

	console.log(consecs);
}

consec();
