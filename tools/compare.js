const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createTwoFilesPatch } = require('diff');
const { execFileSync } = require('child_process');

const args = new Set(process.argv.slice(2));
const quiet = args.has('--quiet') || args.has('-q');
const diffOnly = quiet || args.has('--diff-only') || args.has('-d');

const scriptPath = path.join(__dirname, 'config_template.js');
execFileSync(process.execPath, [scriptPath], { stdio: quiet ? 'ignore' : 'inherit' });

const excludes = [
  'db', 'devcode', 'node_modules', 'environment.json', 'todo.txt', 'unused_data',
  'timers.json', 'memberdb.json', 'qotds.json', 'qotd_activity.json', 'lz_message_dump.txt',
  'bumps.json',
];

const excludeSet = new Set(excludes);

function getJsFileMap(baseDir, currentDir = baseDir, map = new Map(), ignored = new Set()) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(baseDir, fullPath);

    if (excludeSet.has(entry.name) || entry.name.startsWith('.') || entry.name.includes('_bu_')) {
      ignored.add(relativePath);
      continue;
    }

    if (entry.isDirectory()) {
      getJsFileMap(baseDir, fullPath, map, ignored);
    } else if (entry.isFile()) {
      const hash = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
      map.set(relativePath, hash);
    }
  }
  return { map, ignored };
}

function compareDirectories(dirA, dirB) {
  console.log(`========= Compare ${dirA} with ${dirB} ============`);

  const { map: mapA, ignored: ignoredA } = getJsFileMap(dirA);
  const { map: mapB, ignored: ignoredB } = getJsFileMap(dirB);

  const allIgnored = new Set([...ignoredA, ...ignoredB]);
  if (!diffOnly) {
    for (const relPath of [...allIgnored].sort()) {
      console.log(`[IGNORED]  ${relPath}`);
    }
  }

  const allPaths = [...new Set([...mapA.keys(), ...mapB.keys()])].sort();
  let diffCount = 0;

  for (const relPath of allPaths) {
    if (!mapA.has(relPath)) {
      console.log(`[ONLY IN B]  ${relPath}`);
      diffCount++;
    } else if (!mapB.has(relPath)) {
      console.log(`[ONLY IN A]  ${relPath}`);
      diffCount++;
    } else if (mapA.get(relPath) !== mapB.get(relPath)) {
      console.log(`[MODIFIED]   ${relPath}`);
      diffCount++;

      if (!quiet) {
        const pathA = path.join(dirA, relPath);
        const pathB = path.join(dirB, relPath);
        const contentA = fs.readFileSync(pathA, 'utf8');
        const contentB = fs.readFileSync(pathB, 'utf8');

        console.log(createTwoFilesPatch(pathA, pathB, contentA, contentB));
      }
    } else if (!diffOnly) {
      console.log(`[IDENTICAL]  ${relPath}`);
    }
  }

  console.log(`\nSummary: ${diffCount} difference(s), ${allPaths.length - diffCount} identical, ${allIgnored.size} ignored.`);
}

compareDirectories('../staging', '.');
