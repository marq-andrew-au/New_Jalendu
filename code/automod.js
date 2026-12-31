let { version } = require('../environment.json');

let { ids } = require('../config.json');

const fs = require('fs');

const util = require('node:util');

const messages = require('../data/messages.json');

const { EmbedBuilder, MessageType } = require('discord.js');

const db = require('../code/text_database.js');

const memberdb = require('../code/memberdb.js');

const macmessage = require('../code/macmessage.js');

var path = require('path');

var filename = path.basename(__filename) + ': ';
var filenamn = filename + '/n';


function reviver(key, value) {
  if (typeof value === "string" && key.includes('time')) {
    return new Date(value);
  }
  return value;
}


async function delmsg(message) {
  if (!message) return;

  await message.delete()
    .then(msgx => console.log(`Deleted message from ${msgx.author?.username}`))
    .catch(err => {
      if (err?.code === 10008) return; // Message already deleted
      console.log('Failed to delete message:\n' + err);
    });
}


module.exports.violators = {};


module.exports.welcomeDM = function(member, client, test = false) {

  member.send(messages.welcomedm.content).catch(console.log);

  var memberintro;

  if (test) {
    memberintro = client.channels.cache.get(ids.channels.test_landingZone);
  }
  else {
    memberintro = client.channels.cache.get(ids.channels.memberIntroductions);
  }
}


let bannedSet = new Set();
const symbolBadIds = [];
const exactBadIds = [];
const normalizedBadIds = [];

const smallCapsMap = {
  'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g',
  'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n',
  'ᴏ': 'o', 'ᴘ': 'p', 'ꞯ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u',
  'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z'
};

