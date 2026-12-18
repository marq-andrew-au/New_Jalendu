
let { version } = require('../environment.json');

let { ids } = require('../config.json');

const { AttachmentBuilder, GatewayRateLimitError, EmbedBuilder } = require('discord.js');

const fs = require('fs');

const db = require('../code/text_database.js');

function reviver(key, value) {
  if (typeof value === "string" && key.includes('time') && key !== 'timeZone') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed;
  }
  return value;
}


module.exports.path = './data/';

module.exports.load = function(version) {
  let start = new Date();
  const fileContent = fs.readFileSync(this.path + 'memberdb.json', 'utf8'); // Added 'utf8' encoding for safety
  module.exports.memberdb = JSON.parse(fileContent, reviver);
  let end = new Date();
  console.log('memberdb loaded in ' + (end - start)/1000 + ' s');
};


module.exports.save = function(){
  let date = new Date();
  let bu = date.toISOString().split('T')[0];

  if(!fs.existsSync(this.path + 'memberdb_bu_' + bu + '.json')){
    fs.copyFileSync(this.path + 'memberdb.json',this.path + 'memberdb_bu_' + bu + '.json');
  }

  fs.writeFile(this.path + 'memberdb.json', JSON.stringify(this.memberdb, null, 2), 'utf8', (err) => {
    if (err) {
      console.log("An error occurred while writing JSON Object to File." + err);
      return;
    }
  });
}


const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchAllMembersSafely(guild, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await guild.members.fetch({ time: 300_000 });
    } catch (err) {
      if (err instanceof GatewayRateLimitError && attempt < retries) {
        const waitMs = Math.ceil((err.data.retry_after + 0.5) * 1000);
        console.warn(`Member fetch rate-limited; retrying in ${waitMs}ms...`);
        await sleep(waitMs);
        continue;
      }
      throw err;
    }
  }
}

module.exports.fullload = async function (client) {
  const start = Date.now();
  console.log('Member DB full load running.');

  const guild =
    client.guilds.cache.get(ids.gayMenMeditating) ??
    (await client.guilds.fetch(ids.gayMenMeditating));

  let members;
  try {
    members = await fetchAllMembersSafely(guild);
  } catch (err) {
    console.error('Member DB full load aborted (fetch failed):', err);
    return;
  }

  // Guard: never prune DB records if Discord returned an incomplete member list
  if (members.size < guild.memberCount * 0.95) {
    console.warn(
      `Skipping prune: fetched ${members.size}/${guild.memberCount} members.`
    );
    return;
  }

  for (const [, member] of members) {
    try {
      await this.memdbset(member);
    } catch (err) {
      console.log('\n', err);
    }
  }

  const twoMonthsAgo = Date.now() - 60 * 24 * 60 * 60 * 1000;

  for (const [id, member] of Object.entries(this.memberdb)) {
    if (!members.has(id) && !member.bot) {
      if (Object.hasOwn(member, 'verified') && !member.verified) {
        delete this.memberdb[id];
      } else if (Object.hasOwn(member, 'lastactivitytime')) {
        if (member.lastactivitytime < twoMonthsAgo) {
          delete this.memberdb[id];
        }
      } else {
        delete this.memberdb[id];
      }
    }
  }

  console.log(`Member DB full load ran in ${(Date.now() - start) / 1000} s`);
  await this.save();
};


module.exports.memdbset = async function(member){
  if (!member.guild.members.cache.has(member.id)) return false;

  this.memberdb[member.id] ??= {};

  this.memberdb[member.id].joinedAt = member.joinedAt;
  this.memberdb[member.id].username = member.user.username;
  this.memberdb[member.id].displayName = member.displayName;
  this.memberdb[member.id].nickname = member.nickname;

  return await this.rolesfix(member);
}


