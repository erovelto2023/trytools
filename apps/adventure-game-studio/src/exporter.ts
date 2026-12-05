import type { Project } from './types';
import { compactProjectAssets } from './lib/assetRegistry';
import { downloadFile, slugify } from './persistence';

function escapeForScript(json: string): string {
  return json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export async function buildPlayableHtml(project: Project): Promise<string> {
  const runtimeUrl = new URL('runtime/questforge-runtime.js', document.baseURI).toString();
  const response = await fetch(runtimeUrl);
  if (!response.ok) throw new Error(`Runtime not found (${response.status})`);
  const runtime = await response.text();
  if (runtime.includes('</script')) throw new Error('Runtime contains an unsafe script sequence');
  const exportProject = structuredClone(project);
  compactProjectAssets(exportProject);
  const projectJson = escapeForScript(JSON.stringify(exportProject));
  const title = project.name.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#05070a" />
<title>${title}</title>
<style>
  html, body { margin: 0; height: 100%; background: #05070a; overflow: hidden; }
  #stage { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; }
  canvas { display: block; cursor: none; image-rendering: pixelated; box-shadow: 0 20px 80px rgba(0,0,0,.7); }
</style>
</head>
<body>
<div id="stage"><canvas id="game"></canvas></div>
<script>${runtime}</script>
<script>
  var project = ${projectJson};
  var canvas = document.getElementById('game');
  QuestForgeRuntime.mount(canvas, project, {});
</script>
</body>
</html>`;
}

export async function exportPlayableGame(project: Project): Promise<void> {
  const html = await buildPlayableHtml(project);
  downloadFile(`${slugify(project.name)}.html`, html, 'text/html');
}
