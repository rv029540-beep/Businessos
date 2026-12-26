const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'public');

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

for (const directory of ['html', 'css', 'js', 'images', 'dist']) {
  fs.cpSync(path.join(root, directory), path.join(output, directory === 'html' ? '.' : directory), {
    recursive: true
  });
}
