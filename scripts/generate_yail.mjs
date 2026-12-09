import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';

const [aiAppInventorDir, unpackedAiaDir] = process.argv.slice(2);
if (!aiAppInventorDir || !unpackedAiaDir) {
  console.error('Usage: node generate_yail.mjs <appinventor_dir> <unpacked_aia_dir>');
  process.exit(1);
}

// Parse youngandroidproject/project.properties
const propsPath = path.join(unpackedAiaDir, 'youngandroidproject', 'project.properties');
const propsRaw = fs.readFileSync(propsPath, 'utf8');
const props = {};
for (const line of propsRaw.split(/\r?\n/)) {
  const m = line.match(/^([^=#]+)=(.*)$/);
  if (m) props[m[1].trim()] = m[2].trim();
}
const mainClass = props.main || '';
const pkgName = mainClass.includes('.') ? mainClass.slice(0, mainClass.lastIndexOf('.')) : '';
if (!pkgName) {
  throw new Error(`Could not determine package name from project.properties main=${mainClass}`);
}

const srcRoot = path.join(unpackedAiaDir, 'src');
function findScreens(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findScreens(full));
    } else if (entry.name.endsWith('.scm')) {
      const base = entry.name.slice(0, -4);
      const bkyPath = path.join(dir, `${base}.bky`);
      if (fs.existsSync(bkyPath)) {
        results.push({ screenName: base, scmPath: full, bkyPath, yailPath: path.join(dir, `${base}.yail`) });
      }
    }
  }
  return results;
}

const screens = findScreens(srcRoot);
if (screens.length === 0) {
  throw new Error(`No .scm/.bky pairs found under ${srcRoot}`);
}

// Locate the exact Blockly plugins from karma.conf.js under appengine/war/static/js
const pluginPrefixes = [
  'scroll-options-',
  'workspace-search-',
  'block-dynamic-connection-',
  'blockly-field-colour-',
  'workspace-multiselect-',
];
const staticJsDir = path.join(aiAppInventorDir, 'appengine/war/static/js');
const staticJsFiles = fs.existsSync(staticJsDir)
  ? fs
      .readdirSync(staticJsDir)
      .filter(f => f.endsWith('.js') && pluginPrefixes.some(p => f.startsWith(p)))
      .sort()
      .map(f => `/appengine/war/static/js/${f}`)
  : [];

const msgScript = fs.existsSync(path.join(aiAppInventorDir, 'build/blocklyeditor/msg/messages.nocache.js'))
  ? '/build/blocklyeditor/msg/messages.nocache.js'
  : '/build/blocklyeditor/msg/messages.js';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (urlPath === '/__runner.html') {
    const pluginTags = staticJsFiles.map(p => `  <script src="${p}"></script>`).join('\n');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>App Inventor YAIL Generator</title>
  <script src="${msgScript}"></script>
  <script src="/lib/closure-compiler/base.js"></script>
  <script src="/build/blocklyeditor/blockly-all.js"></script>
  <script src="/build/blocklyeditor/component-types.js"></script>
${pluginTags}
  <script src="/blocklyeditor/tests/testCommon.js"></script>
</head>
<body>
  <div id="blocklyContainer" style="width: 1024px; height: 768px;"></div>
  <script>
    window.__waitReady = async function() {
      const deadline = Date.now() + 30000;
      while (Date.now() < deadline) {
        if (
          window.Blockly &&
          window.Blockly.BlocklyEditor &&
          window.AI &&
          window.AI.Yail &&
          typeof window.processForm === 'function' &&
          typeof window.processBlocks === 'function' &&
          typeof window.initComponentTypes === 'function'
        ) {
          return true;
        }
        await new Promise(r => setTimeout(r, 100));
      }
      throw new Error('Timed out waiting for Blockly / AI.Yail globals');
    };

    window.__compileYail = function(scmRaw, bkyXml, fullFormName, screenNames) {
      const container = document.getElementById('blocklyContainer');
      container.innerHTML = '';

      const ws = Blockly.BlocklyEditor.create(container, fullFormName, false, false, false);
      ws.screenList_ = screenNames || [];
      Blockly.common.setMainWorkspace(ws);
      window.initComponentTypes();

      const startMarker = '$JSON\\n';
      const endMarker = '\\n|#';
      const idx1 = scmRaw.indexOf(startMarker);
      const idx2 = scmRaw.lastIndexOf(endMarker);
      const formJson = idx1 >= 0 && idx2 > idx1
        ? scmRaw.slice(idx1 + startMarker.length, idx2)
        : scmRaw;

      window.processForm(formJson);
      window.processBlocks(formJson, bkyXml);
      return window.AI.Yail.getFormYail(formJson, fullFormName, false, Blockly.common.getMainWorkspace());
    };
  </script>
</body>
</html>`);
    return;
  }

  let relPath = urlPath;
  if (relPath.startsWith('/static/media/')) {
    relPath = '/build/blocklyeditor/media/' + relPath.slice('/static/media/'.length);
  } else if (relPath.startsWith('/static/')) {
    relPath = '/appengine/war' + relPath;
  }
  const filePath = path.normalize(path.join(aiAppInventorDir, relPath));
  if (!filePath.startsWith(path.normalize(aiAppInventorDir)) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
try {
  const screenNames = screens.map(s => s.screenName);
  for (const scr of screens) {
    const page = await browser.newPage();
    page.on('pageerror', err => console.error(`PageError (${scr.screenName}):`, err));
    page.on('console', msg => {
      if (msg.type() === 'error') console.error(`ConsoleError (${scr.screenName}):`, msg.text());
    });

    await page.goto(`http://127.0.0.1:${port}/__runner.html`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.__waitReady());

    const scmRaw = fs.readFileSync(scr.scmPath, 'utf8');
    const bkyXml = fs.readFileSync(scr.bkyPath, 'utf8');
    const fullFormName = `${pkgName}.${scr.screenName}`;
    console.log(`Generating YAIL for ${fullFormName}...`);
    const yail = await page.evaluate(
      ({ scmRaw, bkyXml, fullFormName, screenNames }) => window.__compileYail(scmRaw, bkyXml, fullFormName, screenNames),
      { scmRaw, bkyXml, fullFormName, screenNames }
    );
    await page.close();

    if (!yail || typeof yail !== 'string' || yail.trim().length === 0) {
      throw new Error(`Empty YAIL returned for ${fullFormName}`);
    }
    fs.writeFileSync(scr.yailPath, yail, 'utf8');
    console.log(`Wrote ${scr.yailPath} (${yail.length} bytes)`);
  }
} finally {
  await browser.close();
  server.close();
}