function cleanString(text) {
  return text
    // 1. Convert Regional Indicator emojis (🇸🇪🇱🇱🇪🇷 -> seller) before NFKD
    .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, char =>
      String.fromCharCode(char.codePointAt(0) - 0x1F1E6 + 97)
    )
    // 2. Decompose fancy Unicode fonts (e.g., 𝐒𝐄𝐋𝐋𝐄𝐑 -> SELLER)
    .normalize('NFKD')
    .toLowerCase()
    // 3. Map Latin small caps (e.g., ꜱᴇʟʟᴇʀ -> seller)
    .replace(/[ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡʏᴢ]/g, char => smallCapsMap[char] || char)
    // 4. Map common Cyrillic/Greek homoglyphs
    .replace(/[аàáâãäå]/g, 'a')
    .replace(/[еèéêë]/g, 'e')
    .replace(/[іìíîï]/g, 'i')
    .replace(/[м]/g, 'm')
    .replace(/[оòóôõö]/g, 'o')
    .replace(/[ѕ]/g, 's')
    .replace(/[с]/g, 'c')
    .replace(/[р]/g, 'p')
    .replace(/[т]/g, 't')
    .replace(/[у]/g, 'y')
    .replace(/[х]/g, 'x')
    // 5. Leetspeak replacements (keep '!' stripped in step 6 so ‼️SELLER‼️ -> "seller")
    .replace(/0/g, 'o')
    .replace(/[1|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    // 6. Strip remaining emojis, punctuation, spaces, and zero-width chars
    .replace(/[^a-z0-9]/g, '');
}

module.exports.setup = function() {
  const fileContent = fs.readFileSync('./data/data.json', 'utf8');
  data = JSON.parse(fileContent);

  symbolBadIds.length = 0;
  exactBadIds.length = 0;
  normalizedBadIds.length = 0;

  // Build fast lookup structures for banned symbols and badids
  bannedSet = new Set(
    (data.banned || []).filter(entry => !entry.startsWith('^v^'))
  );

  for (const id of data.badids) {
    if (id.startsWith('=') && id.endsWith('=') && id.length > 2) {
      const rawWord = id.slice(1, -1);
      exactBadIds.push({ original: id, clean: cleanString(rawWord) });
    } else if (!/[a-z0-9]/i.test(id)) {
      symbolBadIds.push(id);
    } else {
      normalizedBadIds.push({ original: id, clean: cleanString(id) });
    }
  }
};


module.exports.banned = function(text) {
  if (!text) return null;

  const cleanText = text.replace(/[\u200B-\u200D\uFE0E\uFE0F\uFEFF]/g, '');

  for (const char of [...cleanText]) {
    if (bannedSet.has(char)) {
      return char;
    }
  }

  for (const entry of bannedSet) {
    if ([...entry].length > 1 && cleanText.includes(entry)) {
      return entry;
    }
  }

  return null;
};


module.exports.badid = function(text) {
  if (!text) return null;

  const strippedText = text.replace(/[\u200B-\u200D\uFE0E\uFE0F\uFEFF]/g, '');

  // 1. Check raw symbols/emojis first (e.g., "📂")
  for (const sym of symbolBadIds) {
    if (strippedText.includes(sym)) return sym;
  }

  const normalized = cleanString(strippedText);
  if (!normalized) return null;

  // 2. Exact match check (e.g., "=seller=")
  for (const item of exactBadIds) {
    if (item.clean && normalized === item.clean) {
      return item.original;
    }
  }

  // 3. Substring match for unmistakable spam phrases
  for (const item of normalizedBadIds) {
    if (item.clean && normalized.includes(item.clean)) {
      return item.original;
    }
  }

  return null;
};


const SPAM_DOMAINS_PATH = path.join(__dirname, '../data/spam-domains.json');

function buildSevereSpamRegex() {
  const raw = fs.readFileSync(SPAM_DOMAINS_PATH, 'utf8');
  const { severeSpamDomains } = JSON.parse(raw);

  if (!Array.isArray(severeSpamDomains) || severeSpamDomains.length === 0) {
    return /(?!)/; // Matches nothing if the list is empty
  }

  const escaped = severeSpamDomains
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

    //return new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?(?:${escaped.join('|')})\\/\\S+`, 'i');
    return new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?(?:${escaped.join('|')})(?:\\/\\S*)?`, 'i');
}


let SEVERE_SPAM_REGEX = buildSevereSpamRegex();

let reloadTimeout = null;

fs.watch(SPAM_DOMAINS_PATH, (eventType) => {
  if (eventType !== 'change' && eventType !== 'rename') return;

  clearTimeout(reloadTimeout);
  reloadTimeout = setTimeout(() => {
    try {
      SEVERE_SPAM_REGEX = buildSevereSpamRegex();
      console.log('[AutoMod] Reloaded SEVERE_SPAM_REGEX from spam-domains.json');
    } catch (err) {
      // Keeps the previous valid regex active if the JSON is mid-edit or malformed
      console.error('[AutoMod] Failed to reload spam-domains.json (keeping previous rules):', err.message);
    }
  }, 250);
});


const ANY_LINK_REGEX = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z]{2,})+\/\S*/i;
const DISCORD_INVITE_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[a-z0-9-]+/i;


module.exports.msglc = async function(message) {

  const msglc = new Object;

  var string;

  if (message.content.startsWith('/')) {
    string = message.content.split(' ').slice(1).join(' ');
  }
  else {
    string = message.content;
  }

  if (string === string.toUpperCase()) {
    msglc.uppercase = true;
  }
  else {
    msglc.uppercase = false;
  }

  msglc.string = string.toLowerCase();

  msglc.normal = msglc.string.normalize("NFD").replace(/\p{Diacritic}/gu, "");

  msglc.alpha = msglc.normal.replace(/[^a-zA-Z]+/g, "*");

  return msglc;
}


module.exports.except = async function(string, rule) {
  const words = string.split(' ');

  let exception;

  for (let i = 0; i < words.length; i++) {
    if (words[i].includes(rule)) {
      exception = false;
      for (let j = 0; j < data.except.length; j++) {
        if (words[i].includes(data.except[j])) {
          exception = true;
          break;
        }
      }
    }
    if (!exception) {
      return false;
    }
  }
  return true;
}


module.exports.test = async function(msglc) {

  result = new Object();

  for (let i = 0; i < data.verify.length; i++) {
    if (msglc.normal.includes(data.verify[i])) {
      result.type = 'verify';
      result.rule = data.verify[i];
      return result;
    }
  }

  if (msglc.string.length > 2200) {
    result.type = 'excessive length';
    result.rule = msglc.string.length;
    return result;
  }

  if (msglc.string.length > 40 && msglc.uppercase) {
    result.type = 'all upper case';
    result.rule = msglc.string.length;
    return result;
  }

  for (let i = 0; i < data.homophobic.length; i++) {
    if (msglc.normal.includes(data.homophobic[i])) {
      if (!this.except(msglc.normal, data.homophobic[i])) {
        result.type = 'homophobic language';
        result.rule = data.homophobic[i];
        return result;
      }
    }
  }

  for (let i = 0; i < data.racist.length; i++) {
    if (msglc.normal.includes(data.racist[i])) {
      if (!this.except(msglc.normal, data.racist[i])) {
        result.type = 'racist language';
        result.rule = data.racist[i];
        return result;
      }
    }
  }

  for (let i = 0; i < data.profane.length; i++) {
    if (msglc.normal.includes(data.profane[i])) {
      if (!this.except(msglc.normal, data.profane[i])) {
        result.type = 'profanity';
        result.rule = data.profane[i];
        return result;
      }
    }
  }

  for (let i = 0; i < data.spam.length; i++) {
    if (msglc.normal.includes(data.spam[i])) {
      if (!this.except(msglc.normal, data.spam[i])) {
        result.type = 'spam';
        result.rule = data.spam[i];
        return result;
      }
    }
  }


  let urlrx1 = new RegExp("$(http:\/\/|https:\/\/|ftp:\/\/|email:\/\/|file:\/\/)?([a-z0-9]+\.?)+");

  let urlrx2 = new RegExp("([a-z0-9]+\.)+(com|co|org|edu|gov|biz|info|js|gif|png|jpg|jpeg)$");

  let words = msglc.string.split(' ');

  for (let i = 0; i < words.length; i++) {
    if (urlrx1.test(words[i]) || urlrx2.test(words[i])) {
      result.type = 'URL or file links';
      result.rule = 'words[i]';
      return result;
    }
  }

  if (SEVERE_SPAM_REGEX.test(msglc)){
    result.type = 'High Risk Links';
    result.rule = 'Severe Spam Regex';
    return result;
  }

  if (ANY_LINK_REGEX.test(msglc)){
    result.type = 'Other Links';
    result.rule = 'Any Link Regex';
    return result;
  }

  if (DISCORD_INVITE_REGEX.test(msglc)){
    result.type = 'Discord Invitations';
    result.rule = 'Discord Invite Regex';
    return result;
  }

  result.type = 'none';
  result.rule = 'none';
  return result;
}


module.exports.verify = async function (client, member, agerole) {
  if (member.roles.cache.has(ids.roles.verified)) return;

  const previousmember = member.roles.cache.has(ids.roles.member);

  const rolesToRemove = [
    ids.roles.newcomer,
    ids.roles.newcomerMuted,
    ids.roles.newcomerBadid,
    ids.roles.newcomerReminded,
    ids.roles.newcomerSpoke,
    ids.roles.newcomerKicked,
  ];

  const rolesToAdd = [
    ids.roles.verified,
    ids.roles.member,
  ];

  if (agerole) {
    // Handles both a Role object and a raw role ID string
    rolesToAdd.push(agerole.id ?? agerole);
  }

  // Calculate the exact final list of role IDs for a single API request
  const updatedRoles = new Set(member.roles.cache.keys());
  rolesToRemove.forEach((id) => updatedRoles.delete(id));
  rolesToAdd.forEach((id) => updatedRoles.add(id));

  try {
    await member.roles.set([...updatedRoles]);
    this.welcomeembed(client, member, previousmember);
    this.message_cleanup(client);
  } catch (err) {
    console.log('Failed to update member roles during verification:' + err);
  }
};


module.exports.welcomeembed = function(client,member,previousmember) {

  let memberintro;

  if (version === "prod") {
    memberintro = client.channels.cache.get(ids.channels.memberIntroductions);
  }
  else {
    memberintro = client.channels.cache.get(ids.channels.test_systemMessages);
  }

  if (previousmember) {
    const welcome = new EmbedBuilder()
      .setColor(0x00ffff)
      .setThumbnail(member.user.displayAvatarURL({ format: 'png' }))
      .addFields(
        { name: '\u200B', value: `Welcome back ${member}.`, inline: true },
        { name: '\u200B', value: `You may have to reset some of your <#${ids.channels.roles}> so you can see all of the channels. Also please review the <#${ids.channels.etiquette}> since it might have changed.`, inline: true },
      )
      .setTimestamp();

      memberintro.send({ embeds: [welcome] }).catch(err => { console.log(err) });
  }
  else {
    const welcome = new EmbedBuilder()
      .setColor(0x00ffff)
      .setThumbnail(member.user.displayAvatarURL({ format: 'png' }))
      .addFields(
        { name: '\u200B', value: `Welcome ${member}.`, inline: true },
        { name: '\u200B', value: `When you get a chance, set your <#${ids.channels.roles}> so you can see all of the channels. Also please review the <#${ids.channels.etiquette}>.`, inline: true },
      )
      .setTimestamp();

      memberintro.send({ embeds: [welcome] }).catch(err => { console.log(err) });
  }
}


