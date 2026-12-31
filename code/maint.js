let { version } = require('../environment.json');

let { ids } = require('../config.json');

const { ChannelType, PermissionsBitField, Invite, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

const { createHash } = require('node:crypto');

const fs = require('fs');

const path = require('path');

const crypto = require('crypto');

const db = require('../code/text_database.js');

const memberdb = require('../code/memberdb.js');

const vc_channels = require('../data/vc_channels.json');
const messages = require('../data/messages.json');

module.exports.fullSpamScan = false;

module.exports.newcomer_report = '';

module.exports.newcomers = function(client) {

  newcomer_report = '';

  newcomer_report = newcomer_report + '\n' + '__Newcomers reminder and exclusion.__\n';

  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  const init = new Date('2021-08-17T12:00:00+06:00');

  const mods = client.channels.cache.get(ids.channels.systemMessages);

  const newcomer = guild.roles.cache.get(ids.roles.newcomer);
  const newcomer_muted = guild.roles.cache.get(ids.roles.newcomerMuted);
  const newcomer_badid = guild.roles.cache.get(ids.roles.newcomerBadid);
  const newcomer_reminded = guild.roles.cache.get(ids.roles.newcomerReminded);
  const newcomer_kicked = guild.roles.cache.get(ids.roles.newcomerKicked);
  const member_role = guild.roles.cache.get(ids.roles.member);

  let muted = guild.roles.resolve(ids.roles.newcomerMuted).members;

  for (const member of muted) {
    if (!member[1].bot && (!member[1].roles.cache.has(ids.roles.verified))) {
      let joined = member[1].joinedTimestamp;

      if (joined < init) {
        joined = init;
      }

      currenttime = new Date();
      let joinelapsed = new Date(currenttime - joined) / (24 * 60 * 60 * 1000);

      if (joinelapsed > 1) {
        newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> muted --> kicked';
        member[1].roles.add(newcomer_kicked).catch(err => console.log(err));
        mods.send(`Muted newcomer ${member[1].user} has been removed.`).catch(err => console.log(err));
        member[1].kick('Inappropriate landing zone comment.').catch(err => console.log(err));
      }
    }
  }


  let members = guild.roles.resolve(ids.roles.newcomer).members;

  for (const member of members) {
    if (!member[1].bot && !member[1].roles.cache.has(ids.roles.verified)) {

      let spoke = '';

      if (member[1].roles.cache.has(ids.roles.newcomerSpoke)) {
        spoke = ' *';
      }

      let muted = '';

      if (member[1].roles.cache.has(ids.roles.newcomerMuted)) {
        muted = ' +';
      }

      let exmember = '';

      if (member[1].roles.cache.has(ids.roles.member)) {
        exmember = ' #';
      }

      let joined = member[1].joinedTimestamp;

      if (joined < init) {
        joined = init;
      }

      currenttime = new Date();
      let joinelapsed = new Date(currenttime - joined) / (24 * 60 * 60 * 1000);

      if (joinelapsed > 7) {
        newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> kicked : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
        if (!member[1].roles.cache.has(ids.roles.newcomerKicked)) {
          member[1].roles.add(newcomer_kicked).catch(err => console.log(err));
          mods.send(`${member[1].user} has been removed (7 days after joining).`).catch(err => console.log(err));
        }
        member[1].kick('Entry requirements unsatisfied after 7 days').catch(err => console.log(err));
      }
      else if (joinelapsed > 1) {
        if (member[1].roles.cache.has(ids.roles.newcomerBadid)) {
          newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> kicked : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
          member[1].roles.add(newcomer_kicked).catch(err => console.log(err));
          mods.send(`Bad ID newcomer ${member[1].user} has been removed.`).catch(err => console.log(err));
          member[1].kick('Inappropriate ID/Profile for group.').catch(err => console.log(err));
        }
        else {
          newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> reminded : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
          if (!member[1].roles.cache.has(ids.roles.newcomerReminded)) {
            member[1].roles.add(newcomer_reminded).catch(err => console.log(err));

            member[1].send(messages.reminder.content).catch(err => console.log(err));
            mods.send(`${member[1].user} has been reminded of the entry requirements (2 days after joining).`).catch(err => console.log(err));
          }
        }
      }
      else {
        newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> waiting : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
        if (member[1].roles.cache.has(ids.roles.newcomerReminded)) {
          member[1].roles.remove(newcomer_reminded).catch(err => console.log(err));
        }
        if (member[1].roles.cache.has(ids.roles.newcomerKicked)) {
          member[1].roles.remove(newcomer_kicked).catch(err => console.log(err));
        }
      }
    }
    else {

    }
  }

  newcomer_report = newcomer_report + '\n\n* Indicates that the member wrote a message in #landing-zone.';
  newcomer_report = newcomer_report + '\n+ Indicates that the member is muted.';
  newcomer_report = newcomer_report + '\n# Indicates that the member was previously a verified member.';

  console.log(newcomer_report);

}


module.exports.channelsold = async function(client, roleId, outputChannelId) {

  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  let categories = await guild.channels.cache.filter(channel => channel.type === ChannelType.GuildCategory);

  const sections = [];

  await categories.forEach(category => {

    const section = new Object();

    section.title = category.name.toUpperCase();
    section.order = category.rawPosition;
    section.channels = [];

    let channels = guild.channels.cache.filter(channel => channel.parentId === category.id);

    channels.forEach(channel => {
      const role = guild.roles.cache.get(roleId)
      const permissions = channel.permissionsFor(roleId);

      if (permissions && permissions.has(PermissionsBitField.Flags.ViewChannel)) {

        const item = new Object();

        if (channel.type === ChannelType.GuildText) {
          item.name = `**${channel}**`;
          item.topic = channel.topic;
        }
        else {
          item.name = `**${channel}**`;
          item.topic = vc_channels[channel.name];
        }

        item.order = channel.rawPosition;

        if (section.channels.length === 0) {
          section.channels.push(item);
        }
        else {
          let splice = 0;
          while (section.channels[splice].order < item.order) {
            splice = splice + 1
            if (splice === section.channels.length) {
              break;
            }
          }
          section.channels.splice(splice, 0, item);
        }
      }
    });

    if (sections.length === 0) {
      sections.push(section);
    }
    else {
      let splice = 0;
      while (sections[splice].order < section.order) {
        splice = splice + 1
        if (splice === sections.length) {
          break;
        }
      }
      sections.splice(splice, 0, section);
    }
  });

  const output = client.channels.cache.get(outputChannelId);

  const fetched = await output.messages.fetch({ limit: 100 }).catch(err => console.log(err));

  if (fetched.size > 0) {
    output.bulkDelete(fetched.size).catch(err => console.log(err));
  }

  let content = '**Channels Directory**\n\n';
  let newcontent = '';

  for (let i = 0; i < sections.length; i++) {
    if (sections[i].channels.length > 0) {
      newcontent = '**' + sections[i].title + '**\n\n\u200B';
      if ((content + newcontent).length > 2000) {
        output.send(content).catch(err => console.log(err));
        content = '';
      }
      content = content + newcontent;
    }

    for (let j = 0; j < sections[i].channels.length; j++) {
      newcontent = sections[i].channels[j].name + ' : ' + sections[i].channels[j].topic + '\n\n\u200B';
      if ((content + newcontent).length > 2000) {
        output.send(content).catch(err => console.log(err));
        content = '';
      }
      content = content + newcontent;
    }
  }

  output.send(content).catch(err => console.log(err));
}


module.exports.channels = async function(client, roleId, outputChannelId) {
  const guild = client.guilds.cache.get(ids.gayMenMeditating);
  const categories = guild.channels.cache
    .filter(channel => channel.type === ChannelType.GuildCategory)
    .sort((a, b) => a.rawPosition - b.rawPosition);

  const sections = [];
  const aiEntries = [];

  categories.forEach(category => {
    const channels = guild.channels.cache
      .filter(channel => channel.parentId === category.id)
      .sort((a, b) => a.rawPosition - b.rawPosition);

    const visibleChannels = [];

    channels.forEach(channel => {
      const permissions = channel.permissionsFor(roleId);

      if (permissions && permissions.has(PermissionsBitField.Flags.ViewChannel)) {
        const hasTopic = [
          ChannelType.GuildText,
          ChannelType.GuildForum,
          ChannelType.GuildAnnouncement,
        ].includes(channel.type);

        const topic = hasTopic ? channel.topic : vc_channels[channel.name];

        const cleanTopic = topic
        ? topic.replace(/(^|\s)#([a-z0-9-_]+)/gi, (match, prefix, name) => {
          const target = guild.channels.cache.find(c => c.name === name.toLowerCase());
          return target ? `${prefix}<#${target.id}>` : match;
        })
        : '';

        const line = cleanTopic ? `**${channel}** — ${cleanTopic}` : `**${channel}**`;
        visibleChannels.push(line);

        aiEntries.push(
          `[Channel: ${channel.name} | Mention: <#${channel.id}>]${cleanTopic ? ` — ${cleanTopic}` : ''}`
        );
      }
    });

    if (visibleChannels.length > 0) {
      sections.push({
        title: category.name.toUpperCase(),
        lines: visibleChannels,
      });
    }
  });

  const output = client.channels.cache.get(outputChannelId);

  // Clear previous directory messages (await ensures deletion finishes before posting)
  const fetched = await output.messages.fetch({ limit: 100 }).catch(console.error);
  if (fetched && fetched.size > 0) {
    await output.bulkDelete(fetched, true).catch(console.error);
  }

  // Optional: Customize accent colors per category name (falls back to Teal)
  const categoryColors = {
    'WELCOME': '#F1C40F',
    'TEXT AND PICTURE CHANNELS': '#1ABC9C',
    'OPEN VIDEO CHANNELS': '#85929E',
    '🔞 ADULT TEXT AND PICTURE CHANNELS': '#9B59B6',
    '🔞 ADULT VIDEO CHANNELS': '#E91E63',
  };

  // Build one embed per category, splitting safely if a single category exceeds 4,096 chars
  const allEmbeds = [];

  sections.forEach((section, secIndex) => {
    const color = categoryColors[section.title] || 'Random';
    let chunk = '';
    let part = 1;

    section.lines.forEach(line => {
      if ((chunk + '\n' + line).length > 4000) {
        const embed = new EmbedBuilder()
          .setTitle(part === 1 ? section.title : `${section.title} (cont.)`)
          .setDescription(chunk.trim())
          .setColor(color);

        if (secIndex === 0 && part === 1) {
          embed.setAuthor({ name: 'Channels Directory' });
        }
        allEmbeds.push(embed);
        chunk = line;
        part++;
      } else {
        chunk = chunk ? `${chunk}\n${line}` : line;
      }
    });

    if (chunk) {
      const embed = new EmbedBuilder()
        .setTitle(part === 1 ? section.title : `${section.title} (cont.)`)
        .setDescription(chunk.trim())
        .setColor(color);

      if (secIndex === 0 && part === 1) {
        embed.setAuthor({ name: 'Channels Directory' });
      }
      allEmbeds.push(embed);
    }
  });

  // Send embeds in batches respecting Discord's limits (max 10 embeds & 6,000 chars per message)
  let batch = [];
  let batchChars = 0;

  for (const embed of allEmbeds) {
    const embedLength =
      (embed.data.title?.length || 0) +
      (embed.data.description?.length || 0) +
      (embed.data.author?.name?.length || 0);

    if (batch.length === 10 || batchChars + embedLength > 5800) {
      await output.send({ embeds: batch }).catch(console.error);
      batch = [];
      batchChars = 0;
    }

    batch.push(embed);
    batchChars += embedLength;
  }

  if (batch.length > 0) {
    await output.send({ embeds: batch }).catch(console.error);
  }

  //fs.writeFileSync('./data/aiEntries.json', JSON.stringify(aiEntries, null, 2), 'utf-8');
};


