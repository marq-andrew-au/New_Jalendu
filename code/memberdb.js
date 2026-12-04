
let { version } = require('../environment.json');

let { ids } = require('../config.json');

const fs = require('fs');

const db = require('../code/text_database.js');

function reviver(key, value) {
  if (typeof value === "string" && key.includes('time')) {
    return new Date(value);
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


const twoMonthsAgo = new Date();
twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

module.exports.fullload = async function(client){
  let start = new Date();
  console.log(`Member DB full load running.`)

  const guild = client.guilds.cache.get(ids.gayMenMeditating);
  const members = await guild.members.fetch();
  const total = members.size;
  let current = 0;
  const width = 30;

  for (const [id, member] of members) {
    try {
      await this.memdbset(member);
    } catch (err) {
      console.log('\n', err);
    }

    current++;

    const filled = Math.round((current / total) * width);
    const bar = '█'.repeat(filled) + '-'.repeat(width - filled);
    const percent = Math.round((current / total) * 100);

    //process.stdout.write(`\r[${bar}] ${percent}% (${current}/${total})`);
  }

  for (const [id, member] of Object.entries(this.memberdb)) {
    if(!members.has(id) && !member.bot){
      if(Object.hasOwn(member, 'lastactivitytime')){
        if(member.lastactivitytime < twoMonthsAgo){
          delete this.memberdb[id];
        }
      }
      else {
        delete this.memberdb[id];
      }
    }
  }

  let end = new Date();

  console.log('Member DB full load ran in ' + (end - start)/1000 + ' s');

  await this.save();
}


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
  }

  return true;
};


module.exports.activity = function(client, member, activity) {
  const guild = client.guilds.cache.get(ids.gayMenMeditating);
  const sitting_times = client.channels.cache.get(ids.channels.sittingTimesNotifications);

  const HOUR_MS = 60 * 60 * 1000;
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
  if (!prevIncrementMs || !userRecord[streakKey]) {
    userRecord[streakKey] = 1;
    userRecord[lastIncrementKey] = now;
  } else {
    const timeSinceLastActivity = prevActivityMs ? (nowMs - prevActivityMs) : (nowMs - prevIncrementMs);
    const timeSinceLastIncrement = nowMs - prevIncrementMs;

    // Check if the bot restarted within the last 48 hours (grace period)
    const botRestartMs = db?.db?.bot_restart_time ? new Date(db.db.bot_restart_time).getTime() : 0;
    const botRestartedRecently = botRestartMs > 0 && (nowMs - botRestartMs) <= MAX_STREAK_GAP;

    if (timeSinceLastActivity > MAX_STREAK_GAP) {
      if (botRestartedRecently) {
        // Don't reset if the bot restarted recently; keep streak alive and reset the increment timer
        userRecord[lastIncrementKey] = now;
      } else {
        // Inactive for more than 48 hours -> Reset streak
        userRecord[streakKey] = 1;
        userRecord[lastIncrementKey] = now;
      }
    } else if (timeSinceLastIncrement >= MIN_INCREMENT_GAP) {
      // Active within 48h, and at least 12h have passed since last streak point -> Increment
      userRecord[streakKey] += 1;
      userRecord[lastIncrementKey] = now;
      shouldNotify = true;
    }
    // Else: active again within the same 12h window -> maintain current streak & lastIncrementKey
  }

  // Keep legacy current_<activity>_day updated just in case other modules read it
  userRecord[legacyDayKey] = now;

  // Send milestone DMs and channel pings when streak increments past 1
  if (shouldNotify
    && userRecord[streakKey] > 1
    && (activity === "meditation" || activity === "yoga")) {

    if (member.roles.cache.has(ids.roles.practiceProgressDms)) {
      member.send(`You have practiced ${activity} here for ${userRecord[streakKey]} consecutive days.`).catch(console.log);
    }

    if (member.roles.cache.has(ids.roles.practiceProgressPings) && sitting_times) {
      sitting_times.send(`<@${member.id}> has practiced ${activity} here for ${userRecord[streakKey]} consecutive days.`).catch(console.log);
    }
  }

  this.save();
};


module.exports.checkExpiredStreaks = async function(client) {
  const HOUR_MS = 60 * 60 * 1000;
  const REMINDER_GAP = 36 * HOUR_MS;   // Warn after 36h of inactivity (12h left)
  const MAX_STREAK_GAP = 48 * HOUR_MS; // Reset after 48h of inactivity
  const nowMs = Date.now();

  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  // Check if the bot restarted within the last 48 hours (grace period)
  const botRestartMs = db?.db?.bot_restart_time ? new Date(db.db.bot_restart_time).getTime() : 0;
  const botRestartedRecently = botRestartMs > 0 && (nowMs - botRestartMs) <= MAX_STREAK_GAP;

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

      const elapsedMs = nowMs - lastMs;

      // 1. Expired (48h+): Reset streak unless inside the bot-restart grace window
      if (elapsedMs > MAX_STREAK_GAP) {
        if (!botRestartedRecently) {
          userRecord[key] = 0;
          userRecord[remindedKey] = false;
          changed = true;
        }
        continue;
      }

      // 2. Expiring Soon (36h - 48h): Send one reminder DM if eligible
      if (elapsedMs >= REMINDER_GAP
        && !userRecord[remindedKey]
        && currentStreak > 1
        && (activity === 'meditation' || activity === 'yoga')
        && guild) {

        // Mark as reminded first so a failed DM doesn't retry every hour
        userRecord[remindedKey] = true;
        changed = true;

        try {
          const member = guild.members.cache.get(memberId) || await guild.members.fetch(memberId).catch(() => null);

          if (member && member.roles.cache.has(ids.roles.practiceProgressDms)) {
            const hoursLeft = Math.max(1, Math.ceil((MAX_STREAK_GAP - elapsedMs) / HOUR_MS));
            await member.send(
              `Heads up! Your **${currentStreak}-day ${activity} streak** will expire in about **${hoursLeft} hours**. Log a session soon to keep it going!`
            );
          }
        } catch (err) {
          console.log(`Could not send streak reminder DM to ${memberId}:`, err.message);
        }
      }
    }
  }

  if (changed) {
    this.save();
  }
};