module.exports.autoverify = async function(client,member){

  if(!Object.hasOwn(db.db,'autoverify')) {
    console.log('no autoverify found in db.')
    return;
  }

  i = db.db.autoverify.findIndex(xav => xav.userid === member.id);

  if(i > -1){
    guild = client.guilds.cache.get(ids.gayMenMeditating);
    if(db.db.autoverify[i].agerole){
      const agerole = guild.roles.cache.get(db.db.autoverify[i].agerole);
      if(agerole){
        this.verify(client,member,agerole);
      }
      else{
        this.verify(client,member);
      }
    }
    else {
      this.verify(client,member);
    }
    db.db.autoverify.splice(i, 1);
    db.save = true;
  }
}


module.exports.automod = async function(message, test = false) {

  const dump = util.inspect(message, { depth: 3, maxArrayLength: null });
  const dumpPath = path.join(__dirname, '../data/lz_message_dump.txt');
  fs.appendFileSync(dumpPath, dump + '\n' + '-'.repeat(60) + '\n', 'utf8');

  if (message.system) return {type:"system",rule:"none",selfie:"not-required"}

  if (message.author.id === message.client.user.id) {
    return { type: "self", rule: "none", selfie: "not-required" };
  }

  let mods;
  let dels;
  let ncrole;
  let nmrole;

  if (test) {
    if(message.member.roles.cache.has(ids.roles.test_verified)){
      return {type:"already verified",rule:"none",selfie:"not-required"};
    }
    ncrole = message.guild.roles.cache.get(ids.roles.test_newcomer);
    nmrole = message.guild.roles.cache.get(ids.roles.test_newcomerMuted);
    mods = message.client.channels.cache.get(ids.channels.test_systemMessages);
    dels = message.client.channels.cache.get(ids.channels.test_systemMessages);
  }
  else {
    if(message.member.roles.cache.has(ids.roles.verified)){
      return {type:"already verified",rule:"none",selfie:"not-required"};
    }
    ncrole = message.guild.roles.cache.get(ids.roles.newcomer);
    nmrole = message.guild.roles.cache.get(ids.roles.newcomerMuted);
    mods = message.client.channels.cache.get(ids.channels.systemMessages);
    dels = message.client.channels.cache.get(ids.channels.landingZoneLog);
  }

  if (!Object.hasOwn(this.violators, message.author.id)) {
    this.violators[message.author.id] = new Object();
    this.violators[message.author.id].count = 0;
    this.violators[message.author.id].username = message.author.username;
  }

  const nsrole = message.guild.roles.cache.get(ids.roles.newcomerSpoke);
  message.member.roles.add(nsrole).catch(err => console.log(err));

  let badContent = false;
  let badContentType = 'none';

  if (message.author.bot) {
    badContent = true;
    badContentType = 'from bots';
  }
  else if (SEVERE_SPAM_REGEX.test(message.content)){
    badContent = true;
    badContentType = 'with high-risk links';
  }
  else if (ANY_LINK_REGEX.test(message.content)){
    badContent = true;
    badContentType = 'with links';
  }
  else if (DISCORD_INVITE_REGEX.test(message.content)){
    badContent = true;
    badContentType = 'with Discord server invitations';
  }
  else if (message.embeds?.length > 0) {
    badContent = true;
    badContentType = 'with embeds';
  }
  else if (message.attachments?.size > 0) {
    badContent = true;
    badContentType = 'with attachments';
  }
  else if (message.stickers?.size > 0) {
    badContent = true;
    badContentType = 'with stickers';
  }
  else if (Boolean(message.poll)) {
    badContent = true;
    badContentType = 'with polls';
  }
  else if ((message.messageSnapshots?.size ?? 0) > 0) {
    badContent = true;
    badContentType = 'forwarded';
  }
  else if (!message.content) {
    badContent = true;
    badContentType = 'without contents';
  }

  if (badContent) {
    await delmsg(message);

    if (badContentType !== 'with high-risk links') {
      const sentMessage = await message.channel
        .send({ content: `${message.author}, messages ${badContentType} are not allowed in this channel.`, allowedMentions: { users: [message.author.id] } })
        .catch(err => console.log(err));

      await message.author
        .send(`Messages ${badContentType} are not allowed in this channel.`)
        .catch(() => {});

      if (sentMessage) {
        setTimeout(() => delmsg(sentMessage), 10000);
      }

      await dels.send(`${message.author} submitted messages ${badContentType} to <#${message.channel.id}> which were immediately deleted.`).catch(err => console.log(err));
    }
    else {
      if (message.member?.bannable) {
        await message.guild.members.ban(message.member.id, {
          deleteMessageSeconds: 604800,
          reason: 'AutoMod: Posted high-risk spam links'
        }).catch((err) => console.log('[AutoMod] Instant ban failed:', err));
      }

      await dels.send(`${message.author} submitted messages ${badContentType} to <#${message.channel.id}> and was therefore banned.`).catch(err => console.log(err));

      //macmessage.sendMacMessage('+61414357483', `A high-risk message was send to #landing-zone by ${message.author.username}.`);
    }

    this.violators[message.author.id].count = this.violators[message.author.id].count + 1;

    console.log(JSON.stringify(this.violators, null, 2));
  }

  if (this.violators[message.author.id].count > 2){
    await message.member.roles.add(nmrole).catch(err => console.log(err));
    await message.member.roles.remove(ncrole).catch(err => console.log(err));
  }

  if (nmrole && message.member.roles.cache.has(nmrole.id)) {
    await message.member.roles.remove(ncrole).catch(err => console.log(err));
    await delmsg(message);
    return {type:"muted",rule:"none",selfie:"not-required"};
  }

  if (badContent) {
    return {type:badContentType, rule:"none", selfie:"not-required"};
  }

  const automodResult = await this.test(await this.msglc(message));

  if ((Date.now() - message.author.createdAt) / (24 * 60 * 60 * 1000) < 30) {
    automodResult.selfie = "required"
  }
  else {
    automodResult.selfie = "not-required";
  }

  const stringNumbers = message.content.match(/-?\d+/g);

  const integers = stringNumbers ? stringNumbers.map(Number) : [];

  console.log(`integers ${integers}`)

  age = 0;

  for (let i = 0; i < integers.length; i++) {
    if (integers[i] > 13 && integers[i] < 99) {
      age = Math.max(age,integers[i]);
    }
  }

  console.log(`detected age ${age}`);

  memberdb.memberdb[message.author.id] ??= {};
  memberdb.memberdb[message.author.id].detectedage ??= 0;

  memberdb.memberdb[message.author.id].detectedage = Math.max(age,memberdb.memberdb[message.author.id].detectedage);

  let agerole = null;

  if (memberdb.memberdb[message.author.id].detectedage > 17){
    agerole = message.guild.roles.cache.get(ids.roles.age18);
    console.log(`Calculated age role: ${agerole.name}`);
  }

  console.log(JSON.stringify(memberdb.memberdb[message.author.id],null,2));

  memberdb.save();

  dels.send(`**${message.author} wrote:**`).catch(err => console.log(err));
  dels.send(`${message.content}`).catch(err => console.log(err));

  dels.send(`**Jalendu automod classified this as type "${automodResult.type}" by rule "${automodResult.rule}"**`).catch(err => { console.log(err) });

  if (automodResult.type === 'none') {
    return automodResult;
  }

  if (automodResult.type === 'verify') {

    if (automodResult.selfie === "required") {
      dels.send(`${message.author} was not auto-verified because the account is less than 30 days old.`).catch(err => console.log(err));
      macmessage.sendMacMessage('+61414357483', `A verifiable message was sent by a new account: ${message.author}.`);
      return automodResult;
    }

    this.verify(message.client,message.member,agerole);

    await delmsg(message);

    this.welcomeDM(message.author, message.client);

    mods.send(`${message.author} has been verified by rule "${automodResult.rule}".`).catch(err => console.log(err));
    mods.send(`Their message was:\n${message.content}`).catch(err => console.log(err));

    dels.send(`**${message.author} was verified and their message was deleted.**`).catch(err => console.log(err));

    this.message_cleanup(message.client);

    return automodResult;
  }

  await delmsg(message);

  mods.send(`${message.author} wrote ${automodResult.type} in ${message.channel.name} and their message was deleted.`).catch(err => console.log(err));

  this.violators[message.author.id].count = this.violators[message.author.id].count + 1;

  if (this.violators[message.author.id].count > 2) {

    const member = message.guild.members.resolve(message.author);

    if (member) {

      message.member.roles.add(nmrole).catch(err => console.log(err));
      message.member.roles.remove(ncrole).catch(err => console.log(err));

      message.author.send(messages.muted.content).catch(err => console.log(err));

      if (automodResult.type === 'homophobic language') {
      }

      message.author.send(messages.muted_end.content).catch(err => console.log(err));

      mods.send(`${message.author} has been muted.`).catch(err => console.log(err));

      dels.send(`**${message.author} has been muted.**`).catch(err => console.log(err));

      this.message_cleanup(message.client);
    }
  }
  else {
    dels.send(`**${message.author} - second (final) violation.**`).catch(err => console.log(err));
  }

  console.log(JSON.stringify(this.violators, null, 2));

  return {type:"none",rule:"none",selfie:"not-required"};
}