module.exports.rolesfix = async function(member) {
  if (!member.guild.members.cache.has(member.id)) return false;

  this.memberdb[member.id] ??= {};

  if (member.user.bot) {
    this.memberdb[member.id].bot = true;
    return true;
  }

  this.memberdb[member.id].bot = false;
  const currentRoles = member.roles.cache;

  if (currentRoles.has(ids.roles.verified)) {
    const rolesToRemove = [
      ids.roles.newcomer,
      ids.roles.newcomerMuted,
      ids.roles.newcomerReminded,
      ids.roles.newcomerKicked,
      ids.roles.newcomerSpoke
    ].filter(id => currentRoles.has(id));

    const needsMemberRole = !currentRoles.has(ids.roles.member);

    // Only hit the Discord API if a role actually needs to be added or removed!
    if (rolesToRemove.length > 0 || needsMemberRole) {
      const updatedRoles = new Set(currentRoles.keys());
      rolesToRemove.forEach(id => updatedRoles.delete(id));
      if (needsMemberRole) updatedRoles.add(ids.roles.member);

      await member.roles.set([...updatedRoles]).catch(err => {
        if (err.code !== 10007) console.log('\n', err);
      });
    }

    if (currentRoles.has(ids.roles.age1417)) {
      if (this.memberdb[member.id].agerole !== ids.roles.age1417) {
        this.memberdb[member.id].ageroletime = new Date();
      }
      this.memberdb[member.id].agerole = ids.roles.age1417;
    } else if (currentRoles.has(ids.roles.age18)) {
      if (this.memberdb[member.id].agerole !== ids.roles.age18) {
        this.memberdb[member.id].ageroletime = new Date();
      }
      this.memberdb[member.id].agerole = ids.roles.age18;
    } else {
      this.memberdb[member.id].agerole = 'Not Set';
      this.memberdb[member.id].ageroletime = new Date();
    }

    this.memberdb[member.id].verified = true;
  } else {
    const rolesToRemove = [ids.roles.age18, ids.roles.age1417].filter(id => currentRoles.has(id));
    const needsNewcomer = !currentRoles.has(ids.roles.newcomerMuted) && !currentRoles.has(ids.roles.newcomer);

    // Again, skip the API completely if their roles are already clean
    if (rolesToRemove.length > 0 || needsNewcomer) {
      const updatedRoles = new Set(currentRoles.keys());
      rolesToRemove.forEach(id => updatedRoles.delete(id));
      if (needsNewcomer) updatedRoles.add(ids.roles.newcomer);

      await member.roles.set([...updatedRoles]).catch(err => {
        if (err.code !== 10007) console.log('\n', err);
      });
    }

    this.memberdb[member.id].agerole = 'Not Set';
    this.memberdb[member.id].ageroletime = new Date();
    this.memberdb[member.id].verified ??= false; //false only if it isn't set
  }

  return true;
};


const HOUR_MS = 60 * 60 * 1000;
const STREAK_GRACE_HOURS = 1; // Sessions up to 1:00 AM count toward the previous calendar day

