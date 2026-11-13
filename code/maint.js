
const { ChannelType, PermissionsBitField, Invite, PermissionFlagsBits } = require('discord.js');

const { createHash } = require('node:crypto');

const fs = require('fs');

const path = require('path');

const crypto = require('crypto');

const db = require('../code/text_database.js');

const version = 'prod';

module.exports.fullSpamScan = false;

module.exports.newcomer_report = '';

module.exports.newcomers = function(client) {

  newcomer_report = '';

  newcomer_report = newcomer_report + '\n' + '__Newcomers reminder and exclusion.__\n';

  const guild = client.guilds.cache.get('827888294100074516');

  const init = new Date('2021-08-17T12:00:00+06:00');

  const mods = client.channels.cache.get('827889605994872863');

  const newcomer = guild.roles.cache.find(rolen => rolen.name === 'newcomer');
  const newcomer_muted = guild.roles.cache.find(rolen => rolen.name === 'newcomer-muted');
  const newcomer_badid = guild.roles.cache.find(rolen => rolen.name === 'newcomer-badid');
  const newcomer_reminded = guild.roles.cache.find(rolen => rolen.name === 'newcomer-reminded');
  const newcomer_kicked = guild.roles.cache.find(rolen => rolen.name === 'newcomer-kicked');
  const member_role = guild.roles.cache.find(rolen => rolen.name === 'member');


  let muted = guild.roles.resolve('875625871967404063').members;

  for (const member of muted) {
    if (!member[1].bot && !member[1].roles.cache.some(rolen => rolen.name === 'verified')) {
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


  let members = guild.roles.resolve('851071523543973928').members;

  for (const member of members) {

    if (!member[1].bot && !member[1].roles.cache.some(rolen => rolen.name === 'verified')) {

      let spoke = '';

      if (member[1].roles.cache.some(rolen => rolen.name === 'newcomer-spoke')) {
        spoke = ' *';
      }

      let muted = '';

      if (member[1].roles.cache.some(rolen => rolen.name === 'newcomer-muted')) {
        muted = ' +';
      }

      let exmember = '';

      if (member[1].roles.cache.some(rolen => rolen.name === 'member')) {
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
        if (!member[1].roles.cache.some(rolen => rolen.name === 'newcomer-kicked')) {
          member[1].roles.add(newcomer_kicked).catch(err => console.log(err));
          mods.send(`${member[1].user} has been removed (7 days after joining).`).catch(err => console.log(err));
        }
        member[1].kick('Entry requirements unsatisfied after 7 days').catch(err => console.log(err));
      }
      else if (joinelapsed > 1) {
        if (member[1].roles.cache.some(rolen => rolen.name === 'newcomer-badid')) {
          newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> kicked : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
          member[1].roles.add(newcomer_kicked).catch(err => console.log(err));
          mods.send(`Bad ID newcomer ${member[1].user} has been removed.`).catch(err => console.log(err));
          member[1].kick('Inappropriate ID/Profile for group.').catch(err => console.log(err));
        }
        else {
          newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> reminded : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
          if (!member[1].roles.cache.some(rolen => rolen.name === 'newcomer-reminded')) {
            member[1].roles.add(newcomer_reminded).catch(err => console.log(err));

            var fileContent = fs.readFileSync('./data/messages.json');
            messages = JSON.parse(fileContent);

            member[1].send(messages.reminder.content).catch(err => console.log(err));
            mods.send(`${member[1].user} has been reminded of the entry requirements (2 days after joining).`).catch(err => console.log(err));
          }
        }
      }
      else {
        newcomer_report = newcomer_report + '\n' + `${member[1].user.username}` + ' --> waiting : ' + joinelapsed.toFixed(1) + ' days.' + spoke + muted + exmember;
        if (member[1].roles.cache.some(rolen => rolen.name === 'newcomer-reminded')) {
          member[1].roles.remove(newcomer_reminded).catch(err => console.log(err));
        }
        if (member[1].roles.cache.some(rolen => rolen.name === 'newcomer-kicked')) {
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


module.exports.channels = async function(client, roleId, outputChannelId) {

  fileContent = fs.readFileSync('./data/vc_channels.json');
  const vc_channels = JSON.parse(fileContent);

  const guild = client.guilds.cache.get('827888294100074516');

  //let categories = await guild.channels.cache.filter(channel => channel.type === 'GUILD_CATEGORY');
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


function wrap24(n) {
  return ((n % 24) + 24) % 24;
}


module.exports.vcstats = async function(client, restart) {
//async function vcstats(client, restart) {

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


module.exports.budelete = async function(folder) {
  const directoryPath = path.join(__dirname, "../" + folder);

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  const dateRegex = /(\d{4}-\d{2}-\d{2})/;

  fs.readdir(directoryPath, (err, files) => {
    if (err) {
      console.error('Error reading directory:', err);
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
              console.error(`Failed to delete ${file}:`, unlinkErr);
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


module.exports.spamdata = async function(message) {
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

  message.delete().catch(err => { console.log(err) });


  //if the message is not a dm and spamdata() was initiated as a reply, time out the author
}


async function spamact(message){
  if(!message){
    return;
  }

  if (message.channel.type === ChannelType.DM) {
    return;
  }

  const member = message.member;

  if (member) {
    if (member.communicationDisabledUntil && member.communicationDisabledUntil > Date.now()) {
    }
    else {
      member.timeout(60 * 60 * 1000, 'Attempted to post known scam/spam material.').catch(err => console.log(err));
      message.channel.send(`<@${message.author.id}> attempted to post known scam/spam material and is timed out.`).catch(err => console.log(err));
    }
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

  const guild = await client.guilds.fetch('827888294100074516');

  if (!guild) return;

  const events = await guild.scheduledEvents.fetch();

  const eventCount = events.size;

  console.log(`Scanning events content for spam: ${eventCount} events found.`)

  if (eventCount===0){
    return;
  }

  const landingZoneLog = await client.channels.fetch('874900065142046720').catch(() => null);

  // Use for...of instead of .forEach() so async actions run sequentially and safely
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
        const member = await event.guild.members.fetch(event.creatorId);
        await member.timeout(60 * 60 * 1000, 'Attempted to include a server invitation in an event.');
      } catch (timeoutError) {
        console.log(`Could not time out user ${event.creatorId}:\n ${timeoutError.message}`);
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
    const guild = await client.guilds.fetch('827888294100074516');

    //const channels = await guild.channels.fetch();
    const channels = guild.channels.cache;

    for (const [channelId, channel] of channels) {
      if (channel && (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildVoice)) {
        try {

          // if (!channel.permissionsFor(guild.members.me)?.has([
          //     PermissionFlagsBits.ViewChannel,
          //     PermissionFlagsBits.SendMessages])){
          //   console.log(`Checking ${channel.name} -- bot doesn't have access.`);
          //   continue;
          // }

          const role = await guild.roles.fetch('836590097318019092');
          const permissions = channel.permissionsFor(role);

          const hasWriteAccess = permissions.has([
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages
          ]);

          if (!hasWriteAccess) continue;

          console.log(`Checking ${channel.name}`);

          const messages = await channel.messages.fetch({ limit: 10 });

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
										console.log(`Invitation spam message detected and deleted in ${channel.name}.`);
                    await message.delete().catch(err => console.log("Failed to delete invitation spam: " + err));

                    if (message.member && !message.member.isCommunicationDisabled()) {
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
										console.log(`Image spam message detected and deleted in ${channel.name}.`);
                    await message.delete().catch(err => console.log("Failed to delete image spam: " + err));

                    if (message.member && !message.member.isCommunicationDisabled()) {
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
