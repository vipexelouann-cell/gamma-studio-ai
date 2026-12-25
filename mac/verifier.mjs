import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';

const cwd = process.cwd();
const dmg = path.join(cwd, 'sortie', fs.readdirSync(path.join(cwd, 'sortie')).find((f) => f.endsWith('.dmg')));
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'gamma-mac-'));
const shots = path.join(cwd, 'captures');
fs.mkdirSync(shots, { recursive: true });
const home = path.join(base, 'home');
fs.mkdirSync(path.join(home, 'Documents'), { recursive: true });
const PORT = 9335;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (label, ok, extra = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'OK    ' : 'ECHEC '} ${label}${extra ? ` (${extra})` : ''}`);
};
const sh = (cmd, env = {}) => spawnSync('/bin/bash', ['-c', cmd], { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 180_000 });

const mount = path.join(base, 'disque');
execFileSync('hdiutil', ['attach', dmg, '-nobrowse', '-readonly', '-mountpoint', mount]);
const apps = path.join(base, 'Applications');
fs.mkdirSync(apps);
execFileSync('ditto', [path.join(mount, 'Gamma Studio AI.app'), path.join(apps, 'Gamma Studio AI.app')]);
check('le disque contient l’app, le mode d’emploi et le raccourci Applications', fs.existsSync(path.join(mount, 'LISEZ-MOI.txt')) && fs.readlinkSync(path.join(mount, 'Applications')) === '/Applications');
execFileSync('hdiutil', ['detach', mount]);
const app = path.join(apps, 'Gamma Studio AI.app');
check('la signature reste valide après copie', sh(`codesign --verify --deep --strict "${app}"`).status === 0);
check('bon processeur', sh(`lipo -archs "${app}/Contents/MacOS/Gamma Studio AI"`).stdout.trim() === (process.arch === 'arm64' ? 'arm64' : 'x86_64'), process.arch);
console.log(`Avis de macOS : ${sh(`spctl --assess --type execute -vv "${app}"`).stderr.trim().split('\n')[0]}`);

for (const [name, url, shell] of [['claude', 'https://claude.ai/install.sh', 'bash'], ['codex', 'https://chatgpt.com/codex/install.sh', 'sh']]) {
  const r = sh(`curl -fsSL ${url} | ${shell}`, { HOME: home, CODEX_NON_INTERACTIVE: '1', CI: '1' });
  console.log(`Installeur officiel ${name} : code ${r.status}, ${fs.existsSync(path.join(home, '.local/bin', name)) ? 'trouvé' : 'absent'}`);
}

const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GAMMA|GH_|GITHUB_|ELECTRON|CLAUDE|CODEX|ANTHROPIC|OPENAI)/.test(k)));
const start = (target, data, extra = {}) => spawn(path.join(target, 'Contents/MacOS/Gamma Studio AI'), [`--remote-debugging-port=${PORT}`], { env: { ...clean, HOME: home, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', SHELL: '/bin/zsh', GAMMA_DATA_DIR: data, ...extra }, stdio: 'ignore', detached: true }).unref();

async function page(test, timeout = 60_000) {
  const end = Date.now() + timeout;
  let last = null;
  while (Date.now() < end) {
    try {
      const p = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page' && x.url.startsWith('http://127.0.0.1'));
      if (p) {
        const ws = new WebSocket(p.webSocketDebuggerUrl);
        await new Promise((r, j) => {
          ws.onopen = r;
          ws.onerror = j;
        });
        let id = 0;
        const pending = new Map();
        ws.onclose = () => {
          for (const f of pending.values()) f({});
        };
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          pending.get(m.id)?.(m.result ?? {});
        };
        const call = (method, params = {}) =>
          new Promise((r) => {
            if (ws.readyState !== 1) return r({});
            const i = ++id;
            pending.set(i, r);
            ws.send(JSON.stringify({ id: i, method, params }));
            setTimeout(() => r({}), 15_000).unref();
          });
        const ev = async (expression) => (await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
        const status = await ev('window.gammaShell && window.gammaShell.updates.get()');
        const ready = await ev('!!document.querySelector(".titlebar .project-switch")');
        last = { version: status?.current, ready };
        if (status && ready && test(status)) return { ev, call, status };
        ws.close();
      }
    } catch {}
    await wait(400);
  }
  throw new Error(`Gamma ne répond pas. Dernier état : ${JSON.stringify(last)}`);
}
const click = (label) => `(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${JSON.stringify(label)});b?.click();return !!b})()`;
const until = async (f, ms = 15_000) => {
  for (const end = Date.now() + ms; Date.now() < end; ) {
    const v = await f();
    if (v) return v;
    await wait(300);
  }
  return null;
};
const shot = async (p, name) => fs.writeFileSync(path.join(shots, `${process.arch}-${name}.png`), Buffer.from((await p.call('Page.captureScreenshot', { format: 'png' })).data ?? '', 'base64'));
const alive = () => sh(`pgrep -f "${apps}" | wc -l`).stdout.trim();

try {
  const data = path.join(base, 'donnees');
  start(app, data);
  let p = await page(() => true);
  const version = p.status.current;
  check('l’app démarre sur ce Mac', (await p.ev('window.gammaShell.platform')) === 'darwin', `version ${version}`);
  await shot(p, '1-accueil');
  check('l’accueil s’affiche et se termine', await until(() => p.ev(click('Terminer maintenant'))));
  await wait(1000);
  await p.ev(click('Ajouter un projet'));
  await until(() => p.ev('!!document.querySelector("[role=dialog] input")'));
  await p.ev('document.querySelector("[role=dialog] input").focus()');
  await p.call('Input.insertText', { text: 'Essai Mac' });
  await wait(300);
  await p.ev(`[...document.querySelectorAll('[role=dialog] button')].find(b=>/Créer/.test(b.innerText)).click()`);
  const project = path.join(home, 'Documents/Gamma Studio AI/Projets/Essai Mac');
  check('un projet se crée, avec Git', await until(() => fs.existsSync(path.join(project, '.git'))));
  await p.ev('document.querySelector(\'button[aria-label="Intégrations"]\').click()');
  await until(async () => (await p.ev('document.querySelectorAll(".prov-pill").length')) >= 2, 45_000);
  await wait(1500);
  const text = String(await p.ev('document.body.innerText'));
  check('Claude Code et Codex installés sont reconnus', !text.includes('Claude Code introuvable') && !text.includes('Codex introuvable'));
  check('la connexion est proposée', /auth login/.test(text));
  await shot(p, '2-integrations');
  const term = await p.ev('window.gammaShell.openTerminal("claude auth status")');
  check('« Ouvrir un terminal » ouvre le Terminal', term === true && (await until(() => sh('pgrep -x Terminal').status === 0)));
  check('une commande non prévue est refusée', (await p.ev('window.gammaShell.openTerminal("rm -rf /")')) === false);
  p.call('Browser.close');
  check('l’app se ferme sans rien laisser tourner', await until(() => alive() === '0', 12_000), `${alive()} restant`);

  const old = path.join(apps, 'Ancienne.app');
  execFileSync('ditto', [app, old]);
  const pkg = path.join(old, 'Contents/Resources/app/package.json');
  fs.writeFileSync(pkg, JSON.stringify({ ...JSON.parse(fs.readFileSync(pkg, 'utf8')), version: '0.0.1' }));
  sh(`codesign --force --deep --sign - "${old}"`);
  const server = http.createServer((q, r) => {
    const f = path.join(cwd, 'entree', path.basename(q.url));
    return fs.existsSync(f) ? r.writeHead(200).end(fs.readFileSync(f)) : r.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  start(old, path.join(base, 'donnees-maj'), { GAMMA_UPDATE_URL: `http://127.0.0.1:${server.address().port}/` });
  p = await page((s) => s.current === '0.0.1');
  const s = await p.ev('window.gammaShell.updates.check()');
  check('une ancienne version trouve la mise à jour', s?.state === 'ready' && s.latest === version, s?.error ?? '');
  await p.ev('window.gammaShell.updates.restart()');
  p = await page((x) => x.current === version);
  check('elle redémarre sur la nouvelle version', true, version);
  p.call('Browser.close');
  await until(() => alive() === '0', 12_000);
  server.close();
} catch (e) {
  check(e.message, false);
  for (const d of ['donnees', 'donnees-maj']) {
    const logs = path.join(base, d, 'logs');
    if (fs.existsSync(logs)) for (const f of fs.readdirSync(logs)) console.log(`--- ${f}\n${fs.readFileSync(path.join(logs, f), 'utf8').slice(-3000)}`);
  }
}
sh(`pkill -f "${apps}"; pkill -x Terminal`);
console.log(`${results.filter(Boolean).length}/${results.length} vérifications réussies`);
process.exit(results.includes(false) ? 1 : 0);
