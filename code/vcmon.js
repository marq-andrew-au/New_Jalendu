
let { version } = require('../environment.json');

let { ids } = require('../config.json');

const { EmbedBuilder } = require('discord.js');

//const Database = require("@replit/database");

//const db = new Database();

const db = require('../code/text_database.js');

const fs = require('fs');

//const table = require('text-table');

//const { table } = require('table');

const format = require('format-duration');

const memberdb = require('../code/memberdb.js');

const messages = require('../data/messages.json');


module.exports.vcmon_sessions = {};
module.exports.vcmon_usage = {};
module.exports.vcmon_log = {};


function reviver(key, value) {
  if (typeof value === "string" && (key.includes('time') || key.includes('start') || key.includes('end'))) {
    return new Date(value);
  }
  return value;
}


function cutString(str, maxLength = 15) {
  // Create a segmenter that breaks text into visual characters (grapheme clusters)
  const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
  const segments = Array.from(segmenter.segment(str));

  // Extract the first 'maxLength' visual characters and join them
  const truncated = segments.slice(0, maxLength).map(s => s.segment).join('');

  return truncated;
}


module.exports.init = function() {

  db.get('vcmon_usage')
    .then(value => {
      console.log(`Loading vcmon_usage.`);
      this.vcmon_usage = JSON.parse(value, reviver);
    })
    .catch(err => { console.log(err) });

  db.get('vcmon_sessions')
    .then(value => {
      console.log(`Loading vcmon_sessions.`);
      this.vcmon_sessions = JSON.parse(value, reviver);
    })
    .catch(err => { console.log(err) });

  db.get('vcmon_log')
    .then(value => {
      console.log(`Loading vcmon_log.`);
      this.vcmon_log = JSON.parse(value, reviver);
    })
    .catch(err => { console.log(err) });
}


module.exports.commands = function(message) {
  if (message.content === '.vcmon dump') {
    fs.writeFileSync('./data/vcmon_usage.json', JSON.stringify(this.vcmon_usage, null, 2), 'utf-8');

    fs.writeFileSync('./data/vcmon_sessions.json', JSON.stringify(this.vcmon_sessions, null, 2), 'utf-8');
  }
  else if (message.content === '.vcmon summary') {
    console.log(this.summary(message.client));
  }
  else if (message.content === '.vcmon reset sessions') {
    this.vcmon_sessions = new Object();

    db.set('vcmon_sessions', JSON.stringify(this.vcmon_sessions))
      .then(() => { })
      .catch(err => { console.log(err) });
  }
  else if (message.content === '.vcmon reset usage') {
    this.vcmon_usage = new Object();

    db.set('vcmon_usage', JSON.stringify(this.vcmon_usage))
      .then(() => { })
      .catch(err => { console.log(err) });
  }
}


module.exports.summary = function(client) {

  const date = new Date();

  let summary = [];

  for (let i = 0; i < 48; i++) {
    summary[i] = new Object();
    summary[i].UTC = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, i * 30, 0, 0));
  }

  var name;

  for (const [channelId, vc] of Object.entries(this.vcmon_usage)) {

    name = (vc.name || channelId);

    for (let i = 0; i < 48; i++) {
      summary[i][name] = 0;
    }

    for (const [id, duration] of Object.entries(vc)) {
      let time = new Date(id);
      if (id !== 'name') {
        if (time < Date.now() - 14 * 24 * 60 * 60 * 1000) {
          delete vc[id];
        }
        else {
          index = Math.floor(time.getUTCHours() * 2) + (time.getUTCMinutes() === 30);

          summary[index][name] = (summary[index][name] || 0) + (duration || 0);
        }
      }
    }
  }

  return summary;
}


