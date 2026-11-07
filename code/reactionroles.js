const fs = require('fs');


module.exports.replicate = async function(client, channelId) {
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel) return console.log('Channel not found.');

    console.log(`Reading reaction role data from ${channel.name}.`);

    const messages = await channel.messages.fetch({ limit: 100 });
    const replicaData = [];

    for (const [, message] of messages) {
      const replica = { id: message.id };

      if (message.content) {
        replica.content = message.content;
      }

      if (message.embeds && message.embeds.length > 0) {
        replica.embeds = message.embeds.map(embed => embed.toJSON());
      }

      const reactions = message.reactions.cache;

      replica.reactions = [];

      for (const [, reaction] of reactions) {
        const repreact = {
          emoji: reaction.emoji.name,
          roleid: ""
        };
        replica.reactions.push(repreact);
      }

      replicaData.push(replica);
    }

    console.log(JSON.stringify(replicaData, null, 2));

    fs.writeFileSync('./data/rolesreplica.json', JSON.stringify(replicaData, null, 2), 'utf-8');

    return replicaData;

  } catch (error) {
    console.error('Failed to replicate channel messages:', error);
  }
}



// const { EmbedBuilder } = require('discord.js');
//
// const receivedEmbed = message.embeds[0];
//
// if (receivedEmbed) {
//     const embedCode = EmbedBuilder.from(receivedEmbed);
//
//     console.log(embedCode);
//
//     embedCode.setTitle('Updated Title');
//     message.channel.send({ embeds: [embedCode] });
// }
