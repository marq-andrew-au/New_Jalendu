
const config = require('../config.json');

const { Client, GatewayIntentBits, Events } = require('discord.js');

const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');

const path = require('node:path');

const filePath = path.join(__dirname, '..', 'data', 'serverobjects.json');

mkdirSync(path.dirname(filePath), { recursive: true });


const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

function getConfigName(targetId) {
  if (config.ids.guildid === targetId) return 'guildid';

  for (const category of Object.values(config.ids)) {
    if (typeof category === 'object' && category !== null) {
      const entry = Object.entries(category).find(([key, id]) => id === targetId);
      if (entry) return entry[0]; // Returns e.g. 'landingzone' or 'verifiedRole'
    }
  }

  return null;
}


const RESERVED_WORDS = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default',
  'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally',
  'for', 'function', 'if', 'implements', 'import', 'in', 'instanceof',
  'interface', 'let', 'new', 'null', 'package', 'private', 'protected',
  'public', 'return', 'static', 'super', 'switch', 'this', 'throw', 'true',
  'try', 'typeof', 'var', 'void', 'while', 'with', 'yield'
]);

function toLegalCamelCase(str) {
  let result = str
    // 1. Replace any non-alphanumeric characters (dashes, spaces, symbols) with a space
    .replace(/[^a-zA-Z0-9_$]+/g, ' ')
    // 2. Trim leading and trailing spaces
    .trim()
    // 3. Lowercase the entire string first to normalize shouting case (e.g., "USER-NAME")
    .toLowerCase()
    // 4. Capitalize any character immediately following one or more spaces
    .replace(/\s+(.)/g, (_, char) => char.toUpperCase());

  // 5. Fallback if the string contained no valid characters
  if (!result) return '_';

  // 6. Prefix with '_' if it starts with a digit (illegal in JS) or is a reserved keyword
  if (/^[0-9]/.test(result) || RESERVED_WORDS.has(result)) {
    result = `_${result}`;
  }

  return result;
}


client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);

  try {
    const guild = await readyClient.guilds.fetch(config.ids.guildid);

    const serverobjects = {};

    const matchingKeys = Object.entries(config.ids)
      .filter(([key, id]) => id === guild.id)
      .map(([key]) => key);

    serverobjects[guild.id] = {};
    serverobjects[guild.id].name = guild.name;
    serverobjects[guild.id].type = 'guild';
    serverobjects[guild.id].keys = matchingKeys;
    serverobjects[guild.id].configKey = getConfigName(guild.id);
    serverobjects[guild.id].path = `ids.${getConfigName(guild.id)}`;
    serverobjects[guild.id].newvar = toLegalCamelCase(guild.name);
    serverobjects[guild.id].newpath = 'ids.' + serverobjects[guild.id].newvar;


    const roles = await guild.roles.fetch();
    roles.forEach(role => {
      if (!role) return;
      if (role.id === guild.id) return;

      const matchingKeys = Object.entries(config.ids.roles)
        .filter(([key, id]) => id === role.id)
        .map(([key]) => key);

      serverobjects[role.id] = {};
      serverobjects[role.id].name = role.name;
      serverobjects[role.id].type = 'role';
      serverobjects[role.id].keys = matchingKeys;
      serverobjects[role.id].configKey = getConfigName(role.id);
      serverobjects[role.id].path = `ids.roles.${serverobjects[role.id].configKey}`;
      serverobjects[role.id].newvar = toLegalCamelCase(role.name);
      serverobjects[role.id].newpath = 'ids.roles.' + serverobjects[role.id].newvar;
    });

    const channels = await guild.channels.fetch();
    channels.forEach(channel => {
      if (!channel) return;

      const matchingKeys = Object.entries(config.ids.channels)
        .filter(([key, id]) => id === channel.id)
        .map(([key]) => key);

      serverobjects[channel.id] = {};
      serverobjects[channel.id].name = channel.name;
      serverobjects[channel.id].type = 'channel';
      serverobjects[channel.id].keys = matchingKeys;
      serverobjects[channel.id].configKey = getConfigName(channel.id);
      serverobjects[channel.id].path = `ids.channels.${serverobjects[channel.id].configKey}`;
      serverobjects[channel.id].newvar = toLegalCamelCase(channel.name);
      serverobjects[channel.id].newpath = 'ids.channels.' + serverobjects[channel.id].newvar;
    });

    console.log(serverobjects);

    writeFileSync(filePath, JSON.stringify(serverobjects, null, 2), 'utf8');

  } catch (error) {
    console.error('Error fetching guild or roles:', error);
  }
});

client.login(config.testtoken);