module.exports.calendar = function() {
  var array = this.summary();

  //console.log(array);

  var html = '<!DOCTYPE html>\n<html>\n<head>\n';

  html = html + '<style>\n' + fs.readFileSync(`./public/css/css.css`) + '</style>\n';

  html = html + '<script type="text/javascript">\n' + fs.readFileSync(`./public/js/js.js`) + '</script>\n';

  html = html + '</head>\n<body onload="onload();">\n';

  html = html + '<div class="header"><img class="logo" src="images/logo.jpg" alt="logo">\n';

  html = html + '<h1>G+MM Discord - Practice Times</h1></div>\n';

  var head = '', cols = 1;

  for (const [id, data] of Object.entries(array[0])) {
    if (!id.includes('test')) {
      head = head + `<th style="width:10%">${id.replace(/-/g, '<br>')}</th>`;
      if (id === 'UTC') {
        head = head + `<th style="width:20%">Local<br>Time</th>`;
      }
      cols = cols + 1;
    }
  }

  html = html + '<div>\n<table class="j-table">\n';

  html = html + `<tfoot><tr><td colspan="${cols}">Rolling 14 days activity in the vc rooms. Numbers are the total minutes in each half-hour period.</td></tr></tfoot>\n`;

  html = html + `<thead>\n<tr>\n${head}\n</tr>\n</thead>\n`;


  html = html + `<tbody >\n`;

  for (var i = 0; i < array.length; i++) {
    html = html + `<tr>`;
    for (const [id, data] of Object.entries(array[i])) {
      if (!id.includes('test')) {
        if (id === 'UTC') {
          let hhmmss = ("0" + data.getUTCHours()).slice(-2) + ":" + ("0" + data.getUTCMinutes()).slice(-2);

          html = html + `<td><div class="iso" hidden>${data.toISOString()}</div><div>${hhmmss}</div></td>`;
          html = html + `<td><div class="local"></div></td > `;
        }
        else {
          html = html + `<td> ${Math.round(data / (1000 * 60))}</td>`;
        }
      }
    }
    html = html + `</tr>\n`;
  }
  html = html + '</tbody>\n</table>\n<div>\n</body>\n<html>';

  return html;
}


module.exports.usagecount = function(client, channelId, start, end, duration) {

  if (duration < 5 * 60 * 1000) {
    //return;
  }

  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  const channel = guild.channels.cache.get(channelId);

  let vc, mins, oehr, bohr, stime, etime;

  if (!this.vcmon_usage[channelId]) {
    vc = new Object();
  }
  else {
    vc = this.vcmon_usage[channelId];
  }

  vc.name = channel.name;

  if (start.getUTCMinutes() < 30) {
    mins = 0;
  }
  else {
    mins = 30
  }

  stime = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate(), start.getUTCHours(), start.getUTCMinutes(), start.getUTCSeconds(), start.getUTCMilliseconds()));

  do {
    if (mins === 0) {
      bohr = new Date(Date.UTC(stime.getUTCFullYear(), stime.getUTCMonth(), stime.getUTCDate(), stime.getUTCHours(), 0, 0, 0));
      eohr = new Date(Date.UTC(stime.getUTCFullYear(), stime.getUTCMonth(), stime.getUTCDate(), stime.getUTCHours(), 29, 59, 999));
      mins = 30;
    }
    else {
      bohr = new Date(Date.UTC(stime.getUTCFullYear(), stime.getUTCMonth(), stime.getUTCDate(), stime.getUTCHours(), 30, 0, 0));
      eohr = new Date(Date.UTC(stime.getUTCFullYear(), stime.getUTCMonth(), stime.getUTCDate(), stime.getUTCHours() + 1, 0, 0, 0));
      mins = 0;
    }

    etime = new Date(Math.min(Number(end), Number(eohr)));

    split = Number(etime) - Number(stime);

    vc[bohr.toISOString()] = (vc[bohr.toISOString()] || 0) + split;

    stime = new Date(Number(etime) + 1);

  } while (etime < end);

  this.vcmon_usage[channelId] = vc;

  //console.log(this.vcmon_usage);

  db.set('vcmon_usage', JSON.stringify(this.vcmon_usage))
    .then(() => { })
    .catch(err => { console.log(err) });
}

module.exports.sitting_times = function(client, member) {
  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  //const sitting_times = client.channels.cache.get('834018953834922005');
  const sitting_times = client.channels.cache.get(ids.channels.test_landingZone);
}