function buildStreakHistogramEmbed(memberData, activity, titleLabel = activity) {
  const fieldName = `consecutive_${activity}_days`;
  const counts = new Map();
  let maxStreak = 0;
  let totalMembers = 0;

  for (const member of Object.values(memberData)) {
    if (!member || member.bot) continue;

    const streak = Number(member[fieldName] ?? 0);
    if (streak < 2) continue;

    counts.set(streak, (counts.get(streak) ?? 0) + 1);
    if (streak > maxStreak) maxStreak = streak;
    totalMembers++;
  }

  if (maxStreak < 2) {
    return new EmbedBuilder()
      .setTitle(`📊 ${titleLabel} Streak Histogram`)
      .setDescription('No members currently have a streak of 2 or more consecutive days.')
      .setColor(0x5865f2)
      .setTimestamp();
  }

  const maxCount = Math.max(...counts.values());
  const maxBarWidth = 18;
  const dayColWidth = String(maxStreak).length;
  const countColWidth = String(maxCount).length;
  const lines = [];

  for (let day = 2; day <= maxStreak; day++) {
    const count = counts.get(day) ?? 0;
    const dayLabel = String(day).padStart(dayColWidth, ' ');
    const countLabel = String(count).padStart(countColWidth, ' ');

    let bar = '';
    if (count > 0) {
      const barLength = Math.max(1, Math.round((count / maxCount) * maxBarWidth));
      bar = '█'.repeat(barLength);
    }

    if (count === 0) {
      lines.push(`${dayLabel}d │`);
    } else {
      lines.push(`${dayLabel}d │ ${bar} (${countLabel})`);
    }
  }

  let chartBody = lines.join('\n');
  if (chartBody.length > 4000) {
    chartBody = chartBody.slice(0, 3980) + '\n... (truncated)';
  }

  return new EmbedBuilder()
    .setTitle(`📊 ${titleLabel} Consecutive Days Frequency (2+ Days)`)
    .setDescription(`\`\`\`\n${chartBody}\n\`\`\``)
    .setFooter({ text: `${totalMembers} member${totalMembers === 1 ? '' : 's'} with active 2+ day streaks` })
    .setColor(0x5865f2)
    .setTimestamp();
}