module.exports.dmautomod = async function(message, guild, member, test = false) {

  if (message.author.id === message.client.user.id) {
    return { type: "self", rule: "none", selfie: "not-required" };
  }

  let mods;

  if (test) {
    if(member.roles.cache.has(ids.roles.test_verified)){
      return {type:"already verified",rule:"none",selfie:"not-required"};
    }
    mods = message.client.channels.cache.get(ids.channels.test_systemMessages);
  }
  else {
    if(member.roles.cache.has(ids.roles.verified)){
      return {type:"already verified",rule:"none",selfie:"not-required"};
    }
    mods = message.client.channels.cache.get(ids.channels.systemMessages);
  }

  const automodResult = await this.test(await this.msglc(message));

  await mods.send(`Newcomer ${message.author} wrote in a DM to Jalendu, a message that was classified as ` +
    `type "${automodResult.type}" by rule "${automodResult.rule}"`).catch(err => { console.log(err) });

  if (automodResult.type === 'verify') {
    await this.verify(message.client, member, ids.roles.age18);
  }

  return automodResult;
}


function check(type, message) {
  let result = '';

  for (let i = 0; i < data[type].length; i++) {
    if (data[type][i] !== data[type][i].toLowerCase()) {
      result = result + `\n${data[type][i]} contains upper case.`;
    }

    if (data[type][i] !== data[type][i].normalize("NFD").replace(/\p{Diacritic}/gu, "")) {
      result = result + `\n${data[type][i]} contains diacritics.`;
    }

    for (let j = 0; j < data[type].length; j++) {
      if (i != j && data[type][i].includes(data[type][j])) {
        result = result + `\n${data[type][i]} includes ${data[type][j]}`;
      }
    }
  }

  message.reply(`${type} redundancies:\n${result}`);
}