module.exports.log = function(client, member) {

  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  let logs;

  if(version === "prod"){
    logs = client.channels.cache.get(ids.channels.videoChannelLogging);
  }
  else {
    logs = client.channels.cache.get(ids.channels.test_systemMessages);
  }

  const channel = guild.channels.cache.get(member.channelId);

  if (channel.members.size === 0) {

    if (!this.vcmon_sessions[member.channelId]) {
      console.log('vcmon error sessions end but no sessions');
      return;
    }

    let init = true;
    let title = '';
    const rows = new Array();

    for (const [id, session] of Object.entries(this.vcmon_sessions[member.channelId])) {

      if (init) {
        title = 'Session in ' + channel.name + ' has ended.\n';

        const cols = new Array();

        cols[0] = 'Member';
        cols[1] = 'Joined';
        cols[2] = 'Duration';
        cols[3] = 'Camera';
        cols[4] = '';

        rows.push(cols);
        init = false;
      }

      mem = guild.members.cache.get(id);

      const cols = new Array();
      cols[0] = session.username.slice(0, 12);
      //cols[1] = session.start.toLocaleTimeString('en-US', { hour12: false });

      let joinUnix = Math.floor(new Date(session.start).getTime() / 1000);
      cols[1] = `<t:${joinUnix}:t>`;

      try {
        cols[2] = format(session.duration);
      }
      catch (err) {
        cols[2] = '0';
      }

      const camRatio = session.duration > 0 ? (session.selfVideo_duration / session.duration) : 0;
      cols[3] = camRatio.toLocaleString(undefined, {
        style: 'percent',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      });

      cols[4] = '';

      if (session?.warned ?? false) {
        cols[4] = '⚠️';
      }

      if (session?.removed ?? false) {
        cols[4] = '🚪';
      }

      if (session?.timeout ?? false) {
        cols[4] = '⏱️';
      }

      rows.push(cols);

      const meditation = [ids.channels.meditationRoom, ids.channels.nudeMeditationRoom];
      const yoga = [ids.channels.yogaRoom, ids.channels.nudeYogaRoom, ids.channels.yogaDemonstrationRoom];

      if (session.selfVideo_duration / 1000 > 300){
        if (meditation.includes(channel.id)) {
          memberdb.activity(client,mem,'meditation');
        }
        else if (yoga.includes(channel.id)) {
          memberdb.activity(client,mem,'yoga');
        }
      }

      memberdb.activity(client,mem,'allvc');
    }

    if (!init) {

      const lines = rows.slice(1).map(cols => {
        const status = cols[4] ? ` ${cols[4]}` : '';
        //const shortJoined = cols[1].slice(0, 5);
        const shortJoined = cols[1];
        //return `**${cols[0]}**${status} — \`${shortJoined}\` • \`${cols[2]}\` • 📹 \`${cols[3]}\``;
        return `**${cols[0]}**${status} — ${shortJoined} • \`${cols[2]}\` • 📹 \`${cols[3]}\``;
      });

      const embed = new EmbedBuilder()
        .setTitle(`Session in ${channel.name} has ended`)
        .setColor('Random')
        .setDescription(lines.join('\n').slice(0, 4096))
        .setFooter({ text: `Joined • Duration • Camera | ${rows.length - 1} member(s)` })
        .setTimestamp();

      if (member.channel?.parentId !== ids.channels.adultTempChannels) {
        logs?.send({ embeds: [embed] }).catch(err => console.log(err));
      }
    }

    this.vcmon_sessions[member.channelId] = {};

    delete this.vcmon_sessions[member.channelId];
  }
}