async function timeZonesFrequency(output) {
  const zones = {};

  let set = 0;
  let notset = 0;

  for (const [id, member] of Object.entries(memberdb.memberdb)) {
    if (member.bot) continue;
    if (!output.guild.members.cache.has(id)) continue;
    if (!member?.timeZone) {
      notset++;
    } else {
      zones[member.timeZone] = (zones[member.timeZone] ?? 0) + 1;
      set++;
    }
  }

  const sortedTimezones = Object.entries(zones).sort(
    ([tzA, countA], [tzB, countB]) => countB - countA || tzA.localeCompare(tzB)
  );

  let description;
  if (sortedTimezones.length === 0) {
    description = '*No time zones have been set yet.*';
  } else {
    const TEN_MINUTES_MS = 10 * 60 * 1000;
    const roundedNow = new Date(Math.floor(Date.now() / TEN_MINUTES_MS) * TEN_MINUTES_MS);

    const formattedRows = sortedTimezones.map(([tz, count]) => {
      let localTime = '--:--';
      try {
        localTime = new Intl.DateTimeFormat('en-GB', {
          timeZone: tz,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(roundedNow);
      } catch {
        // Fallback for invalid IANA strings
      }
      return { tz, localTime, count: String(count) };
    });

    const maxTzLength = Math.max(...formattedRows.map((r) => r.tz.length)) + 2;
    const maxCountLength = Math.max(...formattedRows.map((r) => r.count.length));

    const rows = formattedRows.map(({ tz, localTime, count }) => {
      const paddedTz = tz.padEnd(maxTzLength, ' ');
      const paddedCount = count.padStart(maxCountLength, ' ');
      return `${paddedTz}${localTime}  ${paddedCount}`;
    });

    description = `\`\`\`\n${rows.join('\n')}\n\`\`\``;
  }

  const total = set + notset;
  const notSetPercent = total > 0 ? Math.round((notset / total) * 100) : 0;

  return new EmbedBuilder()
    .setTitle("Members' Time Zones")
    .setDescription(description)
    .setColor(0x5865F2)
    .setTimestamp()
    .setFooter({
      text: `${notSetPercent}% of members' time zones are not set.\nUse .tzset in a DM to @Jalendu or in #bot-commands to check/set.\n• Updated`
    });
}


module.exports.updatetz = async function(client) {
  const output = version === "prod"
    ? client.channels.cache.get(ids.channels.serverStatistics)
    : client.channels.cache.get(ids.channels.serverStatisticsTest);

  if (!output) return;

  const tzEmbed = await timeZonesFrequency(output);
  const targetTitle = tzEmbed.data.title;

  const fetched = await output.messages.fetch({ limit: 100 }).catch(err => console.log(err));

  const tzMessage = fetched?.find(
    msg => msg.author.id === client.user.id && msg.embeds?.[0]?.title === targetTitle
  );

  if (!tzMessage) {
    await output.send({ embeds: [tzEmbed] }).catch(err => console.log(err));
  } else {
    await tzMessage.edit({ embeds: [tzEmbed] }).catch(err => console.log(err));
  }
};


module.exports.vcstats = async function(client, restart) {
  let output;

  if (version === "prod") {
    output = client.channels.cache.get(ids.channels.serverStatistics);
  } else {
    output = client.channels.cache.get(ids.channels.serverStatisticsTest);
  }

  const oldmessages = [];
  const fetched = await output.messages.fetch({ limit: 100 }).catch(err => console.log(err));

  if (fetched && fetched.size > 0) {
    if (restart) {
      await output.bulkDelete(fetched.size).catch(err => console.log(err));
    }
  } else {
    restart = true;
  }

  if (!restart && fetched) {
    fetched.forEach(message => {
      oldmessages.unshift(message.id);
    });
  }

  const vcstats = [];
  let gtotal = 0;
  let gmax = 0;

  const excludeChannels = ["make-your-own", "marq's Room", "test"];

  for (const [channelId, vc] of Object.entries(db.db.vcmon_usage)) {
    const cinemaCutoff = new Date('2027-11-01T00:00:00Z').getTime();

    if (channelId === ids.channels.cinema && Date.now() < cinemaCutoff) continue;

    if(excludeChannels.includes(vc.name)) continue;

    const totals = {
      name: vc.name,
      id: channelId,
      total: 0,
      hourly: new Array(24).fill(0),
      hourlyMax: 0
    };

    for (const [id, duration] of Object.entries(vc)) {
      if (id !== 'name') {
        const time = new Date(id);
        const utcHour = time.getUTCHours();
        totals.total += (duration || 0);
        totals.hourly[utcHour] += (duration || 0);
        totals.hourlyMax = Math.max(totals.hourlyMax, totals.hourly[utcHour]);
        gmax = Math.max(gmax, totals.hourly[utcHour]);
      }
    }

    gtotal += totals.total;
    vcstats.push(totals);
  }

  vcstats.sort((a, b) => b.total - a.total);

  // 1. Build the "Most Popular Voice Channels" summary embed
  const summaryLines = [];
  const maxBarLength = 12; // Keeps bars on a single line on mobile

  for (const stat of vcstats) {

    stat.percent = gtotal > 0 ? stat.total / gtotal : 0;

    stat.formattedPercent = new Intl.NumberFormat('en-US', {
      style: 'percent',
      maximumFractionDigits: 1
    }).format(stat.percent);

    const displayName = stat.name === 'cinema' ? `${stat.name} *` : stat.name;
    summaryLines.push(`**${displayName}** — \`${stat.formattedPercent}\``);

    // 2. Build the 24-hour usage bar chart for each channel

    const maxBarLength = 30; // Safe at any width since these are plain Unicode text characters
    const hourlyLines = [];
    const now = new Date();

    for (let i = 0; i < stat.hourly.length; i++) {
      const unixHour = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), i, 0, 0) / 1000);
      const scale = gmax > 0 ? Math.trunc(maxBarLength * (stat.hourly[i] / gmax)) : 0;

      const filled = stat.hourly[i] === 0 ? 0 : Math.max(1, scale);
      const bar = '█'.repeat(filled) + '░'.repeat(maxBarLength - filled + 1);

      hourlyLines.push(`\`${bar}\` <t:${unixHour}:t>`);
    }

    stat.embed = new EmbedBuilder()
      .setTitle(`${displayName} — Hourly Usage`)
      .setColor(0x5865F2)
      .setDescription(hourlyLines.join('\n'))
      .setFooter({ text: 'Based on usage over the last year • Times shown in your local timezone' });
  }

  const summaryEmbed = new EmbedBuilder()
    .setTitle('MOST POPULAR VOICE CHANNELS')
    .setColor(0x5865F2)
    .setDescription(summaryLines.join('\n') || 'No usage data available.')
    .setFooter({ text: 'Based on usage over the last year. (Cinema temporarily excluded.)' })
    .setTimestamp();

  if (restart || oldmessages.length < 1) {
    await output.send({ embeds: [summaryEmbed] }).catch(err => console.log(err));
  } else {
    await output.messages.edit(oldmessages[0], { content: '', embeds: [summaryEmbed] }).catch(err => console.log(err));
  }

  const limit = Math.min(4, vcstats.length);
  for (let i = 0; i < limit; i++) {
    if (restart || oldmessages.length <= i + 1) {
      await output.send({ embeds: [vcstats[i].embed] }).catch(err => console.log(err));
    } else {
      await output.messages.edit(oldmessages[i + 1], { content: '', embeds: [vcstats[i].embed] }).catch(err => console.log(err));
    }
  }

  const tzembed = await timeZonesFrequency(output);

  if (restart || oldmessages.length <= limit + 1) {
    await output.send({ embeds: [tzembed] }).catch(err => console.log(err));
  } else {
    await output.messages.edit(oldmessages[limit + 1], { content: '', embeds: [tzembed] }).catch(err => console.log(err));
  }

  // const meditationEmbed = buildStreakHistogramEmbed(memberdb.memberdb, 'meditation', 'Meditation');
  //
  // if (restart || oldmessages.length < 6) {
  //   await output.send({ embeds: [meditationEmbed] }).catch(err => console.log(err));
  // } else {
  //   await output.messages.edit(oldmessages[0], { content: '', embeds: [meditationEmbed] }).catch(err => console.log(err));
  // }

};


