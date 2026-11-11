
const fs = require('node:fs/promises');
const path = require('node:path');

async function syncUpdatedJsonFiles(srcDir, destDir, force) {
  try {
    // Ensure the destination directory exists
    await fs.mkdir(destDir, { recursive: true });

    const files = await fs.readdir(srcDir);

    for (const file of files) {
      // Skip anything that isn't a .json file
      if (path.extname(file).toLowerCase() !== '.json') continue;

      const srcPath = path.join(srcDir, file);
      const destPath = path.join(destDir, file);

      const srcStat = await fs.stat(srcPath);
      if (!srcStat.isFile()) continue;

      let shouldCopy = false;

      try {
        const destStat = await fs.stat(destPath);
        // Copy if the source file was modified more recently than the destination
        if (srcStat.mtimeMs > destStat.mtimeMs || force) {
          shouldCopy = true;
        }
      } catch (err) {
        // If destination file doesn't exist (ENOENT), we need to copy it
        if (err.code === 'ENOENT') {
          shouldCopy = true;
        } else {
          throw err;
        }
      }

      if (shouldCopy) {
        // fs.copyFile overwrites the destination by default
        await fs.copyFile(srcPath, destPath);
        console.log(`Copied/Updated: ${file}`);
      }
    }
  } catch (error) {
    console.error('Error syncing JSON files:', error);
  }
}


syncUpdatedJsonFiles('../New_Jalendu/db', './db', false);
syncUpdatedJsonFiles('../New_Jalendu/data', './data', false);