module.exports.session_start = function(client, member) {
  //console.log('vcmon update - session_start');
  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  const mem = guild.members.cache.get(member.id);

  const sitting_times = client.channels.cache.get(ids.channels.sittingTimesNotifications);

  const channel = guild.channels.cache.get(member.channelId);

  let vc;

  if (!this.vcmon_sessions[member.channelId]) {
    vc = new Object();
  }
  else {
    vc = this.vcmon_sessions[member.channelId];
  }

  let session;

  if (!vc[member.id]) {
    session = new Object();
    const user = client.users.cache.get(member.id);

    session.username = member.id;

    if (user) {
      session.username = user.username;
    }

    if (mem) {
      session.username = mem.displayName;
    }

    if(!session.start){
      session.start = new Date();
    }

    if(!session.rejoin){
      session.rejoin = new Date();
    }

    session.end = null;

    session.selfVideo = member.selfVideo;
    session.streaming = member.streaming;
    session.wasStreaming = member.streaming;

    if (member.selfVideo) {
      if(!session.selfVideo_on){
        session.selfVideo_on = session.start;
      }
    }
    else {
      session.selfVideo_on = null;
    }

    session.selfVideo_off = null;

    session.duration = 0;
    session.selfVideo_duration = 0;
    session.warned = false;
    session.removed = false;

    vc[member.id] = session;

    this.vcmon_sessions[member.channelId] = vc;
  }
  else {
    this.session_change(client, member);
  }
  //console.log(this.vcmon_sessions);
}


module.exports.session_change = function(client, member) {
  //console.log('vcmon update - session_change');
  if (!this.vcmon_sessions[member.channelId]) {
    console.log('vcmon unexpected session_change but no session');
    this.session_start(client, member);
    return;
  }

  let vc = this.vcmon_sessions[member.channelId];

  if (!vc[member.id]) {
    console.log('vcmon unexpected session_change but no session');
    this.session_start(client, member);
    return;
  }

  let session = vc[member.id];

  if(!session.rejoin){
    session.rejoin = new Date();
  }

  if (!session.selfVideo && member.selfVideo) {
    session.selfVideo_on = new Date();
  }
  else if (session.selfVideo && !member.selfVideo) {
    session.selfVideo_off = new Date();
    session.selfVideo_duration = session.selfVideo_duration + (session.selfVideo_off - session.selfVideo_on);
  }

  session.selfVideo = member.selfVideo;
  session.streaming = member.streaming;
  if(member.streaming){
    session.wasStreaming = true;
  }
  else if(member.selfVideo){
    session.wasStreaming = false;
  }

  vc[member.id] = session;

  this.vcmon_sessions[member.channelId] = vc;

  //console.log(this.vcmon_sessions);
}


module.exports.session_end = function(client, member) {
  //console.log('vcmon update - session_end');
  if (!this.vcmon_sessions[member.channelId]) {
    console.log('vcmon unexpected session_end but no session');
    return;
  }

  let vc = this.vcmon_sessions[member.channelId];

  if (!vc[member.id]) {
    console.log('vcmon unexpected session_change but no session');
    return;
  }

  let session = vc[member.id];

  if (session.selfVideo) {
    session.selfVideo_off = new Date();
    session.selfVideo_duration = session.selfVideo_duration + (session.selfVideo_off - session.selfVideo_on);
  }

  session.selfVideo = false;
  session.streaming = false;

  session.rejoin = null;

  session.end = new Date();

  session.duration = session.duration + (session.end - session.start);

  vc[member.id] = session;

  this.vcmon_sessions[member.channelId] = vc;

  //console.log(JSON.stringify(this.vcmon_sessions,null,2));

  this.log(client, member);

  if(member.channelId === ids.channels.cinema && member.id === ids.members.antinous) {
    console.log(`${session.username}} in ${member.channel.name} not counted in usage.`)
  }
  else if (member.channel.parentId === ids.channels.adultTempChannels){
    console.log(`${member.channel.name} not counted in usage.`);
  }
  else {
    this.usagecount(client, member.channelId, session.start, session.end, session.selfVideo_duration);
  }
}


module.exports.update = function(client, oldmember, newmember) {
  //console.log('vcmon update');
  //console.log(this.vcmon_sessions);
  if (newmember.channelId) {
    if (oldmember.channelId) {
      if (newmember.channelId === oldmember.channelId) {
        this.session_change(client, newmember);
      }
      else {
        this.session_end(client, oldmember);
        this.session_start(client, newmember);
      }
    }
    else {
      this.session_start(client, newmember);
    }
  }
  else {
    this.session_end(client, oldmember);
  }

  db.set('vcmon_sessions', JSON.stringify(this.vcmon_sessions))
    .then(() => { })
    .catch(err => { console.log(err) });

  db.set('vcmon_log', JSON.stringify(this.vcmon_log))
    .then(() => { })
    .catch(err => { console.log(err) });

}


