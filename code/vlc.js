
let { version } = require('../environment.json');

let { vlcpw, ids } = require('../config.json');

const vlcurl = 'http://localhost:8080/requests/status.json';

const playlist = 'http://localhost:8080/requests/playlist.json';

const { Client, Events, GatewayIntentBits, EmbedBuilder } = require('discord.js');


module.exports.vlcCommand = async function(command = '', params = {}) {
  const url = new URL(vlcurl);
  if (command) url.searchParams.set('command', command);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const auth = Buffer.from(`:${vlcpw}`).toString('base64');

  const response = await fetch(url, {
    headers: { Authorization: `Basic ${auth}` },
  });

  if (!response.ok) {
    throw new Error(`VLC HTTP error: ${response.status}`);
  }

  return response.json();
}

module.exports.vlcPlaylist = async function() {
  const url = new URL(playlist);

  const auth = Buffer.from(`:${vlcpw}`).toString('base64');

  const response = await fetch(url, {
    headers: { Authorization: `Basic ${auth}` },
  });

  if (!response.ok) {
    throw new Error(`VLC HTTP error: ${response.status}`);
  }

  return response.json();
}


module.exports.message = async function(message) {
  if (message?.author?.bot) return;
  if (!message?.content) return;

  const prefix = '.vlc';
  const args = message.content.trim().split(/\s+/);
  const command = args.shift().toLowerCase();

  if (command !== prefix) return;

  if (process.platform !== 'darwin') {
    await message.reply('🎬 VLC integration is only available when running locally on macOS.');
    return;
  }

  await message.reply(await this.commands(args));
}


function extractPlaylistItems(node, result = []) {
  if (node.type === 'leaf') {
    result.push({
      id: node.id,
      title: node.name
    });
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      extractPlaylistItems(child, result);
    }
  }

  return result;
}


// 2. Build one or more embeds safely under the 4,096-character description limit
function buildPlaylistEmbeds(playlistData) {
  const items = extractPlaylistItems(playlistData);

  if (items.length === 0) {
    return [
      new EmbedBuilder()
        .setColor('Random')
        .setTitle('VLC Playlist')
        .setDescription('No media items found.')
    ];
  }

  const MAX_DESC_LENGTH = 4096;
  const embeds = [];
  let currentLines = [];
  let currentLength = 0;

  for (const item of items) {
    const line = `\`${item.id}\` - ${item.title}`;
    // Account for the '\n' newline character between lines
    const addedLength = line.length + (currentLines.length > 0 ? 1 : 0);

    if (currentLength + addedLength > MAX_DESC_LENGTH) {
      embeds.push(
        new EmbedBuilder()
          .setColor('Random')
          .setDescription(currentLines.join('\n'))
      );
      currentLines = [line];
      currentLength = line.length;
    } else {
      currentLines.push(line);
      currentLength += addedLength;
    }
  }

  // Push any remaining lines into the final embed
  if (currentLines.length > 0) {
    embeds.push(
      new EmbedBuilder()
        .setColor('Random')
        .setDescription(currentLines.join('\n'))
    );
  }

  // Add title to the first embed and page numbers if split across multiple embeds
  embeds[0].setTitle(`VLC Playlist (${items.length} items)`);
  if (embeds.length > 1) {
    embeds.forEach((embed, index) => {
      embed.setFooter({ text: `Page ${index + 1} of ${embeds.length}` });
    });
  }

  return embeds;
}


module.exports.commands = async function(args) {
  try {
    if (args[0] === 'pause') {
      const status = await this.vlcCommand('pl_forcepause');
      return `⏯️  VLC is now **${status.state}**`;
    }
    else if (args[0] === 'play') {
      const status = await this.vlcCommand('pl_play');
      return `⏯️  VLC is now **${status.state}**`;
    }
    else if (args[0] === 'resume') {
      const status = await this.vlcCommand('pl_forceresume');
      return `⏯️  VLC is now **${status.state}**`;
    }
    else if (args[0] === 'skip') {
      await this.vlcCommand('pl_next');
      return '⏭️  Skipped to the next item in playlist.';
    }
    else if (args[0] === 'nowplaying') {
      const status = await this.vlcCommand();
      const title = status.information?.category?.meta?.filename || 'Nothing playing';
      return `🎬 **Now Playing:** ${title} (${status.state})`;
    }
    else if (args[0] === 'dump') {
      const status = await this.vlcCommand();

      const embed = new EmbedBuilder()
        .setColor('Random')
        .setTitle('VLC Status')
        .setDescription('```' + JSON.stringify(status,null,2) + '```');

      return { embeds: [embed] };
    }
    else if (args[0] === 'playlist') {
      const playlist = await this.vlcPlaylist();

      const embeds = await buildPlaylistEmbeds(playlist);
      return { embeds };
    }
    else {
      const status = await this.vlcCommand();
      const title = status.information?.category?.meta?.filename || 'Nothing playing';
      return `💁🏽‍♂️ .vlc play #/pause/skip/nowplaying/list | **Now Playing:** ${title} (${status.state})`;
    }
  } catch (err) {
    console.log(err);
    return '❌ Could not reach VLC. Make sure VLC is open with the Web interface enabled.';
  }
}


module.exports.cinema = async function(member) {
  if (process.platform !== 'darwin') return;

  const cinema = member.guild.channels.cache.get(ids.channels.cinema);
  if (!cinema || !cinema.members.has(ids.members.antinous)) return;

  const memberIds = cinema.members.map(member => member.id);

  if (memberIds.length === 1) {
    console.log(await this.commands(['pause']));
  }
  else {
    console.log(await this.commands(['resume']));
  }

  console.log(`Connected (${memberIds.length}):`, memberIds.join(', '));
}
