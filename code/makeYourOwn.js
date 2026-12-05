let { version } = require('../environment.json');

let { ids } = require('../config.json');

const { Events, ChannelType, PermissionsBitField } = require('discord.js');

const LOBBY_CHANNEL_ID = ids.channels.makeYourOwn;
const TEMP_CATEGORY_ID = ids.channels.adultTempChannels;

// Track active temporary voice channel IDs
const tempVoiceChannels = new Set();


module.exports.voiceStateUpdate = async function(oldState, newState) {
  // 1. User actually switched into (or joined) the Join-to-Create lobby
  if (
    oldState.channelId !== newState.channelId &&
    newState.channelId === LOBBY_CHANNEL_ID &&
    newState.member
  ) {
    const member = newState.member;
    const guild = newState.guild;

    try {
      const tempChannel = await guild.channels.create({
        name: `${member.displayName}'s Room`,
        type: ChannelType.GuildVoice,
        parent: TEMP_CATEGORY_ID,
        nsfw: true,
        permissionOverwrites: [
          {
            // 1. Hide and lock the room for @everyone by default
            id: guild.id,
            deny: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.Connect,
            ],
          },
          {
            // 2. Allow members with the 18+ role to see and join
            id: ids.roles.age18,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.Connect,
            ],
          },
          {
            // 3. Ensure the bot itself retains access to move/delete the channel
            id: guild.client.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.Connect,
              PermissionsBitField.Flags.ManageChannels,
              PermissionsBitField.Flags.MoveMembers,
            ],
          },
          {
            // 4. Give the room creator management controls
            id: member.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.Connect,
              PermissionsBitField.Flags.ManageChannels,
              PermissionsBitField.Flags.MoveMembers,
              PermissionsBitField.Flags.MuteMembers,
              PermissionsBitField.Flags.DeafenMembers,
            ],
          },
        ],
      });

      tempVoiceChannels.add(tempChannel.id);

      // Move the member into their newly created room
      await member.voice.setChannel(tempChannel);
    } catch (err) {
      console.error('Failed to create temp voice channel:', err);
    }
  }

  // 2. Single unified cleanup check when someone leaves or switches out of a room
  const oldChannel = oldState.channel;
  if (
    oldChannel &&
    oldState.channelId !== newState.channelId &&
    oldChannel.id !== LOBBY_CHANNEL_ID &&
    (tempVoiceChannels.has(oldChannel.id) || oldChannel.parentId === TEMP_CATEGORY_ID) &&
    oldChannel.members.size === 0
  ) {
    tempVoiceChannels.delete(oldChannel.id);
    await oldChannel.delete().catch((err) => {
      // Ignore Unknown Channel (10003) in case Discord already removed it
      if (err.code !== 10003) {
        console.error('Failed to delete empty temp voice channel:', err);
      }
    });
  }
};


module.exports.cleanup = async function(readyClient) {
  for (const guild of readyClient.guilds.cache.values()) {
    // Fetch fresh channel data so voice member caches are accurate
    const channels = await guild.channels.fetch().catch(() => null);
    if (!channels) continue;

    for (const channel of channels.values()) {
      if (
        channel &&
        channel.parentId === TEMP_CATEGORY_ID &&
        channel.type === ChannelType.GuildVoice &&
        channel.id !== LOBBY_CHANNEL_ID
      ) {
        if (channel.members.size === 0) {
          // Room emptied out while the bot was offline -> clean it up now
          await channel.delete('Cleanup: empty temp voice channel on startup').catch(console.error);
        } else {
          // People are still talking inside -> resume tracking so it deletes when they leave
          tempVoiceChannels.add(channel.id);
        }
      }
    }
  }

  console.log(`[TempVoice] Resumed tracking ${tempVoiceChannels.size} active temporary room(s).`);
}