module.exports.activity = async function(client, member, activity) {
  const guild = client.guilds.cache.get(ids.gayMenMeditating);
  const sitting_times = client.channels.cache.get(ids.channels.sittingTimesNotifications);

  const MIN_INCREMENT_GAP = 12 * HOUR_MS; // At least 12h between streak increments
  const MAX_STREAK_GAP = 48 * HOUR_MS;    // Reset only after 48h+ of inactivity

  if (!Object.hasOwn(this.memberdb, member.id)) {
    this.memberdb[member.id] = {};
  }

  const userRecord = this.memberdb[member.id];

  // Increment total activity counter
  if (userRecord[activity] === undefined || userRecord[activity] === null) {
    userRecord[activity] = 0;
  }
  userRecord[activity] += 1;

  const now = new Date();
  const nowMs = now.getTime();

  const lastTimeKey = `last_${activity}_time`;
  const lastIncrementKey = `last_${activity}_increment`;
  const legacyDayKey = `current_${activity}_day`;
  const streakKey = `consecutive_${activity}_days`;

  // Capture previous timestamps before overwriting last_<activity>_time
  const prevActivityMs = userRecord[lastTimeKey] ? new Date(userRecord[lastTimeKey]).getTime() : null;

  // Migrate existing users: fall back to previous last_<activity>_time or current_<activity>_day
  let prevIncrementMs = null;
  if (userRecord[lastIncrementKey]) {
    prevIncrementMs = new Date(userRecord[lastIncrementKey]).getTime();
  } else if (prevActivityMs) {
    prevIncrementMs = prevActivityMs;
  } else if (userRecord[legacyDayKey]) {
    prevIncrementMs = new Date(userRecord[legacyDayKey]).getTime();
  }

  // Update general and activity-specific timestamps
  userRecord.lastactivitytime = now;
  userRecord[lastTimeKey] = now;
  userRecord[`streak_${activity}_reminded`] = false; // Clear reminder flag on new activity

  let shouldNotify = false;

  // 1. Brand-new user / first time doing this activity
  // 1. Brand-new user / first time doing this activity
  if (!prevIncrementMs || !userRecord[streakKey]) {
    userRecord[streakKey] = 1;
    userRecord[lastIncrementKey] = now;
  } else {
    const timeSinceLastActivity = prevActivityMs ? (nowMs - prevActivityMs) : (nowMs - prevIncrementMs);
    const timeSinceLastIncrement = nowMs - prevIncrementMs;

    // Check if the bot restarted within the last 48 hours (grace period)
    const botRestartMs = db?.db?.bot_restart_time ? new Date(db.db.bot_restart_time).getTime() : 0;
    const botRestartedRecently = botRestartMs > 0 && (nowMs - botRestartMs) <= MAX_STREAK_GAP;

    // Use local calendar day (with late-night grace hours) if user has a valid timeZone
    const todayStr = getLocalDateStr(nowMs, userRecord.timeZone, STREAK_GRACE_HOURS);
    const lastIncStr = getLocalDateStr(prevIncrementMs, userRecord.timeZone, STREAK_GRACE_HOURS);
    const localDeadlineMs = (userRecord.timeZone && prevActivityMs)
      ? getLocalStreakDeadlineMs(prevActivityMs, userRecord.timeZone, STREAK_GRACE_HOURS)
      : null;


    const isExpired = localDeadlineMs
      ? nowMs > localDeadlineMs
      : timeSinceLastActivity > MAX_STREAK_GAP;

    const isNewDay = (todayStr && lastIncStr)
      ? todayStr !== lastIncStr
      : timeSinceLastIncrement >= MIN_INCREMENT_GAP;

    if (isExpired) {
      if (botRestartedRecently) {
        userRecord[lastIncrementKey] = now;
      } else {
        userRecord[streakKey] = 1;
        userRecord[lastIncrementKey] = now;
      }
    } else if (isNewDay) {
      userRecord[streakKey] += 1;
      userRecord[lastIncrementKey] = now;
      shouldNotify = true;
    }
    // Else: same local calendar day (or within 12h fallback) -> maintain streak & lastIncrementKey
  }

  // Keep legacy current_<activity>_day updated just in case other modules read it
  userRecord[legacyDayKey] = now;

  // Send milestone DMs and channel pings when streak increments past 1
  if (shouldNotify
    && userRecord[streakKey] > 1
    && (activity === "meditation" || activity === "yoga")) {

    if (member.roles.cache.has(ids.roles.practiceProgressDms)) {
      const tzNudge = userRecord.timeZone
        ? ''
        : '\n*(Tip: Set your time zone using `.tzset` so your daily streaks match your local midnight!)*';

      member.send(
        `You have practiced ${activity} here for ${userRecord[streakKey]} consecutive days.${tzNudge}`
        ).catch(console.log);
     }

    if (member.roles.cache.has(ids.roles.practiceProgressPings) && sitting_times) {
      sitting_times.send(`<@${member.id}> has practiced ${activity} here for ${userRecord[streakKey]} consecutive days.`).catch(console.log);
    }
  }

  await this.save();
};


/**
 * Helper: Returns 'YYYY-MM-DD' for a timestamp in the given IANA timeZone,
 * shifted backward by `streak grace Hours` so late-night sessions (e.g., 1:00 AM)
 * still count as the previous day.
 */
function getLocalDateStr(ms, timeZone, graceHours = 0) {
  if (!timeZone) return null;
  try {
    const shiftedMs = ms - graceHours * HOUR_MS;
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(shiftedMs)); // e.g., "2026-12-18"
  } catch {
    return null;
  }
}

/**
 * Helper: Given a timestamp and an IANA timeZone (e.g. 'America/New_York'),
 * returns the exact UTC timestamp (in ms) when the NEXT calendar day ends
 * (midnight at the end of tomorrow + optional grace hours).
 */
function getLocalStreakDeadlineMs(lastMs, timeZone, graceHours = 0) {
  try {
    // Shift backward by graceHours so late-night sessions (e.g., 12:30 AM) anchor to the previous day
    const effectiveLastMs = lastMs - graceHours * HOUR_MS;

    // 1. Get the YYYY-MM-DD calendar date of `effectiveLastMs` in the user's time zone
    const dateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(effectiveLastMs));

    const year = Number(dateParts.find((p) => p.type === 'year').value);
    const month = Number(dateParts.find((p) => p.type === 'month').value);
    const day = Number(dateParts.find((p) => p.type === 'day').value);

    // 2. The deadline is midnight at the end of the NEXT day (day + 2 at 00:00 + graceHours)
    const targetUtcGuess = Date.UTC(year, month - 1, day + 2, graceHours, 0, 0);

    // 3. Measure the user's local offset at that target time (automatically handles DST!)
    const tzParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date(targetUtcGuess));

    const getPart = (type) => Number(tzParts.find((p) => p.type === type).value);
    const tzAsUtc = Date.UTC(
      getPart('year'),
      getPart('month') - 1,
      getPart('day'),
      getPart('hour') % 24,
      getPart('minute'),
      getPart('second')
    );

    const offsetMs = tzAsUtc - targetUtcGuess;
    return targetUtcGuess - offsetMs;
  } catch {
    return null; // Invalid or unsupported timeZone string
  }
}


