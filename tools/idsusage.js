const fs = require('node:fs');
const path = require('node:path');

const config = require('../config.json');

const configCopy = structuredClone(config);

const usedPaths = new Set();

const projectRoot = path.join(__dirname, '..');


function setNestedValue(obj, dotPath, newValue) {
  const keys = dotPath.split('.');
  const lastKey = keys.pop();
  let current = obj;

  for (const key of keys) {
    if (!current || typeof current !== 'object') return;
    current = current[key];
  }

  if (current && Object.hasOwn(current, lastKey)) {
    current[lastKey] = newValue;
  }
}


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

    function* walkConfigPaths(obj, prefix = '') {
      for (const [key, value] of Object.entries(obj)) {
        const fullPath = prefix ? `${prefix}.${key}` : key;

        if (value && typeof value === 'object' && !Array.isArray(value)) {
          yield* walkConfigPaths(value, fullPath);
        } else {
          yield { path: fullPath, value };
        }
      }
    }

    for (const { path: fullPath } of walkConfigPaths(configCopy)) {
      if (usedPaths.has(fullPath)) continue;

      const pattern = new RegExp(`\\b${escapeRegex(fullPath)}\\b`);
      if (pattern.test(code)) {
        usedPaths.add(fullPath);
      }
    }
  }
}

//readAllJs(projectRoot);

// 2. After scanning all .js files, delete any key not in `usedPaths`:
function pruneUnusedKeys(obj, prefix = '') {
  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      pruneUnusedKeys(value, fullPath);

      // Remove parent objects if all of their child keys were deleted
      if (Object.keys(value).length === 0) {
        delete obj[key];
      }
    } else if (!usedPaths.has(fullPath)) {
      delete obj[key];
    }
  }
}

//pruneUnusedKeys(configCopy);
console.log(JSON.stringify(configCopy, null, 2));

// const cleanConfigPath = path.join(__dirname, '..', 'config.clean.json');
//
// fs.writeFileSync(
//   cleanConfigPath,
//   JSON.stringify(configCopy, null, 2) + '\n',
//   'utf8'
// );
//
// console.log(`Saved cleaned config to ${cleanConfigPath}`);





// 1. Collect every valid leaf AND intermediate path from config
function getAllConfigPaths(obj, prefix = '', paths = new Set()) {
  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    paths.add(fullPath);

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      getAllConfigPaths(value, fullPath, paths);
    }
  }
  return paths;
}

const validConfigPaths = getAllConfigPaths(configCopy);

const missingRefs = [];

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

    const idRefPattern = /\bids(?:\.[a-zA-Z_$][\w$]*)+/g;

    for (const match of code.matchAll(idRefPattern)) {
      const refPath = match[0];

      if (!validConfigPaths.has(refPath)) {
        missingRefs.push({
          file: fullFilePath,
          path: refPath
        });
      }
    }
  }
}

readAllJs(projectRoot);

if (missingRefs.length > 0) {
  console.log('Broken ids.* references found:');
  console.table(missingRefs);
} else {
  console.log('All ids.* references exist in config!');
}