module.exports.check_camera_on = function(client) {
  const guild = client.guilds.cache.get(ids.gayMenMeditating);

  let logs;

  if(version === "prod"){
    logs = client.channels.cache.get(ids.channels.videoChannelLogging);
  }
  else {
    logs = client.channels.cache.get(ids.channels.test_systemMessages);
  }

  const channels = [ids.channels.meditationRoom,ids.channels.nudeMeditationRoom,ids.channels.otherRoom,ids.channels.yogaRoom,ids.channels.nudeYogaRoom,ids.channels.test];

  for(channelId in this.vcmon_sessions){
    if(channels.includes(channelId)){
      channel = guild.channels.cache.get(channelId);
      for(memberId in this.vcmon_sessions[channelId]){
        if(!this.vcmon_sessions[channelId][memberId].rejoin){
          this.vcmon_sessions[channelId][memberId].rejoin = new Date();
        }
        joinelapsed = (new Date() - new Date(this.vcmon_sessions[channelId][memberId].rejoin)) / (1000);
        member = guild.members.cache.get(memberId);
        if(member.voice.channel && !member.voice.selfVideo && joinelapsed > 30){
          if(!this.vcmon_sessions[channelId][memberId].warned){
            this.vcmon_sessions[channelId][memberId].warned = true;
            channel.send(`<@${memberId}> please turn your camera on. The server <#${ids.channels.etiquette}> requires it in this channel.`).catch(err => { console.log(err) });
          }
          else if(!this.vcmon_sessions[channelId][memberId].removed){
            member.voice.disconnect(`Camera is required to be turned on in ${channel.name}.`).catch(err => { console.log(err) });
            logs?.send(`<@${memberId}> was removed from <#${channelId}> because they didn't have their camera on.`).catch(err => { console.log(err) });
            this.vcmon_sessions[channelId][memberId].removed = true;
            this.vcmon_sessions[channelId][memberId].rejoin = null;
          }
          else {
            member.timeout(10 * 60 * 1000,`Camera is required to be turned on in ${channel.name}.`).catch(err => { console.log(err) });
            logs?.send(`<@${memberId}> was timed out because they didn't have their camera on in <#${channelId}>.`).catch(err => { console.log(err) });
            this.vcmon_sessions[channelId][memberId].timeout = true;
            this.vcmon_sessions[channelId][memberId].rejoin = null;
          }
        }
      }
    }


    const streamers = [ids.channels.cinema];

    for(channelId in this.vcmon_sessions){
      if(streamers.includes(channelId)){
        for(memberId in this.vcmon_sessions[channelId]){
          member = guild.members.cache.get(memberId);

          if (member.voice.channel && member.voice.streaming){
            this.vcmon_sessions[channelId][memberId].wasStreaming = true;
          }

          if(member.voice.channel && this.vcmon_sessions[channelId][memberId].wasStreaming &&
            !member.voice.streaming && !member.voice.selfVideo){
            member.voice.disconnect(`Removed after stopped streaming in case you went to sleep.`).catch(err => { console.log(err) });
          }
        }
      }
    }
  }
}


