const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.join(__dirname, '..');
const jsonFilePath = path.join(projectRoot, 'data', 'serverobjects.json');
const serverObjects = JSON.parse(fs.readFileSync(jsonFilePath, 'utf8'));

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function readAllJs(rootDir) {
  //const targetFiles = new Set(['index.js']);
  const targetFiles = new Set();

  const entries = fs.readdirSync(rootDir, { recursive: true, withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    if (targetFiles.size > 0 && !targetFiles.has(entry.name)) continue;

    const fullFilePath = path.join(entry.parentPath || entry.path, entry.name);
    if (fullFilePath.includes('node_modules')) continue;
    if (fullFilePath.includes('tools')) continue;
    if (fullFilePath.includes('devcode')) continue;

    console.log(`=== checking ${fullFilePath} ===`);

    const code = fs.readFileSync(fullFilePath, 'utf8');
    let updatedCode = code;

    for (const [id, item] of Object.entries(serverObjects)) {
      if (!item.configKey || item.path === item.newpath) continue;

      const pattern = new RegExp(`\\b${escapeRegex(item.path)}\\b`, 'g');
      if (pattern.test(updatedCode)) {
        console.log(`ID: ${id} | Replace ${item.path} -> ${item.newpath}`);
        updatedCode = updatedCode.replace(pattern, item.newpath);
      }
    }

    if (updatedCode !== code) {
      const parsed = path.parse(fullFilePath);
      const testFilePath = path.format({
        dir: parsed.dir,
        name: `${parsed.name}1`,
        ext: parsed.ext
      });

      // const outPath = testFilePath;
      const outPath = fullFilePath;

      fs.writeFileSync(outPath, updatedCode, 'utf8');
      console.log(`Saved output to ${outPath}`);
    }
  }
}

readAllJs(projectRoot);
