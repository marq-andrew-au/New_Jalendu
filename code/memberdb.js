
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
//   if (version === "test"){
//     this.path = './data_test/';
//   }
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
      console.error("An error occurred while writing JSON Object to File.", err);
      return;
    }
  });
}


const sleep = (ms) => new Promise(res => setTimeout(res, ms));

let kicks = 0;
let kickAtATime = 2;

const oneMonthAgo = new Date();
oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
const twoMonthsAgo = new Date();
twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

module.exports.fullload = async function(client){
  let start = new Date();
  console.log(`Member DB full load running.`)

  const guild = client.guilds.cache.get('827888294100074516');
  const members = await guild.members.fetch();

  kicks = 0;

  for (const [id, member] of members) {
    try {
      this.memdbset(member);
    } catch (err) {
      console.error(err);
    }
  }

  for (const [id, member] of Object.entries(this.memberdb)) {
    if(!members.has(id) && !member.bot){
      //console.log(`${member.username} is no longer a member.`);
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

  this.save();
}


module.exports.memdbset = async function(member){
  if(!Object.hasOwn(this.memberdb, member.id)){
    this.memberdb[member.id] = new Object();
  }

  this.memberdb[member.id].joinedAt = member.joinedAt;
  this.memberdb[member.id].username = member.user.username;
  this.memberdb[member.id].displayName = member.displayName;
  this.memberdb[member.id].nickname = member.nickname;

  this.rolesfix(member);

  //console.log(JSON.stringify(this.memberdb[member.id],null,2))
}



module.exports.rolesfix = function(member){

  const newcomer = member.guild.roles.cache.find(rolen => rolen.name === 'newcomer');
  const newcomer_muted = member.guild.roles.cache.find(rolen => rolen.name === 'newcomer-muted');
  const newcomer_spoke = member.guild.roles.cache.find(rolen => rolen.name === 'newcomer-spoke');
  const newcomer_reminded = member.guild.roles.cache.find(rolen => rolen.name === 'newcomer-reminded');
  const newcomer_kicked = member.guild.roles.cache.find(rolen => rolen.name === 'newcomer-kicked');
  const member_role = member.guild.roles.cache.find(rolen => rolen.name === 'member');

  if (!this.memberdb[member.id]) {
    this.memberdb[member.id] = {};
  }

  if(!member.user.bot){
    if(member.roles.cache.some(rolen => rolen.name === 'verified')){
      member.roles.remove(newcomer).catch(err => console.log(err));
      member.roles.remove(newcomer_muted).catch(err => console.log(err));
      member.roles.remove(newcomer_reminded).catch(err => console.log(err));
      member.roles.remove(newcomer_kicked).catch(err => console.log(err));
      member.roles.remove(newcomer_spoke).catch(err => console.log(err));
      member.roles.add(member_role).catch(err => console.log(err));

      if (member.roles.cache.has('828732070280953896')) {
        if(this.memberdb[member.id].agerole !== '828732070280953896'){
          this.memberdb[member.id].ageroletime = new Date();
        }
        this.memberdb[member.id].agerole = '828732070280953896';
      }
      else if (member.roles.cache.has('828732299390353448')) {
        if(this.memberdb[member.id].agerole !== '828732299390353448'){
          this.memberdb[member.id].ageroletime = new Date();
        }
        this.memberdb[member.id].agerole = '828732299390353448';
      }
      else {
        if (this.memberdb[member.id].agerole !== undefined){
          if (this.memberdb[member.id].agerole === 'Not Set' && this.memberdb[member.id].ageroletime < oneMonthAgo){
            this.memberdb[member.id].agerole = 'Reminded';
            this.memberdb[member.id].ageroletime = new Date();
            member.send("Please set your age role on Gay+ Men Meditating <#828724253938942014>." +
            " We have implemented a policy where the age role must be set." +
            " Although your age is not verified, we assume your honestly but" +
            " if it is found that you have misrepresented your age, you will be banned." +
            " You have one more month to set your age role after which you will be removed.")
            .catch(error => {
              if (kicks < kickAtATime){
                member.kick('Blocking important information sent in DM from the Gay+ Men Meditating server bot (compulsory age role not set).').catch(err => console.log(err));
                kicks = kicks + 1;
              }
            });
          }
          else if (this.memberdb[member.id].agerole === 'Reminded' && this.memberdb[member.id].ageroletime < oneMonthAgo){
            this.memberdb[member.id].agerole = 'Kicked (no age role)';
            this.memberdb[member.id].ageroletime = new Date();
            if (kicks < kickAtATime){
              member.kick('Gay+ Men Meditating compulsory age role not set.').catch(err => console.log(err));
              kicks = kicks + 1;
            }
          }
          else if (this.memberdb[member.id].agerole === 'Kicked (no age role)'){
            if (kicks < kickAtATime){
              member.kick('Gay+ Men Meditating compulsory age role not set.').catch(err => console.log(err));
              kicks = kicks + 1;
            }
          }
        }
        else {
          this.memberdb[member.id].agerole = 'Not Set';
          this.memberdb[member.id].ageroletime = new Date();
        }
      }
    }
    else {
      if(!member.roles.cache.some(rolen => rolen.name === 'newcomer-muted')){
        member.roles.add(newcomer).catch(err => console.log(err));
        this.memberdb[member.id].agerole = 'Not Set';
        this.memberdb[member.id].ageroletime = new Date();
      }
    }
    this.memberdb[member.id].bot = false;
  }
  else {
    this.memberdb[member.id].bot = true;
  }
}


module.exports.activity = function(client, member, activity){

  const guild = client.guilds.cache.get('827888294100074516');
  const sitting_times = client.channels.cache.get('834018953834922005');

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

    if (member.roles.cache.has('1561680744701497496')
      && this.memberdb[member.id]["consecutive_" + activity + "_days"] > 1
      && (activity === "meditation" || activity === "yoga")) {
      member.send(`You have practiced ${activity} here for ${this.memberdb[member.id]["consecutive_" + activity + "_days"]} consecutive days.`).catch(console.error);
    }

    if (member.roles.cache.has('1568532825274060880')
      && this.memberdb[member.id]["consecutive_" + activity + "_days"] > 1
      && (activity === "meditation" || activity === "yoga")) {
      sitting_times.send(`<@${member.id}> has practiced ${activity} here for ${this.memberdb[member.id]["consecutive_" + activity + "_days"]} consecutive days.`).catch(console.error);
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
