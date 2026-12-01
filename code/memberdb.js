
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


module.exports.activity = function(client, member, activity){

  const guild = client.guilds.cache.get(ids.gayMenMeditating);
  const sitting_times = client.channels.cache.get(ids.channels.sittingTimesNotifications);

  if(!Object.hasOwn(this.memberdb, member.id)){
    this.memberdb[member.id] = new Object();
  }

  if (this.memberdb[member.id][activity] === undefined || this.memberdb[member.id][activity] === null) {
    this.memberdb[member.id][activity] = 0;
  }

  this.memberdb[member.id][activity] = this.memberdb[member.id][activity] + 1;

  this.memberdb[member.id].lastactivitytime = new Date();

  this.memberdb[member.id]["last_" + activity + "_time"] = new Date();

  let activityday = new Date(this.memberdb[member.id]["last_" + activity + "_time"]);
  activityday.setHours(0, 0, 0, 0);

  let activitydaym2 = new Date(this.memberdb[member.id]["last_" + activity + "_time"]);
  activitydaym2.setHours(activitydaym2.getHours() - 2);
  activitydaym2.setHours(0, 0, 0, 0);

  if(!Object.hasOwn(this.memberdb[member.id], "current_" + activity + "_day")){
    this.memberdb[member.id]["current_" + activity + "_day"] = new Date(activityday);
    this.memberdb[member.id]["consecutive_" + activity + "_days"] = 1;
  }

  this.memberdb[member.id]["current_" + activity + "_day"] = new Date(this.memberdb[member.id]["current_" + activity + "_day"]);

  const nextDay = new Date(this.memberdb[member.id]["current_" + activity + "_day"]);
  nextDay.setDate(nextDay.getDate() + 1);

  const bot_nextDay = new Date(db.db.bot_restart_time);
  bot_nextDay.setDate(bot_nextDay.getDate() + 1);

  if(this.memberdb[member.id]["current_" + activity + "_day"].getTime() === activityday.getTime()){
  }
  else if(activityday.getTime() === nextDay.getTime() || activitydaym2.getTime() === nextDay.getTime()){
    this.memberdb[member.id]["consecutive_" + activity + "_days"] = this.memberdb[member.id]["consecutive_" + activity + "_days"] + 1;
    this.memberdb[member.id]["current_" + activity + "_day"] = new Date(activityday);

    if (member.roles.cache.has(ids.roles.practiceProgressDms)
      && this.memberdb[member.id]["consecutive_" + activity + "_days"] > 1
      && (activity === "meditation" || activity === "yoga")) {
      member.send(`You have practiced ${activity} here for ${this.memberdb[member.id]["consecutive_" + activity + "_days"]} consecutive days.`).catch(console.log);
    }

    if (member.roles.cache.has(ids.roles.practiceProgressPings)
      && this.memberdb[member.id]["consecutive_" + activity + "_days"] > 1
      && (activity === "meditation" || activity === "yoga")) {
      sitting_times.send(`<@${member.id}> has practiced ${activity} here for ${this.memberdb[member.id]["consecutive_" + activity + "_days"]} consecutive days.`).catch(console.log);
    }
  }
  else if(activityday.getTime() === bot_nextDay.getTime() || activitydaym2.getTime() === bot_nextDay.getTime()){
    //Don't reset if the bot restarted yesterday. We might have missed their session
    this.memberdb[member.id]["current_" + activity + "_day"] = new Date(activityday);
  }
  else {
    this.memberdb[member.id]["consecutive_" + activity + "_days"] = 1;
    this.memberdb[member.id]["current_" + activity + "_day"] = new Date(activityday);
  }

  this.save();
}
