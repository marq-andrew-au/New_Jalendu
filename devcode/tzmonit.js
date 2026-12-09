
const memberdb = require('../code/memberdb.js');

const fs = require('node:fs');

let version = 'prod';

memberdb.load(version);

const zones = {};

let set = 0;
let total = 0;
notz = [];

for (const [id, member] of Object.entries(memberdb.memberdb)) {
  if (member.bot) continue;
  //if (!member.meditation && !member.yoga) continue;
  total = total + 1;
  if (!member?.timeZone){
    zones['not set'] = (zones['not set'] ?? 0) + 1;
    notz.push(id);
  }
  else {
    zones[member.timeZone] = (zones[member.timeZone] ?? 0) + 1;
    set = set + 1;
  }
}

console.log(zones);
console.log(set/total);

console.log(memberdb.memberdb[notz[0]]);
