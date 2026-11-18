const { readdirSync, createReadStream, readFileSync } = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const config = require('../config.json'); // Change to `./config` if needed

const filePath = path.join(__dirname, '..', 'data', 'serverobjects.json');


function getFullLeafPaths(obj, prefix = '') {
  let paths = [];
  for (const [key, value] of Object.entries(obj)) {
    const currentPath = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      paths = paths.concat(getFullLeafPaths(value, currentPath));
    } else {
      paths.push(currentPath);
    }
  }
  return paths;
}


function findMatchingServerObjects(text, serverobjects) {
  const lowerText = text.toLowerCase();

  return Object.entries(serverobjects)
    .filter(([id, data]) => {
      const matchesId = text.includes(id);
      const matchesName = data?.name && lowerText.includes(data.name.toLowerCase());
      return matchesId || matchesName;
    }).map(([id, data]) => ({ id, ...data }));
}


function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findHardcodedObjectsInCode(codeLine, serverobjects) {
    // 1. Strip single-line comments (//...) outside of strings, and block comments (/*...*/)
    const cleanLine = codeLine
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:\\])\/\/.*$/, '$1');

    if (!cleanLine.trim()) return [];

    // 2. Extract all string literals ('...', "...", `...`)
    const stringLiterals = [...cleanLine.matchAll(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g)]
        .map(match => match[0].slice(1, -1).trim().toLowerCase());

    return Object.entries(serverobjects)
        .filter(([id, data]) => {
            // Check anywhere in active code for the exact numeric Discord ID
            const idRegex = new RegExp(`\\b${escapeRegex(id)}\\b`);
            const matchesId = idRegex.test(cleanLine);

            // Check if any string literal is an EXACT match for the role/channel name
            // (Optionally allows a leading '#' or '@' like '#landingzone' or '@member')
            let matchesName = false;
            if (data?.name && stringLiterals.length > 0) {
                const targetName = data.name.toLowerCase();
                matchesName = stringLiterals.some(
                    str => str === targetName || str === `#${targetName}` || str === `@${targetName}`
                );
            }

            return matchesId || matchesName;
        })
        .map(([id, data]) => ({ id, ...data }));
}




async function readAllJsLines(rootDir) {
  // Guard against wrong config import
  if (!config?.ids) {
    console.error('Error: config.ids is undefined. Check your require("./config.json") path.');
    return;
  }

  let serverobjects = {};

  const rawData = readFileSync(filePath, 'utf8');
  serverobjects = JSON.parse(rawData);

  const entries = readdirSync(rootDir, { recursive: true, withFileTypes: true });
  //const targetFiles = new Set(['index.js', 'automod.js']);
  const targetFiles = new Set();

  const leafChecks = getFullLeafPaths(config.ids, 'ids').map(fullPath => {
    const leafName = fullPath.split('.').pop();
    return {
      fullPath,
      leafName,
      // Matches ".leafName" when NOT followed by another dot (prevents "ids.roles.x" matching ".roles")
      regex: new RegExp(`\\.${leafName}(?!\\.)\\b`)
    };
  });

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;

    if (!targetFiles.has(entry.name) && targetFiles.size > 0) continue;

    const fullFilePath = path.join(entry.parentPath || entry.path, entry.name);
    if (fullFilePath.includes('node_modules')) continue;
    if (fullFilePath.includes('tools')) continue;
    if (fullFilePath.includes('devcode')) continue;

    console.log(`=== checking ${fullFilePath} ===`)

    const rl = readline.createInterface({
      input: createReadStream(fullFilePath),
      crlfDelay: Infinity
    });

    let lineNumber = 0;
    for await (const line of rl) {
      lineNumber++;

      for (const { fullPath, leafName, regex } of leafChecks) {
        if (regex.test(line) && !line.includes(fullPath)) {
          console.log(`${fullFilePath}:${lineNumber} | ${line.trim()}`);
          console.log(`  -> Found .${leafName}, expected ${fullPath}\n`);
        }
      }

      const matches = findHardcodedObjectsInCode(line, serverobjects);

      if(matches.length === 1 && line.includes("version === 'test'") && matches[0].name === 'test') continue;
      if(matches.length === 1 && line.includes("id.includes('test')") && matches[0].name === 'test') continue;
      if(matches.length === 1 && line.includes("cols[0] = 'Member'") && matches[0].name === 'member') continue;
      if(matches.length === 1 && line.includes("Gay+ Men Meditating") && matches[0].name === 'Gay+ Men Meditating') continue;
      if(matches.length === 1 && line.includes("stat.name === 'cinema'") && matches[0].name === 'cinema') continue;

      if (matches.length > 0) {
        console.log(`${fullFilePath}:${lineNumber} | ${line.trim()}`);
        console.log(matches);
      }
    }
  }
}

readAllJsLines('.');
