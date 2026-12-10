
const { execFile } = require('node:child_process');

module.exports.sendMacMessage = async function(recipient, text) {
  if (process.platform === 'darwin') {
    const script = `
    on run {targetBuddyPhone, targetMessage}
    tell application "Messages"
    set targetService to 1st account whose service type = iMessage
    set targetBuddy to participant targetBuddyPhone of targetService
    send targetMessage to targetBuddy
    end tell
    end run
    `;

    execFile('osascript', ['-e', script, recipient, text], (error, stdout, stderr) => {
      if (error) {
        console.error('Failed to send message:', stderr || error.message);
        return;
      }
      console.log('Message sent successfully.');
    });

  } else {
    console.log('[Skipped] Mac Messages is only supported on macOS.');
  }
}
