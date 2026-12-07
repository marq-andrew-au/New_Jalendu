
const memberdb = require('../code/memberdb.js');

const fs = require('node:fs');

let version = 'prod';

memberdb.load(version);

const rawData = fs.readFileSync('./data/timeZones.json', 'utf8');
timeZones = JSON.parse(rawData);

for (const [i, tz] of timeZones.entries()) {


  if(memberdb.memberdb[tz.memberId]){
    memberdb.memberdb[tz.memberId].timeZone = tz.timeZone;
      console.log(memberdb.memberdb[tz.memberId]);
  }
}

memberdb.save();