module.exports.ping = function(client, oldState, newState) {
  if (newState.channelId && newState.channelId !== oldState.channelId) {

    let sitting_times;

    if(version === "prod"){
      sitting_times = client.channels.cache.get(ids.channels.sittingTimesNotifications);
    }
    else {
      sitting_times = client.channels.cache.get(ids.channels.test_systemMessages);
    }

    let pingrole = '';

    //hangout-room
    if(newState.channelId === ids.channels.hangoutRoom){
      pingrole = pingrole + `<@&${ids.roles.pingHangoutRoom}>`;
    }
    //meditation-room
    else if(newState.channelId === ids.channels.meditationRoom){
      pingrole = pingrole + `<@&${ids.roles.pingMeditationRoom}>`;
    }
    //yoga-room
    else if(newState.channelId === ids.channels.yogaRoom){
      pingrole = pingrole + `<@&${ids.roles.pingYogaRoom}>`;
    }
    //yoga-demonstration-room
    else if(newState.channelId === ids.channels.yogaDemonstrationRoom){
      pingrole = pingrole + `<@&${ids.roles.pingYogaDemonstrationRoom}>`;
    }
    //scheduled-room
    else if(newState.channelId === ids.channels.scheduledRoom){
      pingrole = pingrole + `<@&${ids.roles.pingScheduledRoom}>`;
    }
    //nude-meditation-rooms
    else if(newState.channelId === ids.channels.nudeMeditationRoom){
      pingrole = pingrole + `<@&${ids.roles.pingNudeMeditationRoom}>`;
    }
    //nude-yoga-rooms
    else if(newState.channelId === ids.channels.nudeYogaRoom){
      pingrole = pingrole + `<@&${ids.roles.pingNudeYogaRoom}>`;
    }
    //other-room
    else if(newState.channelId === ids.channels.otherRoom){
      pingrole = pingrole + `<@&${ids.roles.pingOtherRoom}>`;
    }
    //self-expression-room
    else if(newState.channelId === ids.channels.selfExpressionRoom){
      pingrole = pingrole + `<@&${ids.roles.pingSelfExpressionRoom}>`;
    }
    //cinema
    else if(newState.channelId === ids.channels.cinema){
      pingrole = pingrole + `<@&${ids.roles.pingCinema}>`;
    }

    if (newState.member.roles.cache.has(ids.roles.privateRoomJoins)) {
      console.log(`${newState.member.displayName} has private room entry.`);
    }
    else if (newState.channelId === ids.channels.makeYourOwn){
      console.log(`${newState.member.displayName} entered ${newState.channel.name} - no ping.`);
    }
    else {
      sitting_times.send(`${newState.member.displayName} has joined the ${newState.channel.name} ${pingrole}`).catch(err => { console.log(err) });
    }
  }
}


// module.exports.ga = function(req, query) {
//   html = '<html>';
//   html = html + '  <head>';
//   html = html + '    <script src="/scripts/ga.js"></script>';
//   html = html + '</head>\n';
//     html = html + '<body onLoad="init()">';
//
//   html = html + '<form method="post" action="/ga" id="dataform">';
//   html = html + `<input type="hidden" name="id" value="${query.id}"/>`;
//   html = html + `<input type="hidden" name="tag" value="${query.tag}"/>`;
//   html = html + `<input type="hidden" name="ip" value="${req.headers['x-forwarded-for']}"/>`;
//   html = html + `<input type="hidden" name="agent" value="${req.headers['user-agent']}"/>`;
//   html = html + `<input type="hidden" name="localtime" value=""/>`;
//   html = html + `<input type="hidden" name="servertime" value="${new Date()}"/>`;
//   html = html + `<input type="hidden" name="lat" value=""/>`;
//   html = html + `<input type="hidden" name="long" value=""/>`;
//   html = html + '</form>';
//
//   html = html + '<img src="/images/lgbtantifa.png" width="80" height="80">';
//   html = html + '<br><code>Violation detected and logged: [homophobic abuse]</code>';
//   html = html + '<br><code>Platform: DISCORD - undefined - undefined</code>';
//   html = html + `<br><code>Platform User ID: ${query.id} ${query.tag}</code>`;
//   html = html + `<br><code>User's local IP address: ${req.headers['x-forwarded-for']}</code>`;
//   html = html + `<br><code>At user's local time: <span id="time"></span></code>`;
//   html = html + `<br><code>Location tracking: active - logging</code>`;
//   html = html + `<br><code>Location source: client [${req.headers['user-agent']}]</code>`;
//   html = html + `<br><code>Database: GAE35 (public lgbtqi+ (gay) antifa elephant #35)</code>`;
//   html = html + `<br><code>Table: smhab.smhab_rawdata_violator_geolocate</code>`;
//   html = html + `<br><code>[<span id="recs"></span> record(s) inserted]</code>`;
//
//   html = html + '</body></html>';
//
//   return html;
// }