module.exports.datacheck = function(message) {
  let result = '';

  result = `\n${result}` + check('verify', message);
  result = `\n${result}` + check('homophobic', message);
  result = `\n${result}` + check('racist', message);
  result = `\n${result}` + check('profane', message);
  result = `\n${result}` + check('spam', message);
}


module.exports.message_cleanup = async function(client, output) {

  var cleanup_log = '';

  const landing_zone = client.channels.cache.get(ids.channels.landingZone);

  try {
    const lzmessages = await landing_zone.messages.fetch({ limit: 100 });

    for (const message of lzmessages.values()) {
      if (message.type === MessageType.ChannelPinnedMessage) {
        cleanup_log += '\nCHANNEL_PINNED_MESSAGE deleted';
        await delmsg(message);
        continue;
      }

      if (message.embeds[0]?.title === 'Gay+ Men Meditating' || message.author.bot) {
        continue;
      }

      // 3. Process unpinned user messages
      if (!message.pinned) {
        const ageInDays = (Date.now() - message.createdTimestamp) / (24 * 60 * 60 * 1000);
        cleanup_log += `\nMessage by ${message.author} "${message.content.substring(0, 50)}"`;

        if (ageInDays > 3) {
          cleanup_log += ' - is more than 3 days old - delete.';
          await delmsg(message);
          continue;
        }

        const mention = message.mentions.users.first();

        try {
          const member = message.member
            ?? message.guild.members.cache.get(message.author.id)
            ?? await message.guild.members.fetch(message.author.id);

          if (member.roles.cache.has(ids.roles.moderator)) {
            cleanup_log += '\n- is from a moderator - check mentions:';

            if (mention) {
              try {
                const mentionedMember = message.guild.members.cache.get(mention.id)
                  ?? await message.guild.members.fetch(mention.id);
                if (mentionedMember.roles.cache.has(ids.roles.moderator)) {
                  cleanup_log += '\n- - mentions a moderator - wait.';
                }
                else if (mentionedMember.roles.cache.has(ids.roles.verified)) {
                  cleanup_log += '\n- - mentions a verified member - delete.';
                  await delmsg(message);
                }
                else {
                  cleanup_log += '\n- - mentions an unverified newcomer - wait.';
                }
              } catch {
                cleanup_log += '\n- - mentions a non-member - delete.';
                await delmsg(message);
              }
            }
          } else if (member.roles.cache.has(ids.roles.verified)) {
            cleanup_log += '\n- is from a verified member - delete.';
            await delmsg(message);
          } else if (member.roles.cache.has(ids.roles.newcomerMuted)) {
            cleanup_log += '\n- is from a muted newcomer - delete.';
            await delmsg(message);
          } else {
            cleanup_log += '\n- is from an unverified newcomer - wait.';
          }
        } catch {
          cleanup_log += '\n- is from a non-member - delete.';
          await delmsg(message);
        }
      }
    }
  } catch (err) {
    console.log(err);
  }


  if (cleanup_log) {
    cleanup_log = '__Landing zone message cleanup__' + cleanup_log;
  }
  else {
    cleanup_log = 'cleanup: no messages found';
  }

  if (!output) {
    console.log(cleanup_log);
  }
  else {
    output.send(cleanup_log).catch(err => { console.log(err) });
  }
}


