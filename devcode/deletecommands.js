let { version } = require('../environment.json');

let { token, testtoken, ids } = require('../config.json');

const { REST, Routes } = require('discord.js');

let username = 'Jalendu';

if (version === 'test') {
	username = 'Jalendu Testing';
	token = testtoken;
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
    try {
        console.log('Clearing guild slash commands...');

        await rest.put(
            Routes.applicationGuildCommands(ids.members.jalendu, ids.gayMenMeditating),
            { body: [] },
        );

        console.log('Successfully deleted all guild commands.');
    } catch (error) {
        console.error(error);
    }
})();
