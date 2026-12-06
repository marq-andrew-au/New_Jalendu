
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createTwoFilesPatch, diffLines } = require('diff');

const { execFileSync } = require('child_process');

const scriptPath = path.join(__dirname, 'config_template.js');

execFileSync(process.execPath, [scriptPath], { stdio: 'inherit' });

const excludes = ['data', 'db', 'devcode', 'node_modules', 'environment.json', 'todo.txt', 'unused_data'];
const excludeSet = new Set(excludes);

//&& entry.name.endsWith('.js')

function getJsFileMap(baseDir, currentDir = baseDir, map = new Map()) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    if (excludeSet.has(entry.name) || entry.name.startsWith('.')) continue;

    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      getJsFileMap(baseDir, fullPath, map);
    }
    else if (entry.isFile()) {
      const relativePath = path.relative(baseDir, fullPath);
      const hash = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
      map.set(relativePath, hash);
    }
  }
  return map;
}


function compareDirectories(dirA, dirB) {

  console.log(`========= Compare ${dirA} with ${dirB} ============`);

  const mapA = getJsFileMap(dirA);
  const mapB = getJsFileMap(dirB);

  const allPaths = new Set([...mapA.keys(), ...mapB.keys()]);

  for (const relPath of allPaths) {
    if (!mapA.has(relPath)) {
      console.log(`[ONLY IN B]  ${relPath}`);
    } else if (!mapB.has(relPath)) {
      console.log(`[ONLY IN A]  ${relPath}`);
    } else if (mapA.get(relPath) !== mapB.get(relPath)) {
      console.log(`[MODIFIED]   ${relPath}`);
      const pathA = path.join(dirA, relPath);
      const pathB = path.join(dirB, relPath);
      const contentA = fs.readFileSync(pathA, 'utf8');
      const contentB = fs.readFileSync(pathB, 'utf8');

      console.log(createTwoFilesPatch(pathA, pathB, contentA, contentB));
    } else {
      console.log(`[IDENTICAL]  ${relPath}`);
    }
  }
}

compareDirectories('../New_Jalendu','.');
