
const config = require('../config.json');

//console.log(config);

const fs = require('node:fs');
const path = require('node:path');

const filePath = path.join(__dirname, '..', 'data', 'serverobjects.json');
const rawData = fs.readFileSync(filePath, 'utf8');
const serverObjects = JSON.parse(rawData);

//console.log(serverObjects);

newRoles = {};

for (const [key, id] of Object.entries(config.ids.roles)) {
  //console.log(`${key}: ${id}`);

  //console.log(serverObjects[id]);

  newRoles[key] = id;

  if (!serverObjects[id].keys.includes(serverObjects[id].newvar)) {
    newRoles[serverObjects[id].newvar] = id;
  }
}

//console.log(newRoles);

newChannels = {};

for (const [key, id] of Object.entries(config.ids.channels)) {
  //console.log(`${key}: ${id}`);

  //console.log(serverObjects[id]);

  newChannels[key] = id;

  if (!serverObjects[id].keys.includes(serverObjects[id].newvar)) {
    newChannels[serverObjects[id].newvar] = id;
  }
}

//console.log(newChannels);

newConfig = {};

newConfig.token = config.token;
newConfig.testtoken = config.testtoken;
newConfig.ids = {};
newConfig.ids.guildid = config.ids.guildid;
newConfig.ids.gayMenMeditating = config.ids.gayMenMeditating;
newConfig.ids.members = config.ids.members;
newConfig.ids.roles = newRoles;
newConfig.ids.channels = newChannels;

console.log(JSON.stringify(newConfig, null, 2));
