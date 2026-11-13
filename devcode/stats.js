
const version = 'test';

const db = require('./code/text_database.js');

db.load();

const memberdb = require('./code/memberdb.js');

memberdb.load();

function wrap24(n) {
  return ((n % 24) + 24) % 24;
}


//module.exports.vcstats = async function(client, restart) {
async function vcstats(client, restart) {

  let output;

  if(version === "prod"){
    output = client.channels.cache.get('1561891645379706990');
  }
  else {
    output = client.channels.cache.get('1569561831616548874');
  }

  oldmessages = new Array();

  const fetched = await output.messages.fetch({ limit: 100 }).catch(err => console.log(err));

  if (fetched.size > 0) {
    if (restart) {
      await output.bulkDelete(fetched.size).catch(err => console.log(err));
    }
  }
  else {
    restart = true;
  }

  if(!restart){
    fetched.forEach(message => {
      oldmessages.unshift(message.id);
    });
  }

  console.log(restart);

  let vcstats = new Array();
  let gtotal = 0;
  let gmax = 0;
  for (const [channelId, vc] of Object.entries(db.db.vcmon_usage)) {
    totals = new Object();
    totals.name = vc.name;
    totals.id = channelId;
    totals.total = 0;

    totals.hourly = new Array(24).fill(0);
    totals.hourlyMax = 0;

    for (const [id, duration] of Object.entries(vc)) {
      let time = new Date(id);
      if (id !== 'name') {
        totals.total = totals.total + (duration || 0);

        totals.hourly[time.getUTCHours()] = totals.hourly[time.getUTCHours()] + (duration || 0);

        totals.hourlyMax = Math.max(totals.hourlyMax,totals.hourly[time.getUTCHours()]);

        gmax = Math.max(gmax,totals.hourly[time.getUTCHours()]);
      }
    }

    gtotal = gtotal + totals.total;

    vcstats.push(totals);
  }

  vcstats.sort((a, b) => b.total - a.total);

  result = "MOST POPULAR VOICE CHANNELS";
  usage = "";

  for (const stat of vcstats) {
    stat.percent = stat.total / gtotal;

    stat.formattedPercent = new Intl.NumberFormat('en-US', {
      style: 'percent',
      maximumFractionDigits: 1
    }).format(stat.percent);

    stat.rightAligned = stat.formattedPercent.padStart(6, ' ');

    if (stat.name === 'cinema'){
      stat.name = stat.name + ' *';
    }

    result = result + '\n' + stat.name.padEnd(25, ' ') + stat.rightAligned;

    stat.usage = `${stat.name} Hourly Usage.`;
    stat.usage = stat.usage + `\nUT IN AU WC EC`;

    for (let i = 0; i < stat.hourly.length; i++) {
      UT = String(i).padStart(2, '0') + " ";
      IN = String(wrap24(i + 5)).padStart(2, '0') + " ";
      AU = String(wrap24(i + 10)).padStart(2, '0') + " ";
      WC = String(wrap24(i - 7)).padStart(2, '0') + " ";
      EC = String(wrap24(i - 4)).padStart(2, '0') + " ";

      scale = Math.trunc(24 * stat.hourly[i]/gmax); //stat.hourly[i]/stat.hourlyMax

      if (stat.hourly[i] === 0){
        bar = "";
      }
      else if (scale === 0){
        bar = "."
      }
      else {
        bar = "*".repeat(scale);
      }

      // stat.usage = stat.usage + '\n' +
      // UT + IN + AU + WC + EC +
      // "|" + "*".repeat(30 * stat.hourly[i]/stat.hourlyMax);

      stat.usage = stat.usage + '\n' +
      UT + IN + AU + WC + EC +
      "|" + bar;
    }

    stat.usage = stat.usage + '\n' + "Based on usage over the last year.";
    stat.usage = stat.usage + '\n' + "UTC, India, Australia (Brisbane), USA West Coast, East Coast.";
  }

  result = result + '\n' + "Based on usage over the last year. * cinema is distorted.";

  if(restart || oldmessages.length < 1){
    output.send("```" + result + "```").catch(err => { console.log(err) });
  }
  else{
    output.messages.edit(oldmessages[0], "```" + result + "```").catch(err => { console.log(err) });
  }

  for (let i = 0; i < 4; i++) {
    if(restart || oldmessages.length < i + 1){
      output.send("```" + vcstats[i].usage + "```").catch(err => { console.log(err) });
    }
    else {
      output.messages.edit(oldmessages[i + 1], "```" + vcstats[i].usage + "```").catch(err => { console.log(err) });
    }
  }
}



const { Client, GatewayIntentBits, Partials } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // Privileged intent
    GatewayIntentBits.DirectMessages  // Optional: only if fetching DMs
  ],
  partials: [Partials.Channel] // Required if using DirectMessages
});

console.log("Waiting for client");

client.once('clientReady', async () => {
  console.log("Ready");
  vcstats(client,false);
});

client.login("MTA5OTMwMTEzNjMwMjg3MDY4OQ.GKe39Y.2A_GqOnSyCemOzwvIGScIo1gE8Qvnni6q5LfKM");