module.exports.budelete = async function(folder) {
  const directoryPath = path.join(__dirname, "../" + folder);

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  const dateRegex = /(\d{4}-\d{2}-\d{2})/;

  fs.readdir(directoryPath, (err, files) => {
    if (err) {
      console.log('Error reading directory:' + err);
      return;
    }

    files.forEach((file) => {
      const match = file.match(dateRegex);
      if (match) {
        const fileDateStr = match[1];
        const fileDate = new Date(fileDateStr);

        if (!isNaN(fileDate.getTime()) && fileDate < oneYearAgo) {
          const filePath = path.join(directoryPath, file);

          fs.unlink(filePath, (unlinkErr) => {
            if (unlinkErr) {
              console.log(`Failed to delete ${file}:` + unlinkErr);
            } else {
              console.log(`Deleted old file: ${file}`);
            }
          });
        }
      }
    });
  });
}


async function calculateAttachmentHash(url, algorithm = 'sha256') {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to fetch attachment: ${response.statusText}`);
    }

    if (!response.body) {
        throw new Error('Response body is readable or empty.');
    }

    const hash = createHash(algorithm);
    const reader = response.body.getReader();

    // Read the stream chunks sequentially and pass them to the hash object
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        hash.update(value);
    }

    return hash.digest('hex');
}


module.exports.spamdata = async function(message, isReply = false) {
  if(!Object.hasOwn(db.db, "spamdata")){
    db.db.spamdata = new Array();
  }

  const matches = message.content.match(Invite.InvitesPattern);

  if (matches) {
    matches.forEach(inviteLink => {
      let response = 0;
      let spamdata = new Object();
      spamdata.type = "Invite";
      spamdata.inviteLink = inviteLink;
      db.db.spamdata.push(spamdata);
      db.save = true;
      this.fullSpamScan = true;
      if (response === 0) {
        response = response + 1;
        message.channel.send("Thankyou. The invitation links added to the spam/scam db.").catch(err => { console.log(err) });
      }
    });
  }

  if (message.attachments.size > 0) {
    for (const [id, attachment] of message.attachments) {
      if(attachment.contentType?.startsWith('image/')){
        let response = 0;
        let spamdata = new Object();
        spamdata.type = "image";
        spamdata.imageName = attachment.name;
        spamdata.imageURL = attachment.url;
        spamdata.imageSize = attachment.size;
        spamdata.imageType = attachment.contentType;
        try {
          spamdata.imageHash = await calculateAttachmentHash(attachment.url, 'sha256');
        } catch (error) {
          spamdata.imageHash = null;
          console.log(error);
        }
        db.db.spamdata.push(spamdata);
        db.save = true;
        this.fullSpamScan = true;
        if (response === 0) {
          response = response + 1;
          message.channel.send("Thankyou. The images are added to the spam/scam db.").catch(err => { console.log(err) });
        }
      }
    }
  }

  //delete duplicates

	const seenInvites = new Set();
	const seenImages = new Set();

	db.db.spamdata = db.db.spamdata.filter((item) => {
		if (item.type === "Invite" && item.inviteLink) {
			if (seenInvites.has(item.inviteLink)) {
				db.save = true;
				return false;
			}
			seenInvites.add(item.inviteLink);
		} else if (item.type === "image" && item.imageHash) {
			if (seenImages.has(item.imageHash)) {
				db.save = true;
				return false;
			}
			seenImages.add(item.imageHash);
		}

		return true;
	});

	console.log(db.db.spamdata);

  if (isReply) {
    spamact(message);
  }
}


//The point of time out on spam is to choke bot postingmany messages
//not to punish a member, so no point timeing out on old messages

const toLimit = 2 * 60 * 60 * 1000;

async function spamact(message){
  if(!message){
    return;
  }

   if (message.author.bot) {
     return;
   }

  if (!message.guild) { //dm
    return;
  }

  const messageAge = Date.now() - message.createdTimestamp;

  if (message.member && !message.member.isCommunicationDisabled() && messageAge < toLimit) {
    message.member.timeout(60 * 60 * 1000, 'Attempted to post known scam/spam material.').catch(err => console.log(err));
    message.channel.send(`<@${message.author.id}> attempted to post known scam/spam material and is timed out.`).catch(err => console.log(err));
  }

  await message.delete().catch(err => console.log(err));
  this.fullSpamScan = true;
}


module.exports.spamcheck = async function(message) {
  const spamInvites = db.db.spamdata.filter(s => s.type === "Invite");
  const spamImages = db.db.spamdata.filter(s => s.type === "image");

  const matches = message.content.match(Invite.InvitesPattern);

  if (matches) {
    for (const inviteLink of matches) {
      const isSpam = spamInvites.some(spam => spam.inviteLink === inviteLink);
      if (isSpam) {
        await spamact(message);
        return;
      }
    }
  }

  if(!message){
    return;
  }

  if (message.attachments.size > 0) {
    for (const [, attachment] of message.attachments) {
      if (!attachment.contentType?.startsWith('image/')) continue;

      const potentialMatches = spamImages.filter(spam =>
        spam.imageSize === attachment.size &&
        spam.imageType === attachment.contentType
      );

      if (potentialMatches.length > 0) {
        let imageHash = null;
        try {
          imageHash = await calculateAttachmentHash(attachment.url, 'sha256');
        } catch (error) {
          console.log(error);
        }

        const isSpamImage = potentialMatches.some(spam => spam.imageHash === imageHash);
        if (isSpamImage && imageHash !== null) {
          await spamact(message);
          return;
        }
      }
    }
  }
};

// Removed the 'g' flag to prevent lastIndex state bugs with .test()
const INVITE_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li|com\/invite)|discordapp\.com\/invite|watchanimeattheoffice\.com)\/[a-zA-Z0-9-]+/i;

function containsConcealedInvite(text) {
  if (!text) return false;

  // Strip zero-width characters and spaces inside a single field
  const sanitized = text.replace(/[\u200B-\u200D\uFEFF\s]/g, '');
  return INVITE_REGEX.test(sanitized);
}


module.exports.eventSpam = async function (client) {

  const guild = client.guilds.cache.get(ids.gayMenMeditating)
    ?? await client.guilds.fetch(ids.gayMenMeditating);

  if (!guild) return;

  const events = await guild.scheduledEvents.fetch();

  const eventCount = events.size;

  console.log(`Scanning events content for spam: ${eventCount} events found.`)

  if (eventCount===0){
    return;
  }

  const landingZoneLog = client.channels.cache.get(ids.channels.landingZoneLog)
    ?? await client.channels.fetch(ids.channels.landingZoneLog);

  for (const event of events.values()) {
    const fieldsToScan = [
      event.name,
      event.description,
      event.entityMetadata?.location,
    ];

    // Check each field individually so words don't bleed into one another
    const hasSpam = fieldsToScan.some((field) => containsConcealedInvite(field));

    if (!hasSpam) continue;

    if (event.creatorId) {
      // 1. Attempt to DM the creator
      try {
        const creator = event.creator ?? await client.users.fetch(event.creatorId);
        await creator.send(
          `Your scheduled event **${event.name}** in **${event.guild.name}** was removed because it contained a server invitation.`
        );
      } catch (dmError) {
        console.log(`Could not DM user ${event.creatorId}:\n ${dmError.message}`);
      }

      // 2. Attempt to time out the member
      try {
        const member =
          event.guild.members.cache.get(event.creatorId) ??
          (await event.guild.members.fetch(event.creatorId));
        await member.timeout(
          60 * 60 * 1000,
          'Attempted to include a server invitation in an event.'
        );
      } catch (timeoutError) {
        console.log(
          `Could not time out user ${event.creatorId}:\n ${timeoutError.message}`
        );
      }

      // 3. Log the action
      if (landingZoneLog?.isTextBased()) {
        await landingZoneLog
          .send(`Spam invite detected in event "${event.name}" by creator <@${event.creatorId}>. Attempting to delete and time out creator.`)
          .catch((logErr) => console.log(`Failed to send log:\n ${logErr.message}`));
      }
    }

    // 4. Delete the event
    try {
      await event.delete('Automated moderation: Unauthorized Discord invite link.');
    } catch (deleteError) {
      console.log(`Failed to delete scheduled event:\n ${deleteError.message}`);
    }
  }
};


module.exports.spamscan = async function(client, force) {

  if(!this.fullSpamScan && !force){
    return;
  }

  this.fullSpamScan = false;

  let start = new Date();
  console.log(`Spam scan running.`)

  try {
    const guild = client.guilds.cache.get(ids.gayMenMeditating);

    //const channels = await guild.channels.fetch();
    const channels = guild.channels.cache;

    for (const [channelId, channel] of channels) {

      if (channel && (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildVoice)) {
        try {
          // 1. Check that the BOT can view and read message history
          const botPermissions = channel.permissionsFor(guild.members.me);
          const canScan = botPermissions?.has([
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.ReadMessageHistory
          ]);

          if (!canScan) continue;

          // 2. Effective permissions for a Verified + Age 18+ member
          const verifiedRole = guild.roles.cache.get(ids.roles.verified);
          const age18Role = guild.roles.cache.get(ids.roles.age18);

          const verifiedPerms = verifiedRole ? channel.permissionsFor(verifiedRole) : null;
          const age18Perms = age18Role ? channel.permissionsFor(age18Role) : null;

          // Can view if EITHER Verified OR Age 18+ has ViewChannel
          const canView =
            verifiedPerms?.has(PermissionFlagsBits.ViewChannel) ||
            age18Perms?.has(PermissionFlagsBits.ViewChannel);

          // Can send ONLY if Verified has SendMessages (blocks read-only info channels)
          const canSend = verifiedPerms?.has(PermissionFlagsBits.SendMessages);

          if (!canView || !canSend) continue;

          console.log(`Checking ${channel.name}`);

          const messages = await channel.messages.fetch({ limit: 12 });

          for (const [messageid, message] of messages) {

            if (message.author.id === client.user.id) continue;

            if (message.content) {
              const spamInvites = db.db.spamdata.filter(s => s.type === "Invite");

              const matches = message.content.match(Invite.InvitesPattern);

              if (matches) {
                let deleted = false;
                for (const inviteLink of matches) {
                  const isSpam = spamInvites.some(spam => spam.inviteLink === inviteLink);
                  if (isSpam) {
                    let messageAge = Date.now() - message.createdTimestamp;
										console.log(`Invitation spam message detected and deleted in ${channel.name}.`);
                    await message.delete().catch(err => console.log("Failed to delete invitation spam: " + err));

                    if (message.member && !message.member.isCommunicationDisabled() && messageAge < toLimit) {
                      message.member
                        .timeout(60 * 60 * 1000, 'Posted known scam/spam material.')
                        .catch(err => console.log('Failed to timeout member:' + err));
                    }

                    deleted = true;
                    break;
                  }
                }
                if (deleted) continue;
              }
            }

            if (message.attachments && message.attachments.size > 0) {
              const spamImages = db.db.spamdata.filter(s => s.type === "image");

              for (const [attachmentid, attachment] of message.attachments) {
                if (!attachment.contentType?.startsWith('image/')) continue;

                const potentialMatches = spamImages.filter(spam =>
                  spam.imageSize === attachment.size &&
                  spam.imageType === attachment.contentType
                );

                if (potentialMatches.length > 0) {
                  let imageHash = null;
                  try {
                    imageHash = await calculateAttachmentHash(attachment.url, 'sha256');
                  } catch (error) {
                    console.log("Hash calculation error: " + error);
                  }

                  const isSpamImage = potentialMatches.some(spam => spam.imageHash === imageHash);

                  if (isSpamImage && imageHash !== null) {
                    let messageAge = Date.now() - message.createdTimestamp;
										console.log(`Image spam message detected and deleted in ${channel.name}.`);
                    await message.delete().catch(err => console.log("Failed to delete image spam: " + err));

                    if (message.member && !message.member.isCommunicationDisabled() && messageAge < toLimit) {
                      message.member
                        .timeout(60 * 60 * 1000, 'Posted known scam/spam material.')
                        .catch(err => console.log('Failed to timeout member:' + err));
                    }

                    break;
                  }
                }
              }
            }
          }
        } catch (fetchError) {
          console.log(`Could not fetch messages for #${channel.name}: ` + fetchError.message);
        }
      }
    }
  } catch (error) {
    console.log("Failed to scan guild: " + error);
  }

  this.eventSpam(client);

  let end = new Date();
  console.log(`Spam scan complete in ` + (end - start)/1000 + ' s');
}


