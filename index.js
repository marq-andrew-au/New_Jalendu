
let { version } = require('./environment.json');

let { token, testtoken } = require('./config.json');

let username = 'Jalendu';

if (version === 'test') {
	username = 'Jalendu Testing';
	token = testtoken;
}

const https = require('node:https');

const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first');

const { Agent } = require('undici');
//
// const makeAgent = (Agent) => new Agent({
//   keepAlive: true,
//   maxSockets: 100,
//   scheduling: 'fifo'
// });

// const https = require('node:https');
//
// const makeAgent = () => new https.Agent({
//   keepAlive: true,
//   maxSockets: 100,
//   scheduling: 'fifo'
// });

console.log('Creating Client');

console.time('DNS Lookup');

dns.lookup('discord.com', (err, address) => {
  console.timeEnd('DNS Lookup');
  console.log(`Resolved to: ${address}`);
});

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
	rest: {
    timeout: 15_000, // Aborts any stuck REST request after 15 seconds
    agent: new Agent({
      connections: 100,
      keepAliveTimeout: 10_000,
      connect: {
        timeout: 10_000, // Fails fast if the initial connection hangs
      },
    }),
  },
});


client.on('debug', (info) => {
  console.log(`[DEBUG] ${new Date().toISOString()} - ${info}`);
});

client.on('warn', (info) => console.log(`[WARN] ${info}`));

client.on('error', (error) => console.error(`[ERROR]`, error));

client.on('shardConnect', (shardId, guilds) => {
  console.log(`[PROGRESS] Shard ${shardId} connected to Discord.`);
});

client.on('shardReady', (shardId) => {
  console.log(`[PROGRESS] Shard ${shardId} is ready and cached.`);
});

const fs = require('fs');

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

const verifiedRole = '836590097318019092';
const newcomerRole = '851071523543973928';
const memberRole = '888303776451149844';
const mutedRole = '875625871967404063';
const badidRole = '1296347199914901516';
const remindedRole = '877784942107578438';
const spokeRole = '877790440106123315';
const kickedRole = '877790440106123315';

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

console.time('Total Login Time');

client.once(Events.ClientReady, async (readyClient) => {
	console.timeEnd('Total Login Time');

	console.log(`Ready! Logged in as ${readyClient.user.tag}`);

	db.db.bot_restart_time = new Date();

	if(!Object.hasOwn(db.db,'bot_heartbeat_time')) {
		db.db.bot_heartbeat_time = new Date();
  }

	// db.db.spamdata =
	// [
	//   { type: 'Invite', inviteLink: 'discord.gg/MC57wTZPaN' },
	//   { type: 'Invite', inviteLink: 'MC57wTZPaN' },
	//   {
	//     type: 'image',
	//     imageName: 'image.jpg',
	//     imageURL: 'https://cdn.discordapp.com/attachments/878067707889713193/1561995349181333574/image.jpg?ex=6ae0f2c7&is=6adfa147&hm=f5034893b0f4b14fc30dd6eb5c9223b8223293a7085f444e5962fe827f3ed316&',
	//     imageSize: 91184,
	//     imageType: 'image/jpeg',
	//     imageHash: '4bde1cd94ef2783d54d72cf22054eebb96ca53942f95c63bf1c898c017818b89'
	//   },
	//   {
	//     type: 'image',
	//     imageName: 'image.jpg',
	//     imageURL: 'https://cdn.discordapp.com/attachments/878067707889713193/1561995349554495558/image.jpg?ex=6ae0f2c7&is=6adfa147&hm=820586b7eb23dea55f4a9fb69204178720c596e4774bda76f3c4d87bf301a67d&',
	//     imageSize: 88705,
	//     imageType: 'image/jpeg',
	//     imageHash: '1ebe26b7afc13eefd3eeebba9f66f84ad42d88c9c3eb7d24ba7da4af6e937c34'
	//   },
	//   {
	//     type: 'image',
	//     imageName: 'image.jpg',
	//     imageURL: 'https://cdn.discordapp.com/attachments/878067707889713193/1561995349986517012/image.jpg?ex=6ae0f2c7&is=6adfa147&hm=cd24cf8d52d110816f89be370a3763b346063eb9864d4c32ae087805a5e185b2&',
	//     imageSize: 76782,
	//     imageType: 'image/jpeg',
	//     imageHash: 'e6dea8180b678ed96c4d298591f5fd9e521139af5563242a8a16eb2c233489ef'
	//   },
	//   {
	//     type: 'image',
	//     imageName: 'image.jpg',
	//     imageURL: 'https://cdn.discordapp.com/attachments/878067707889713193/1561995350372524042/image.jpg?ex=6ae0f2c7&is=6adfa147&hm=d1fe05c26ef3c34c55538cf90c937b73a24b0b6fbafea6face54b0cea7ff797c&',
	//     imageSize: 96325,
	//     imageType: 'image/jpeg',
	//     imageHash: '3cd0b6d0e9dabf7f1c38dd9502f33138364ad8334d1508a46d3a26deb8980dae'
	//   }
	// ];

	db.save = true;

	let downtime = (db.db.bot_restart_time - db.db.bot_heartbeat_time) / (1000 * 60);

	const bot_commands = await client.channels.cache.get('834013095805452318');
	const owner = await client.users.fetch('679465390841135126');

	owner?.send(`${username} has restarted at ${db.db.bot_restart_time}. Down time was ${downtime} minutes.`).catch(err => console.log(err));

	client.user.setUsername(username);

	client.user.setActivity();
	client.user.setStatus(':rainbow_flag:');

	memberdb.fullload(client);

	checkminutes = 24 * 60;
	checkthe_interval = checkminutes * 60 * 1000;

	maint.newcomers(client);
	maint.budelete("data");
	maint.budelete("db");
	automod.message_cleanup(client);
	qotd.ask(client);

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
  }, checkthe_interval);

	checkminutes = 1;
	checkthe_interval = checkminutes * 30 * 1000;

	setInterval(function() {
		vcmon.check_camera_on(client);
		heartbeat();

		db.db.bot_heartbeat_time = new Date();
	}, checkthe_interval);

	checkminutes = 10;
	checkthe_interval = checkminutes * 60 * 1000;

	setInterval(function() {
		db.save = true;
		maint.spamscan(client, false);
	}, checkthe_interval);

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
	  console.error("Error:", error);
  }
}