module.exports.checkExpiredStreaks = async function (client) {
  const REMINDER_LEAD_MS = 12 * HOUR_MS; // Warn 12 hours before expiration
  const FALLBACK_MAX_GAP = 48 * HOUR_MS; // Fallback for users without a timeZone
  const nowMs = Date.now();

  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  // Check if the bot restarted within the last 48 hours (grace period)
  const botRestartMs = db?.db?.bot_restart_time ? new Date(db.db.bot_restart_time).getTime() : 0;
  const botRestartedRecently = botRestartMs > 0 && (nowMs - botRestartMs) <= FALLBACK_MAX_GAP;

  let changed = false;

  for (const memberId of Object.keys(this.memberdb)) {
    const userRecord = this.memberdb[memberId];
    if (!userRecord || typeof userRecord !== 'object') continue;

    for (const key of Object.keys(userRecord)) {
      if (!key.startsWith('consecutive_') || !key.endsWith('_days')) continue;

      const currentStreak = userRecord[key];
      if (!currentStreak || currentStreak <= 0) continue;

      const activity = key.slice('consecutive_'.length, -'_days'.length);
      const remindedKey = `streak_${activity}_reminded`;

      const rawTimestamp = userRecord[`last_${activity}_time`]
        || userRecord[`last_${activity}_increment`]
        || userRecord[`current_${activity}_day`];

      if (!rawTimestamp) continue;

      const lastMs = new Date(rawTimestamp).getTime();
      if (Number.isNaN(lastMs)) continue;

      // Determine exact deadline: local end-of-next-day if timeZone is set, otherwise 48h rolling window
      const localDeadlineMs = userRecord.timeZone
        ? getLocalStreakDeadlineMs(lastMs, userRecord.timeZone, STREAK_GRACE_HOURS)
        : null;

      const deadlineMs = localDeadlineMs ?? (lastMs + FALLBACK_MAX_GAP);
      const reminderStartMs = deadlineMs - REMINDER_LEAD_MS;

      // 1. Expired: Reset streak unless inside the bot-restart grace window
      if (nowMs > deadlineMs) {
        if (!botRestartedRecently) {
          userRecord[key] = 0;
          userRecord[remindedKey] = false;
          changed = true;
        }
        continue;
      }

      // 2. Expiring Soon (within 12 hours of deadline): Send one reminder DM if eligible
      if (nowMs >= reminderStartMs
        && !userRecord[remindedKey]
        && currentStreak > 1
        && (activity === 'meditation' || activity === 'yoga')
        && guild) {

        userRecord[remindedKey] = true;
        changed = true;

        try {
          const member = guild.members.cache.get(memberId) || await guild.members.fetch(memberId).catch(() => null);

          if (member && member.roles.cache.has(ids.roles.practiceProgressDms)) {
            const hoursLeft = Math.max(1, Math.ceil((deadlineMs - nowMs) / HOUR_MS));
            const deadlineUnix = Math.floor(deadlineMs / 1000);

            await member.send(
              `Heads up! Your **${currentStreak}-day ${activity} streak** will expire in about **${hoursLeft} hours** (<t:${deadlineUnix}:t> your time). Log a session soon to keep it going!`
            );
          }
        } catch (err) {
          console.log(`Could not send streak reminder DM to ${memberId}:`, err.message);
        }
      }
    }
  }

  if (changed) {
    await this.save();
  }
};