module.exports.postEtiquetteEmbeds = async function(client) {

  // 1. Read the .txt file
  const filePath = path.join(__dirname, '../data/etiquette.txt');

  console.log(filePath);
  let rawText = fs.readFileSync(filePath, 'utf8');

  const etiquette = client.channels.cache.get(ids.channels.etiquette);

  // 2. Define your section headers and embed colors
  const sections = [
    {
      header: '**General Community Rules**',
      title: 'Welcome to Gay+ Men Meditating — General Rules',
      color: '#1ABC9C', // Teal
    },
    {
      header: '**Voice & Video Room Etiquette**',
      title: 'Voice & Video Room Etiquette',
      color: '#5865F2', // Blurple
    },
    {
      header: '**Support Channel Etiquette (<#876586095020761128> & <#876889471608553532>)**',
      title: 'Support Channel Etiquette (<#876586095020761128> & <#876889471608553532>)',
      color: '#9B59B6', // Lavender
    },
  ];

  // 3. Extract each section's body and build the embeds
  const embeds = sections.map((sec, index) => {
    const startIdx = rawText.indexOf(sec.header);
    const bodyStart = startIdx + sec.header.length;
    const endIdx =
      index + 1 < sections.length
        ? rawText.indexOf(sections[index + 1].header)
        : rawText.length;

    const description = rawText.slice(bodyStart, endIdx).trim();

    const embed = new EmbedBuilder()
      .setTitle(sec.title)
      .setDescription(description)
      .setColor(sec.color);

    if (index === 0) {
      embed.setAuthor({ name: 'Please review these rules of etiquette' });
    }
    if (index === sections.length - 1) {
      embed.setFooter({ text: 'Thank you for helping keep our space welcoming and mindful.' });
    }

    return embed;
  });

  // 4. Send all 3 embeds in one message
  await etiquette.send({ embeds });
}
