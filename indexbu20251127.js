// Require the necessary discord.js classes
//const { Client, Events, GatewayIntentBits } = require('discord.js');
const { token } = require('./config.json');

const { Client, Events, GatewayIntentBits } = require('discord.js');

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


client.once(Events.ClientReady, (readyClient) => {
	console.log(`Ready! Logged in as ${readyClient.user.tag}`);

	client.user.setUsername('Jalendu');

	client.user.setActivity();
	client.user.setStatus(':rainbow_flag:');

	checkminutes = 24 * 60;
	checkthe_interval = checkminutes * 60 * 1000;

	maint.newcomers(client);

	setInterval(function() {
		maint.newcomers(client);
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
	}, checkthe_interval);

});


try {
  client.login(token);
} catch (e) {
  console.log(e);
  process.kill(1);
}


// client.on('messageCreate', message => {
//     if (message.author.bot) return;
//
// 		if (message.channelid==='851056727419256902' && message.content.startsWith('.verify')) {
//
// 		}
// });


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
