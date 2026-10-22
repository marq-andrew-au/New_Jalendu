
const db = require('./code/text_database.js');

db.load();

const memberdb = require('./code/memberdb.js');

memberdb.load();

function wrap24(n) {
  return ((n % 24) + 24) % 24;
}

function vcstats() {
  let vcstats = new Array();
  let gtotal = 0;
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
      }
    }

    gtotal = gtotal + totals.total;

    vcstats.push(totals);
  }

  vcstats.sort((a, b) => b.total - a.total);

  result = "MOST POPULAR VOICE CHANNELS";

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

      stat.usage = stat.usage + '\n' +
      UT + IN + AU + WC + EC +
      "|" + "*".repeat(20 * stat.hourly[i]/stat.hourlyMax);
    }

    stat.usage = stat.usage + '\n' + "Based on usage over the last year.";
    stat.usage = stat.usage + '\n' + "UTC, India, Australia (Brisbane), USA West Coast, East Coast.";

    console.log(stat.usage);
  }

  result = result + '\n' + "Based on usage over the last year. * cinema is distorted.";

  console.log(result);
}

vcstats();
