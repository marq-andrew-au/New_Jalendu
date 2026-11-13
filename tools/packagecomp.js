const fs = require('fs');
const path = require('path');

function extractPackages(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(raw);
  const map = new Map();

  // 1. Lockfile v2 and v3 use "packages"
  if (data.packages) {
    for (const [pkgPath, info] of Object.entries(data.packages)) {
      if (pkgPath === '') continue;
      const cleanName = pkgPath.replace(/^.*node_modules\//, '');
      map.set(cleanName, info.version);
    }
    return map;
  }

  // 2. package.json (or Lockfile v1)
  const sections = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
  for (const section of sections) {
    if (!data[section]) continue;
    for (const [name, info] of Object.entries(data[section])) {
      // package.json stores a string ("14.28.1"), lockfile v1 stores an object ({ version: "14.28.1" })
      const version = typeof info === 'string' ? info : info.version;
      map.set(name, version);
    }
  }

  return map;
}

function compareFolders(folderA, folderB, fileName = 'package-lock.json') {
  const fileA = path.join(folderA, fileName);
  const fileB = path.join(folderB, fileName);

  const pkgsA = extractPackages(fileA);
  const pkgsB = extractPackages(fileB);

  const added = [];
  const removed = [];
  const changed = [];

  for (const [name, verA] of pkgsA.entries()) {
    if (!pkgsB.has(name)) {
      removed.push({ name, version: verA });
    } else if (pkgsB.get(name) !== verA) {
      changed.push({ name, from: verA, to: pkgsB.get(name) });
    }
  }

  for (const [name, verB] of pkgsB.entries()) {
    if (!pkgsA.has(name)) {
      added.push({ name, version: verB });
    }
  }

  console.log(`\nComparing (${fileName}):\n  A: ${fileA}\n  B: ${fileB}\n`);

  if (added.length === 0 && removed.length === 0 && changed.length === 0) {
    console.log(`✅ Both ${fileName} files have identical package versions.`);
    return;
  }

  if (changed.length > 0) {
    console.log('🔄 Version Changes:');
    changed.forEach(p => console.log(`  - ${p.name}: ${p.from} -> ${p.to}`));
  }

  if (added.length > 0) {
    console.log('\n➕ Added in Folder B:');
    added.forEach(p => console.log(`  - ${p.name}@${p.version}`));
  }

  if (removed.length > 0) {
    console.log('\n➖ Removed in Folder B:');
    removed.forEach(p => console.log(`  - ${p.name}@${p.version}`));
  }
}

// Compare both files between production and dev
compareFolders('../New_Jalendu', '.', 'package.json');
compareFolders('../New_Jalendu', '.', 'package-lock.json');
