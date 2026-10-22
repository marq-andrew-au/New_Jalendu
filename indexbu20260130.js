
const version = 'prod';

let { token, testtoken } = require('./config.json');

let username = 'Jalendu';

if (version === 'test') {
	username = 'Jalendu Testing';
	token = testtoken;
}

const { Client, Events, GatewayIntentBits, EmbedBuilder } = require('discord.js');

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
});

const db = require('./code/text_database.js');

db.load();

var maint = require('./code/maint.js');

var vcmon = require('./code/vcmon.js');

vcmon.init();

var automod = require('./code/automod.js');

automod.setup();


client.once(Events.ClientReady, (readyClient) => {
	console.log(`Ready! Logged in as ${readyClient.user.tag}`);

	client.user.setUsername(username);

	client.user.setActivity();
	client.user.setStatus(':rainbow_flag:');

	checkminutes = 24 * 60;
	checkthe_interval = checkminutes * 60 * 1000;

	maint.newcomers(client);

	automod.message_cleanup(client);

	setInterval(function() {
		maint.newcomers(client);
		automod.message_cleanup(client);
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
	}, checkthe_interval);

});


try {
  client.login(token);
} catch (e) {
  console.log(e);
  process.kill(1);
}


client.on('messageCreate', async message => {
	if (!message) return;
  if (message.author.bot) return;
	if (message.channel.type === 'DM') return;
	if (!message.member) return;

	moderator = (message.member.roles.cache.some(rolen => rolen.name === 'moderator'));

	admin = (message.member.roles.cache.some(rolen => rolen.name === 'admin'));

	if (message.content.startsWith('.verify')) {
		if(!moderator){
			try {
				let msg = await message.channel.send('```.verify is for moderators only.```').catch(err => console.log(err));
				setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
			} catch (error) {
				console.error("Error:", error);
			}
			return;
		}

		if(message.mentions.members.size === 0){
			try {
				let msg = await message.channel.send('```usage: .verify @member [@agerole]```').catch(err => console.log(err));
				setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
			} catch (error) {
				console.error("Error:", error);
			}
			return;
		}

		const member = message.mentions.members.first();
		const agerole = message.mentions.roles.first();

		automod.verify(client,member,agerole);

		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.data')) {
		if(!moderator){
			try {
				let msg = await message.channel.send('```.datacheck is for moderators only.```').catch(err => console.log(err));
				setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
			} catch (error) {
				console.error("Error:", error);
			}
			return;
		}

		automod.data(message);

		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.test')) {
		result = automod.test(automod.msglc(message));
		message.reply(`${result.type}: ${result.rule}`).catch(err => console.log(err));
		if (message) message.delete().catch(err => console.log(err));
	}
	else if (message.content.startsWith('.cleanup')) {
		if(!moderator){
			try {
				let msg = await message.channel.send('```.datacheck is for moderators only.```').catch(err => console.log(err));
				setTimeout(() => { if (msg) msg.delete().catch(err => console.log(err)) }, 3000);
			} catch (error) {
				console.error("Error:", error);
			}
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

	console.log(message.channel.name);

	if(message.channel.name === 'landing-zone') {
		console.log(message.content);
		console.log(JSON.stringify(automod.automod(message),null,2));
	}
	else if (message.channel.name === 'test_landing-zone') {
		console.log(JSON.stringify(automod.automod(message, true),null,2));
	}

});


client.on('voiceStateUpdate', (oldState, newState) => {
	vcmon.ping(client, oldState, newState);
  vcmon.update(client, oldState, newState);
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

  await landing_zone.messages.fetch({ limit: 100 }).then(messages => {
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


client.on('guildMemberAdd', member => {

  const mods = client.channels.cache.get('827889605994872863');

  if (member.roles.cache.some(rolen => rolen.name === 'member')) {
    mods.send(`New member ${member.user} was previously a verified member.`);
  }

  let role = member.guild.roles.cache.find(rolen => rolen.name === `newcomer`);
  member.roles.add(role);

  const embed = new EmbedBuilder()
    .setTitle(member.displayName + " " + member.user.username + " " + member.user.id )
    .setColor(0x00ffff)
    .setImage(member.user.displayAvatarURL({ format: 'png', size: 2048 }));

  mods.send({ embeds: [embed] });

  const landing_zone = client.channels.cache.get('851056727419256902');

  let muted = member.guild.roles.cache.find(rolen => rolen.name === `newcomer-muted`);

  let badid = member.guild.roles.cache.find(rolen => rolen.name === `newcomer-badid`);

	console.log(member.user.username);
	console.log(member.displayName);

  if (automod.banned(member.user.username)) {
    member.roles.add(muted);
    member.roles.add(badid);
    landing_zone.send(`Excuse me ${member}, the user name that you have chosen indicates that you are an arsehole. We are an inclusive group but regretfully, we cannot accept arseholes as members at this time.`);
  }
  else if (automod.banned(member.displayName)) {
    member.roles.add(muted);
    member.roles.add(badid);
    landing_zone.send(`Excuse me ${member}, the display name that you have chosen indicates that you are an arsehole. We are an inclusive group but regretfully, we cannot accept arseholes as members at this time.`);
  }
  else if (automod.badid(member.user.username)) {
    member.roles.add(muted);
    member.roles.add(badid);
    landing_zone.send(`Excuse me ${member}, your username/profile indicates that you don't intend to join this group for its intended purpose. Please DM a mod if I'm mistaken.`);
  }
  else if (automod.badid(member.displayName)) {
    member.roles.add(muted);
    member.roles.add(badid);
    landing_zone.send(`Excuse me ${member}, your username/profile indicates that you don't intend to join this group for its intended purpose. Please DM a mod if I'm mistaken.`);
  }
  else {

  }
});


function quit(sig){
  db.filesave();
  //qotd.qotd('tojson');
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
