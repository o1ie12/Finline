import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', nodePaths: ['node_modules', '../node_modules'] });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync('template.html', 'utf8').replace('{{BUNDLE}}', () => js);
fs.writeFileSync('index.html', html); console.log('bytes', html.length);