module.exports.data = function(message) {
  const args = message.content.toLowerCase().split(' ');

  const command = args[1];
  const list = args[2];
  const term = args.slice(3).join(' ');

  const log = message.client.channels.cache.get(ids.channels.landingZoneLog);

  let reply = '';

  if (command === 'help') {
    reply = 'Usage: .data [help|list|search|add|delete|save|revert] [';
    let lists = '';
    for (const [list] of Object.entries(data)) {
      if (lists != '') {
        lists = lists + '|';
      }
      lists = lists + list;
    }
    reply = reply + lists + '] [(term)|(index)]';
    message.reply(reply).catch(err => console.log(err));
  }
  else if (command === 'list' || command === 'search') {
    if (!data[list]) {
      message.reply(`no such list : ${list}`).catch(err => console.log(err));
      return;
    }

    for (var i = 0; i < data[list].length; i++) {
      if (reply.length > 1900) {
        if (reply) {
          message.reply(reply).catch(err => console.log(err));
        }
        reply = '';
      }
      if (command === 'list' || data[list][i].includes(term)) {
        reply = reply + `\n${i + 1}: ${data[list][i]}`;
      }
    }
    if (reply) {
      message.reply(reply).catch(err => console.log(err));
    }
  }
  else if (command === 'add') {
    if (!data[list]) {
      message.reply(`no such list : ${list}`).catch(err => console.log(err));
      return;
    }

    if (!term) {
      message.reply(`term required for add`).catch(err => console.log(err));
      return;
    }

    data[list].push(term);

    message.reply(`${data[list].length}: ${data[list][data[list].length - 1]}`).catch(err => console.log(err));

    log.send(`${message.author} added ${term} to ${list}`).catch(console.log);
  }
  else if (command === 'delete') {
    if (!data[list]) {
      message.reply(`no such list : ${list}`).catch(err => console.log(err));
      return;
    }

    if (isNaN(term)) {
      message.reply(`index number from list or search required for delete`).catch(err => console.log(err));
      return;
    }

    if (!data[list][term - 1]) {
      message.reply(`index ${list}[${term}(-1)] is not defined`).catch(err => console.log(err));
      return;
    }

    log.send(`${message.author} deleted ${data[list][term - 1]} from ${list}`).catch(console.log);

    if (data[list][term - 1].substring(0, 3) !== '^v^') {
      data[list][term - 1] = '^v^' + data[list][term - 1];
    }

    message.reply(`${term}: ${data[list][term - 1]}`).catch(err => console.log(err));
  }
  else if (command === 'save') {

    for (const [list] of Object.entries(data)) {
      for (var i = data[list].length - 1; i >= 0; i--) {
        if (data[list][i].substring(0, 3) === '^v^') {
          data[list].splice(i, 1);
        }
      }

      data[list].sort();
    }

    const now = new Date();

    const bu = now.toISOString().substring(0, 10);

    try {
      fs.copyFileSync(`./data/data.json`, `./data/data_bu_${bu}.json`,fs.constants.COPYFILE_EXCL);
      reply = reply + `\ndata backed-up to data_bu_${bu}.json.`;
    }
    catch (err) {
      reply = reply + '\ndata not backed-up because a backup for today has already been made.'
    }

    try {
      fs.writeFileSync('./data/data.json', JSON.stringify(data, null, 2), 'utf-8');
      reply = reply + `\ndata saved to data.json`;

      log.send(`${message.author} saved changes permanently`).catch(console.log);

      this.setup();
    }
    catch (e) {
      reply = reply + `\nsave of data to data.json failed`;
    }

    if (reply) {
      message.channel.send(reply).catch(console.log);
    }
  }
  else if (command === 'revert') {
    this.setup();

    log.send(`${message.author} reverted to the previously saved data`).catch(console.log);
  }
  else if (command === 'backups') {
    fs.readdirSync('./data/').forEach(file => {
      if (file.substring(0, 9) === 'data_bu_2') {
        const filex = file.split(/[_\.]+/)[2];
        //console.log(filex);
        reply = reply + '\n' + file.split(/[_\.]+/)[2];
      }
    });
    if (reply) {
      message.channel.send(reply).catch(console.log);
    }
  }
  else if (command === 'restore') {
    const now = new Date();

    const bu = now.toISOString().substring(0, 10);

    try {
      fs.copyFileSync(`./data/data.json`, `./data/data_bu_${bu}.json`,
        fs.constants.COPYFILE_EXCL);
      reply = reply + `\ndata backed-up to data_bu_${bu}.json.`;
    }
    catch (err) {
      reply = reply + '\ndata not backed-up because a backup for today has already been made.'
    }

    try {
      var fileContent = fs.readFileSync(`./data/data_bu_${list}.json`);
      data = JSON.parse(fileContent);

      reply = reply + `\ndata restored from data_bu_${list}.json.`;

      log.send(`${message.author} restored from the ${list} backup`).catch(console.log);
    }
    catch (err) {
      reply = reply + `\ndata not restored from backup ${list}. Maybe it doesn't exist?`;
      console.log(err);
    }

    if (reply) {
      message.channel.send(reply).catch(console.log);
    }
  }
  else {
    message.reply(`unknown command '${command}'`).catch(err => console.log(err));
  }
}
