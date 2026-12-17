import fs from 'node:fs';
let s=fs.readFileSync('build.mjs','utf8').replace(/\r\n/g,'\n');
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,b);};
rep("import { transformSync } from '../site/node_modules/esbuild/lib/main.js';","import { transformSync } from 'esbuild';");
rep("OUT = 'dist/'","OUT = 'deploy/dist/'");
rep("fs.rmSync(OUT, { recursive: true, force: true });","fs.mkdirSync('functions-src', { recursive: true });\nfs.writeFileSync('functions-src/default-content.json', JSON.stringify(data));\nfs.rmSync(OUT, { recursive: true, force: true });");
rep("`window.PORTFOLIO=${JSON.stringify(data)};\n` + ['cms'","['cms'");
rep('<script src="/${jsName}" defer></script>','<script src="/content.js" defer></script>\n<script src="/${jsName}" defer></script>');
fs.writeFileSync('build.mjs',s);