// Adjust timings to match your server rules (in milliseconds)
const VCCONFIG = {
  CHECK_INTERVAL_MS: 10_000,         // Check every 10 seconds
  WARN_AFTER_MS: 30_000,             // Warn after 30 seconds without camera
  DISCONNECT_AFTER_MS: 60_000,       // Disconnect after 60 seconds without camera after warning
  REJOIN_WINDOW_MS: 10 * 60_000,     // Remember disconnect for 10 minutes
  REJOIN_GRACE_MS: 15_000,           // 15s grace on rejoin to click the camera button
  TIMEOUT_DURATION_MS: 20 * 60_000,  // 20-minute timeout for repeat rejoin without camera
};

// Map<userId, { joinedAt: number, warned: boolean, channelId: string }>
const activeViolators = new Map();

// Map<userId, number> (timestamp when they were last disconnected for no-camera)
const recentDisconnects = new Map();

/**
 * Helper: returns true if the channel requires cameras.
 * Customize this to match how you mark camera-required rooms (by ID list, category, or channel name).
 */

 const CAMERA_CHANNELS = new Set(
   [
     ids.channels.meditationRoom,
     ids.channels.nudeMeditationRoom,
     ids.channels.otherRoom,
     ids.channels.yogaRoom,
     ids.channels.nudeYogaRoom,
     ids.channels.test,
   ].filter(Boolean)
 );

 function isCameraRequiredChannel(channel) {
   return Boolean(channel && CAMERA_CHANNELS.has(channel.id));
 }

/**
 * Helper: returns true if the member should be exempt (bots, moderators, etc.)
 */
function isExempt(member) {
  if (!member || member.user.bot) return true;
  if (ids.roles?.moderator && member.roles.cache.has(ids.roles.moderator)) return true;
  return false;
}

