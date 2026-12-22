const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../config.json');
const templatePath = path.join(__dirname, '../config.template.json');

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// Redact sensitive keys while preserving every channel/role ID and structure
function redactSecrets(obj) {
  const secretKeys = ['token', 'testtoken', 'vlcpw', 'geminiAPIKey'];
  const disableEnables = ['vlc', 'macmessage'];
  const copy = Array.isArray(obj) ? [] : {};

  for (const [key, value] of Object.entries(obj)) {
    if (secretKeys.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
      copy[key] = 'YOUR_SECRET_HERE';
    } else if (disableEnables.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
      copy[key] = false;
    } else if (value && typeof value === 'object') {
      copy[key] = redactSecrets(value);
    } else {
      copy[key] = value;
    }
  }
  return copy;
}

const sanitized = redactSecrets(config);
fs.writeFileSync(templatePath, JSON.stringify(sanitized, null, 2) + '\n', 'utf8');
console.log('Updated config.template.json safely.');