module.exports.tzset = async function (message) {
  // 1. Strip the command
  const withoutCommand = message.content.trim().replace(/^\S+\s*/, '');

  // 2. Check for a leading user mention
  const mentionMatch = withoutCommand.match(/^<@!?(\d+)>\s*/);

  // 3. Extract the target user ID (falls back to author if no mention)
  const targetUserId = mentionMatch ? mentionMatch[1] : message.author.id;

  // 4. Extract the timezone argument (e.g., "Sydney")
  const input = mentionMatch
    ? withoutCommand.slice(mentionMatch[0].length)
    : withoutCommand;

  const isSelf = targetUserId === message.author.id;
  const tzname = isSelf
    ? 'Your'
    : `${this.memberdb?.[targetUserId]?.displayName || targetUserId}'s`;

  const makeEmbed = (title, description) =>
    new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor('Random')
      .setTimestamp();

  // Case 1: No argument provided — show status + usage help
  if (!input) {
    const currentTz = this.memberdb?.[targetUserId]?.timeZone;
    const statusLine = currentTz
      ? `${tzname} time zone is currently set to \`${currentTz}\`.\n\nIf you want to change it, enter \`.tzset\` followed by:`
      : `${tzname} time zone isn't set yet.\n\nTo set it, enter \`.tzset\` followed by:`;

    const helpLines = [
      statusLine,
      '• **An exact IANA time zone** (e.g. `Australia/Sydney`)',
      '• **A city or region name** (e.g. `New York`)',
      '• **Your exact local time** in 24-hour `HH:MM` format (e.g. `18:46`)',
    ].join('\n');

    const embed = makeEmbed('🕒 Time Zone Settings', helpLines);
    await message.reply({ embeds: [embed] }).catch(console.log);
    return;
  }

  const allTimeZones = Intl.supportedValuesOf('timeZone');
  const isTimeFormat = /^\d{1,2}:\d{2}$/.test(input);
  let matchedZones = [];

  if (isTimeFormat) {
    // Input is a clock time (e.g., "05:21" or "5:21")
    const targetTime = input.padStart(5, '0');
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60_000);

    const formatTime = (date, timeZone) =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(date);

    matchedZones = allTimeZones.filter(
      (tz) =>
        formatTime(now, tz) === targetTime ||
        formatTime(oneMinuteAgo, tz) === targetTime
    );
  } else {
    // Input is a city name (e.g., "sydney", "new york") or full IANA string
    const normalizedInput = input.toLowerCase().replace(/\s+/g, '_');

    const exactMatch = allTimeZones.find(
      (tz) => tz.toLowerCase() === normalizedInput
    );

    if (exactMatch) {
      matchedZones = [exactMatch];
    } else {
      matchedZones = allTimeZones.filter((tz) =>
        tz.toLowerCase().includes(normalizedInput)
      );
    }
  }

  // Case 2: No matches
  if (matchedZones.length === 0) {
    const embed = makeEmbed(
      '❌ No Matching Time Zones',
      `No time zones matched \`${input}\`.\n\nTry sending \`.tzset\` followed by your exact local time in 24-hour format (e.g. \`.tzset 18:30\`).`
    );
    await message.reply({ embeds: [embed] }).catch(console.log);
  }
  // Case 3: Single match — save and confirm
  else if (matchedZones.length === 1) {
    this.memberdb ??= {};
    this.memberdb[targetUserId] ??= {};
    this.memberdb[targetUserId].timeZone = matchedZones[0];

    const localNow = new Intl.DateTimeFormat('en-GB', {
      timeZone: matchedZones[0],
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date());

    const embed = makeEmbed(
      '✅ Time Zone Updated',
      `Thank you! ${tzname} time zone is now set to \`${matchedZones[0]}\` (currently **${localNow}** there).`
    );
    await message.reply({ embeds: [embed] }).catch(console.log);
    await this.save();
  }
  // Case 4: Multiple matches — show formatted code block list
  else {
    const preview = matchedZones.slice(0, 30).join('\n');
    const extra =
      matchedZones.length > 30
        ? `\n...and ${matchedZones.length - 30} more`
        : '';

    const embed = makeEmbed(
      `🔎 ${matchedZones.length} Matching Time Zones`,
      `Please send \`.tzset\` followed by one of the time zones below:\n\`\`\`\n${preview}${extra}\n\`\`\``
    );
    await message.reply({ embeds: [embed] }).catch(console.log);
  }
};


module.exports.mydata = async function (message) {
  const targetId = message.author.id;
  const mydata = (this.memberdb[targetId] ??= {});
  const json = JSON.stringify(mydata, null, 2);

  if (json.length <= 1980) {
    return message.reply(`\`\`\`json\n${json}\n\`\`\``);
  }

  const file = new AttachmentBuilder(Buffer.from(json, 'utf8'), {
    name: `${targetId}-data.json`,
  });
  return message.reply({ files: [file] });
};