function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}


var fileContent = fs.readFileSync('./data/neutralNames.json');
let neutralNames = JSON.parse(fileContent);
//neutralNames.neutralNames = shuffle(neutralNames.neutralNames);

fileContent = fs.readFileSync('./data/aliases.json');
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

  fs.writeFile('./data/aliases.json', JSON.stringify(aliases, null, 2), 'utf8', (err) => {
    if (err) {
      console.error("An error occurred while writing JSON Object to File.", err);
      return;
    }
  });

	console.log(aliases);

	try {
    const channel = await client.channels.fetch(channelid);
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

  if (message.author.bot) return;

	let guild, member, moderator, dm, channel_name, admin, channelid;

	if (message.channel.type === ChannelType.DM) {
		guild = client.guilds.cache.get('827888294100074516');
		mem = await guild.members.fetch(message.author.id);
		if (!mem) return;
		dm = true;
		channel_name = 'dm';
		channelid = '0';
	}
	else {
		guild = message.guild;
		mem = message.member;
		dm = false;
		channel_name = message.channel.name;
		channelid = message.channel.id;
	}

	moderator = (mem.roles.cache.some(rolen => rolen.name === 'moderator'));

	admin = (mem.roles.cache.some(rolen => rolen.name === 'admin'));

	const ownerid = '679465390841135126';
  const owner = await client.users.fetch(ownerid).catch(() => null);

	if (dm){
		if (message.content.startsWith('.qo')) {
			qotd.qotd(message, moderator, admin);
		}
		else if (message.content.startsWith('#')) {
			if (message.content.startsWith('#a')) {
				anon(client,message,'1501841612202835968');
			}
			else if (message.content.startsWith('#q')) {
				anon(client,message,'900243601303420988');
			}
			else if (message.content.startsWith('#p')) {
				anon(client,message,'1287492763268681831');
			}
			else {
				message.reply(`Anonymous messages must begin with #a for the anonymous messages channel or #q for the qotw channel or #p for the polls channel.`).catch(err => console.log(err));
			}
		}
		else if (message.content.startsWith('.refresh stats')) {
			maint.vcstats(client, true);
		}
		else if (message.content.startsWith('.spamscan')) {
			maint.spamscan(client, true);
		}
		else if (message.content.startsWith('.spam')) {
			maint.spamdata(message);
		}
		else {
			message.reply(`Hello ${message.author}. I am a bot. I only understand what I have been programmed to understand. I don't understand your message.`).catch(err => console.log(err));
		}

    if (message.author.id !== ownerid) {
		  owner.send(`${message.author} sent a message to the bot > ${message.content}`).catch(err => console.log(err));
		}

		return;
	}

	memberdb.activity(client,message.member,'messages');

  if (message.content.startsWith('.verify')) {
		if(!moderator){
			dismsg(message,'.verify is for moderators only.')
			return;
		}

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

		if(member && !member.roles.cache.has(verifiedRole)) {
			automod.verify(client,member,agerole);
		}
		else {
      if (userid) {
        try {
          const user = await client.users.fetch(userid);
				  if (!Object.hasOwn(db.db,'autoverify')){
					  db.db.autoverify = new Array();
				  }
					av = new Object();
					av.userid = user.id;
					av.username = user.username;
					if (agerole) {
					  av.agerole = agerole.id;
				  }
					else {
						av.agerole = null;
					}
					av.update = new Date();

					i = db.db.autoverify.findIndex(xav => xav.userid === user.id);

					if(i > -1){
						db.db.autoverify.splice(i, 1, av);
					}
					else {
				    db.db.autoverify.push(av);
					}
				  db.save = true;
        } catch (error) {
					dismsg(message,'usage: .verify @member|@user [@agerole]')
        }
      } else {
				dismsg(message,'usage: .verify @member|@user [@agerole]')
      }
		}

		console.log(JSON.stringify(db.db.autoverify,null,2));

		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.data')) {
		if(!moderator && version === 'prod'){
			dismsg(message,'.data is for moderators only.')
			return;
		}

		automod.data(message);
	}
	else if (message.content.startsWith('.test')) {
		result = automod.test(automod.msglc(message));
		message.reply(`${result.type}: ${result.rule}`).catch(err => console.log(err));
		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.autoverify')){
		if(message.mentions.members.size > 0){
			member = message.mentions.members.first();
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
	else if (message.content.startsWith('.avatar')) {

		if(message.mentions.members.size === 0){
			try {
				let msg = await message.channel.send('```usage: .avatar @member```').catch(err => console.log(err));
				setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
			} catch (error) {
				console.error("Error:", error);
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
	else if (message.content.startsWith('.channels')) {
		if(!admin){
			dismsg(message,'.channels is for admin only.')
			return;
		}

		maint.channels(client,'836590097318019092','887168812632391740');
		maint.channels(client,'828732299390353448','887168976742912001');
  }
	else if (message.content.startsWith('.qo')) {
		qotd.qotd(message, moderator, admin);
	}
	else if (message.content.startsWith('.vcmon')) {
		vcmon.commands(message);
	}
	else if (message.content.startsWith('.welcome')) {
		if(!admin){
			dismsg(message,'.welcome is for admin only.')
			return;
		}

		var fileContent = fs.readFileSync('./data/welcome.json');
		welcome = JSON.parse(fileContent);

		const landing_zone = client.channels.cache.get('851056727419256902');

		const fetched = await landing_zone.messages.fetch({ limit: 100 });

		if (fetched.size > 0) {
			landing_zone.bulkDelete(fetched.size).catch(console.error);
		}

		landing_zone.send({ embeds: [welcome] })
			.then((msg) => {
				msg.pin();
			})
			.catch(console.error);

		const info = new EmbedBuilder()
			.setColor(0x0099FF)
			.setTitle('Gay+ Men Meditating')
			.setDescription('Server statistics pending...')
			.setThumbnail(message.guild.iconURL({ dynamic: true }));

		landing_zone.send({ embeds: [info] }).catch(console.error);
	}
	else if (message.content.startsWith('.spamscan')) {
		maint.spamscan(client, true);
	}
	else if (message.content.startsWith('.spam')) {
		if(!moderator){
			dismsg(message,'.spam is for moderators only.')
			return;
		}

		if (message.reference && message.reference.messageId) {
			try {
				const repliedMessage = await message.fetchReference();
				maint.spamdata(repliedMessage);
			} catch (error) {
				console.log(error);
			}
		}
		else {
			maint.spamdata(message);
		}

		if (message) message.delete().catch(err => console.log(err));
	}


	if(message.channel.name === 'landing-zone') {
		console.log(JSON.stringify(automod.automod(message),null,2));
	}
	else if (message.channel.name === 'test_landing-zone') {
		console.log(JSON.stringify(automod.automod(message, true),null,2));
	}

	maint.spamcheck(message);
});


client.on('voiceStateUpdate', (oldState, newState) => {
	if(version === 'prod'){
		vcmon.ping(client, oldState, newState);
  	vcmon.update(client, oldState, newState);
	}
});



// for(key in db.db){
// 	if(key.startsWith('undefined')){
// 		console.log(key);
// 		delete db.db[key];
// 	}
// 	db.save=true;
// }


async function heartbeat(){

  const landing_zone = client.channels.cache.get('851056727419256902');

  await landing_zone.messages.fetch({ limit: 30 }).then(messages => {
    messages.forEach(message => {
      if (message.embeds[0]) {
        if (message.embeds[0].title === 'Gay+ Men Meditating') {

          const verified = message.guild.members.cache.filter(member => !member.user.bot && member.roles.cache.find(r => r.name === 'verified')).size;

          const unverified = message.guild.members.cache.filter(member => !member.user.bot && member.roles.cache.find(r => r.name === 'newcomer')).size;

          const online = message.guild.members.cache.filter(member => !member.user.bot && member.presence && member.presence.status !== 'offline' && member.roles.cache.find(r => r.name === 'verified')).size;

          const unverifiedol = message.guild.members.cache.filter(member => !member.user.bot && member.presence && member.presence.status !== 'offline' && member.roles.cache.find(r => r.name === 'newcomer')).size;

          const mods = message.guild.members.cache.filter(member => !member.user.bot && member.presence && member.presence.status !== 'offline' && member.roles.cache.find(r => r.name === 'moderator')).size;

          const now = new Date();

          const heartbeat = '<:heart_rainbow_flag:880767689017155635> ' + now.toISOString();

          const info = new EmbedBuilder()
          .setColor(12320813)
          .setTitle('Gay+ Men Meditating')
          .setDescription(`Verified members: ${verified}, Online: ${online}\nUnverified members: ${unverified}, Online: ${unverifiedol}\nModerators online: ${mods}\n \n${heartbeat}`)
          .setThumbnail(message.guild.iconURL({ dynamic: true }));

					if (message.author.id === client.user.id) {
          	message.edit({ embeds: [info] }).catch(err => { console.log(err) });
					}
        }
      }
		});
	});
}


client.on('guildMemberAdd', async member => {
  if (version === 'test') {
    // return;
  }

  try {
    const mods = await client.channels.fetch('827889605994872863');
    const landing_zone = await client.channels.fetch('851056727419256902');

    if (!mods || !landing_zone) {
      console.error("Could not find mods or landing zone channels.");
      return;
    }

    if (member.roles.cache.has(memberRole)) {
      await mods.send(`New member ${member.user} was previously a verified member.`).catch(console.error);
    }

    await member.roles.add(newcomerRole).catch(err => console.log('Failed to add newcomer role:', err));

    const username = member.user.username;
    const displayName = member.displayName;

    if (automod.banned(username)) {
      await member.roles.add([mutedRole, badidRole]).catch(console.error);
      await member.roles.remove(newcomerRole).catch(console.error);
      await landing_zone.send(`Excuse me ${member}, the user name that you have chosen indicates that you are an arsehole. We are an inclusive group but regretfully, we cannot accept arseholes as members at this time.`).catch(console.error);
			await mods.send(`${member}'s username or display name contains arseholic symbols. Member muted and enlarged avatar will not be posted.`).catch(console.error);
    }
    else if (automod.banned(displayName)) {
      await member.roles.add([mutedRole, badidRole]).catch(console.error);
      await member.roles.remove(newcomerRole).catch(console.error);
      await landing_zone.send(`Excuse me ${member}, the display name that you have chosen indicates that you are an arsehole. We are an inclusive group but regretfully, we cannot accept arseholes as members at this time.`).catch(console.error);
			await mods.send(`${member}'s username or display name contains arseholic symbols. Member muted and enlarged avatar will not be posted.`).catch(console.error);
    }
    else if (automod.badid(username) || automod.badid(displayName)) {
      await member.roles.add([mutedRole, badidRole]).catch(console.error);
      await member.roles.remove(newcomerRole).catch(console.error);
      await landing_zone.send(`Excuse me ${member}, your username/profile indicates that you don't intend to join this group for its intended purpose. Please DM a mod if I'm mistaken.`).catch(console.error);
			await mods.send(`${member}'s username or display name suggests a spammer. Member muted and enlarged avatar will not be posted.`).catch(console.error);
    }
    else {
			const embed = new EmbedBuilder()
				.setTitle(`${member.displayName} (${member.user.username}) <@${member.id}>`)
				.setColor('Random')
				.setImage(member.user.displayAvatarURL({ extension: 'png', size: 2048 }));

			await mods.send({ embeds: [embed] }).catch(console.error);

      automod.autoverify(client, member);
    }

    memberdb.memdbset(member);
    memberdb.save();

  } catch (error) {
    console.error('Error handling guildMemberAdd:', error);
  }
});



client.on("guildMemberUpdate", (oldMember, newMember) => {
  if (oldMember.roles.cache.size > newMember.roles.cache.size) {
    oldMember.roles.cache.forEach(role => {
      if (!newMember.roles.cache.has(role.id)) {
        console.log(`role ${role} removed from ${newMember}`);
      }
    });
  } else if (oldMember.roles.cache.size < newMember.roles.cache.size) {
    newMember.roles.cache.forEach(role => {
      if (!oldMember.roles.cache.has(role.id)) {
        console.log(`role ${role} added to ${oldMember}`);
      }
    });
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


function quit(sig){
  db.save = true;
  db.filesave();
  qotd.qotd('tojson');
  //fs.appendFileSync('./logs/restarts.log', sig + ' ' + common_code.ts() + '\n');
  //console.log('/n' + filename + 'bye bye');
  process.exit();
}

process.on('SIGTERM', () => {
  quit('SIGTERM');
})

process.on('SIGINT', () => {
  quit('SIGINT');
})

process.on('SIGQUIT', () => {
  quit('SIGQUIT');
})
