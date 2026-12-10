Jalendu Bot — Administrator Handover & Continuity Guide

This document contains everything another administrator needs to manage, back up, update, or migrate the Jalendu Discord bot if the primary maintainer is unavailable.

1. Architecture Overview

• Runtime: Node.js v22 LTS + discord.js
• Process Manager: PM2 (process name: jalendu-bot)
• Production Server: DigitalOcean Ubuntu 24.04 Droplet (jalendu-bot, Sydney SYD1 region)
• Application Directory on Server: /opt/jalendu-bot
• Source Code Repository: https://github.com/marq-andrew-au/New_Jalendu

macOS-Only Features (Safely Skipped on Linux)

Two features in the codebase are guarded with process.platform === 'darwin' so they run only during local macOS development and are automatically skipped on the Ubuntu production server:
1. Apple Messages notifications
2. Local VLC HTTP integration (.vlc command and automatic Cinema voice channel pause/resume)

2. What Is in Git vs. What Lives Only on the Server

To keep secrets safe and prevent deployments from overwriting live user data, runtime files are excluded via .gitignore:

Tracked in GitHub (Safe to Pull/Deploy)

• All bot source code (index.js, modules, commands)
• environment.json (sets { "version": "prod" })
• config.template.json (redacted template showing the exact structure of config.json)
• Static reference files in data/ (e.g., etiquette.txt, jalendu_readme.txt, messages.json, mods.txt, neutralNames.json, qotd-help.json, spam-domains.json, timeZones.json, vc_channels.json, welcome.json)

Untracked on Production Server (Never Overwritten by git pull)

• /opt/jalendu-bot/config.json — Live Discord bot token, guild/channel/role IDs, and local passwords.
• /opt/jalendu-bot/db/ — Live database files (db.json and dated snapshots).
• Live runtime files inside /opt/jalendu-bot/data/:
	• aliases.json
	• bumps.json
	• data.json
	• memberdb.json
	• timers.json

3. Day-to-Day Server Operations (PM2)

Connect to the server via SSH:

ssh root@170.64.204.247

Common PM2 management commands:
bash

pm2 status                    # Check uptime, restarts, and memory usage
pm2 logs jalendu-bot          # Stream live console output and errors
pm2 restart jalendu-bot       # Restart the bot
pm2 stop jalendu-bot          # Stop the bot

4. Deploying Code Updates - starting from scratch.

There should be four locations of the code (at least in the workflow marq has been using): development -> production (staging) -> github -> deployment (currently cloud.digitalocean.com jalendu-bot).

When stable (no development in progress), the only difference (other than in dynamic data jsons) should be in environment.json which contains version = 'test' in development and version = 'prod' everywhere else. Since there is only one discord server, no development server, version = 'test' causes the bot to use the testbot token and log on as "Jalendu Testing" as well as write some of its output to test channels.

1. Install Node.js on your computer. Run node -v to see if it is installed and what version it is. On my Mac it is v26.13.1 and Digital Ocean v22.24.0. Ideally your installed version is the same or higher than the Digital Ocean version, but yours being higher means that if you use some very new features of the Node.js language, it might not work when deployed. Though the existing code works on v22 - v26.

ssh root@170.64.204.247 "node -v"

Is the local command to get the Node version of Digital Cloud. Assuming you have set up an ssh digital key pair. (More about that later if I remember - anyway if you logged into digital cloud, it probably showed you how to do it.)

2. If you don't have the code in your staging yet, get it from github.

create a directory:

mkdir jalendu-bot
cd jalendu-bot

clone from GitHub into staging (will create the directory):

git clone https://github.com//marq-andrew-au/New_Jalendu staging

While still in jalendu-bot directory, run this code to copy down the dynamic and secret data from deployment.

DEST=./staging
mkdir -p "$DEST/data"
scp root@170.64.204.247:/opt/jalendu-bot/config.json "$DEST/"
scp -r root@170.64.204.247:/opt/jalendu-bot/db "$DEST/"
scp root@170.64.204.247:/opt/jalendu-bot/data/{aliases.json,bumps.json,data.json,memberdb.json,timers.json} "$DEST/data/"

NOTE: config.json contains the bot tokens. This is highly secret data. If they are leaked, someone can log into the server as admin and blow it away. Instructions on how to reset the bot tokens later.

3. Copy staging to dev: While still in jalendu-bot directory:

rsync -a staging/ dev/

4. Open the dev directory in your development environment and edit environment.json in dev to:

{
	"version": "test"
}

5. Change to dev in the terminal and install the bot's dependancies:

npm install

6. From the dev environment, run the test bot.

node index.js


1. Test changes locally in your development folder by running node index.js.
2. Update config.template.json (via node tools/config_template.js) if any new keys were added to config.json.
2. Commit and push changes to the main branch on GitHub.
3. Pull and restart on the DigitalOcean server:bash
ssh root@170.64.204.247 "cd /opt/jalendu-bot && git pull && npm install --omit=dev && pm2 restart jalendu-bot"
Use code with caution.

5. Backing Up Live Production Data

Before making major database changes or migrating servers, download a local copy of config.json, db/, and the live runtime files in data/:
bash
DEST=./jalendu_back
mkdir -p "$DEST/data"
scp root@170.64.204.247:/opt/jalendu-bot/config.json "$DEST/"
scp -r root@170.64.204.247:/opt/jalendu-bot/db "$DEST/"
scp root@170.64.204.247:/opt/jalendu-bot/data/{aliases.json,bumps.json,data.json,lz_message_dump.txt,memberdb.json,qotd_activity.json,qotd_scores.json,qotds.json,timers.json,vcmon_sessions.json,vcmon_usage.json} "$DEST/data/"
Use code with caution.

6. Transferring Ownership to a New Administrator

A complete ownership transfer requires handing over three components:

A. Discord Application Ownership (Bot Token)

1. Open the Discord Developer Portal and select Jalendu.
2. Create a Team (under the Teams tab) and invite the new administrator.
3. Transfer the Jalendu application to that Team and transfer Team Ownership to the new administrator.
4. (Optional) Reset the bot token under Bot → Reset Token, update /opt/jalendu-bot/config.json, and run pm2 restart jalendu-bot.

B. DigitalOcean Server Access & Billing

• Granting Immediate SSH Access: Add the new admin's public SSH key (~/.ssh/id_ed25519.pub) to /root/.ssh/authorized_keys on the Droplet.
• Transferring Billing & Control: In the DigitalOcean dashboard, open the jalendu-bot Droplet → Settings → Transfer Droplet, enter the new admin's DigitalOcean account email, and have them accept the transfer (zero bot downtime).

C. Moving to a Brand-New Server (If Needed)

If spinning up a fresh Ubuntu server from scratch:
1. Install Node.js v22 LTS, Git, and PM2 (npm install -g pm2 and pm2 install pm2-logrotate).
2. Clone the repository into /opt/jalendu-bot and run npm install --omit=dev.
3. Copy config.json (or fill out config.template.json and save as config.json), db/, and the 11 runtime data/ files into /opt/jalendu-bot/.
4. Start the bot and enable auto-start on boot:bash
cd /opt/jalendu-bot
pm2 start ecosystem.config.js   # or: pm2 start index.js --name jalendu-bot
pm2 startup
pm2 save
Use code with caution.