/**
 * Runs a single sweep across all camera-required voice channels in the guild.
 */
 async function sweepVoiceChannels(guild) {
   const now = Date.now();

   let logs;

   if(version === "prod"){
     logs = guild.channels.cache.get(ids.channels.videoChannelLogging);
   }
   else {
     logs = guild.channels.cache.get(ids.channels.test_systemMessages);
   }

   // Clean up expired rejoin-offense records
   for (const [userId, disconnectedAt] of recentDisconnects.entries()) {
     if (now - disconnectedAt > VCCONFIG.REJOIN_WINDOW_MS) {
       recentDisconnects.delete(userId);
     }
   }

   const currentlyTrackedIds = new Set();

   for (const [, channel] of guild.channels.cache) {
     if (!channel.isVoiceBased() || !isCameraRequiredChannel(channel)) continue;

     for (const [memberId, member] of channel.members) {
       if (isExempt(member)) continue;

       this.vcmon_sessions ??= {};
       this.vcmon_sessions[channel.id] ??= {};
       this.vcmon_sessions[channel.id][memberId] ??= {};
       this.vcmon_sessions[channel.id][memberId].warned ??= false;
       this.vcmon_sessions[channel.id][memberId].removed ??= false;
       this.vcmon_sessions[channel.id][memberId].timeout ??= false;

       const hasCameraOn = Boolean(member.voice.selfVideo);

       // Member turned camera on -> clear any active warning/timer
       if (hasCameraOn) {
         activeViolators.delete(memberId);
         continue;
       }

       currentlyTrackedIds.add(memberId);

       // Initialize tracking when first spotted without camera
       if (!activeViolators.has(memberId)) {
         activeViolators.set(memberId, {
           joinedAt: now,
           warned: false,
           channelId: channel.id,
         });
       }

       const record = activeViolators.get(memberId);
       record.channelId = channel.id;
       const elapsed = now - record.joinedAt;

       // --- CASE A: Repeat offender who rejoined within 10 minutes without camera ---
       const lastDisconnect = recentDisconnects.get(memberId);
       if (lastDisconnect && now - lastDisconnect <= VCCONFIG.REJOIN_WINDOW_MS) {
         if (elapsed >= VCCONFIG.REJOIN_GRACE_MS) {
           activeViolators.delete(memberId);
           recentDisconnects.delete(memberId);

           if (module.exports.vcmon_sessions?.[channel.id]?.[memberId]) {
             module.exports.vcmon_sessions[channel.id][memberId].removed = true;
           }

           await member.voice.disconnect('Rejoined camera-required channel without camera').catch(console.log);

           // Apply timeout if the bot has ModerateMembers permission and member is moderatable
           if (member.moderatable) {
             if (module.exports.vcmon_sessions?.[channel.id]?.[memberId]) {
               module.exports.vcmon_sessions[channel.id][memberId].timeout = true;
             }
             await member
             .timeout(VCCONFIG.TIMEOUT_DURATION_MS, 'Repeatedly joined camera-required voice room without camera')
             .catch(console.log);
           }

           await logs?.send(`<@${memberId}> was timed-out (camera-required).`).catch(console.log);

           console.log(`[cameraGuard] Timed out ${member.user.tag} for rejoining ${channel.name} without camera.`);
         }
         continue;
       }

       // --- CASE B: Past final deadline -> Disconnect ---
       if (elapsed >= VCCONFIG.DISCONNECT_AFTER_MS) {
         activeViolators.delete(memberId);
         recentDisconnects.set(memberId, now);

         if (module.exports.vcmon_sessions?.[channel.id]?.[memberId]) {
           module.exports.vcmon_sessions[channel.id][memberId].removed = true;
         }

         await member.voice.disconnect('Camera required in this voice channel').catch(console.log);

         await logs?.send(`<@${memberId}> was disconnected from ${channel.name} (camera-required).`).catch(console.log);

         console.log(`[cameraGuard] Disconnected ${member.user.tag} from ${channel.name} (no camera).`);
         continue;
       }

       // --- CASE C: Past warning threshold -> Send Warning ---
       if (elapsed >= VCCONFIG.WARN_AFTER_MS && !record.warned) {
         record.warned = true;
         const secondsLeft = Math.ceil((VCCONFIG.DISCONNECT_AFTER_MS - elapsed) / 1000);

         if (module.exports.vcmon_sessions?.[channel.id]?.[memberId]) {
           module.exports.vcmon_sessions[channel.id][memberId].warned = true;
         }

         // Send warning in the voice channel's built-in text chat (fallback to DM if needed)

         const warningText =
         `<@${memberId}> please turn your camera on. The server <#${ids.channels.etiquette}> requires it in this channel. You will be disconnected in ~${secondsLeft} seconds.`;

         try {
           await channel.send(warningText);
         } catch {
           await member.send(warningText).catch(() => {});
         }

         memberdb.memberdb[member.id] ??= {};
         memberdb.memberdb[member.id].cameraWarning ??= false;

         if (!memberdb.memberdb[member.id].cameraWarning){
           member.send(messages.cameraWarning.content).catch(console.log);
           memberdb.memberdb[member.id].cameraWarning = true;
           await memberdb.save();
         }

         console.log(`[cameraGuard] Warned ${member.user.tag} in ${channel.name}.`);
       }
     }
   }

   // Remove anyone from activeViolators who left the voice channel on their own
   for (const trackedId of activeViolators.keys()) {
     if (!currentlyTrackedIds.has(trackedId)) {
       activeViolators.delete(trackedId);
     }
   }
 }

 /**
 * Starts the continuous background monitor. Call once inside ClientReady.
 */
 module.exports.startCameraGuard = function(client, guildId) {
   const guild = client.guilds.cache.get(guildId);
   if (!guild) {
     console.error('[cameraGuard] Guild not found:', guildId);
     return;
   }

   console.log('[cameraGuard] Started continuous camera monitor.');
   setInterval(() => {
     sweepVoiceChannels(guild).catch((err) => console.error('[cameraGuard] Sweep error:', err));
   }, VCCONFIG.CHECK_INTERVAL_MS);
 }
