var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// apps/desktop/src/boot.ts
var import_node_fs3 = __toESM(require("node:fs"), 1);
var import_node_path4 = __toESM(require("node:path"), 1);
var import_electron2 = require("electron");

// apps/desktop/src/userdata.ts
var import_node_path = __toESM(require("node:path"), 1);
var import_electron = require("electron");
function setupUserData() {
  import_electron.app.setName("Gamma Studio AI");
  if (process.env.GAMMA_DATA_DIR) import_electron.app.setPath("userData", import_node_path.default.resolve(process.env.GAMMA_DATA_DIR));
  else if (!import_electron.app.isPackaged) import_electron.app.setPath("userData", import_node_path.default.join(import_electron.app.getPath("appData"), "Gamma Studio AI"));
  return import_electron.app.getPath("userData");
}

// apps/desktop/src/update/versions.ts
var import_node_fs2 = __toESM(require("node:fs"), 1);
var import_node_path3 = __toESM(require("node:path"), 1);

// apps/desktop/src/update/package.ts
var import_node_crypto = __toESM(require("node:crypto"), 1);
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);
var INSTALLED_MANIFEST = "gamma-update.json";
var MAX_PACKAGE = 80 * 1024 * 1024;
var MAX_UNPACKED = 300 * 1024 * 1024;
var VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
var HASH = /^[0-9a-f]{64}$/;
var FILE = /^(?:(?:app|core|ui)\/(?:[A-Za-z0-9_@-][A-Za-z0-9._@-]*\/)*[A-Za-z0-9_@-][A-Za-z0-9._@-]*|icon\.png)$/;
var REQUIRED = ["app/dist/main.cjs", "app/dist/preload.cjs", "core/core.mjs", "ui/index.html"];
function sha256(data) {
  return import_node_crypto.default.createHash("sha256").update(data).digest("hex");
}
function compareVersions(a, b) {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}
function isVersion(v) {
  return typeof v === "string" && VERSION.test(v);
}
function openManifest(text, publicKey) {
  let payload;
  let signature;
  try {
    const o = JSON.parse(text);
    if (typeof o.payload !== "string" || typeof o.signature !== "string") throw new Error();
    payload = Buffer.from(o.payload, "base64");
    signature = Buffer.from(o.signature, "base64");
  } catch {
    throw new Error("Fichier de mise \xE0 jour illisible.");
  }
  const key = import_node_crypto.default.createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
  if (key.asymmetricKeyType !== "ed25519" || !import_node_crypto.default.verify(null, payload, key, signature)) throw new Error("Signature invalide : mise \xE0 jour refus\xE9e.");
  return checkManifest(JSON.parse(payload.toString("utf8")));
}
function checkManifest(input) {
  const bad = (why) => {
    throw new Error(`Mise \xE0 jour refus\xE9e : ${why}.`);
  };
  const m = input;
  if (!m || m.format !== 1) return bad("format inconnu");
  if (!isVersion(m.version) || !isVersion(m.electron)) return bad("num\xE9ro de version invalide");
  if (!Array.isArray(m.notes) || m.notes.length > 50 || m.notes.some((n) => typeof n !== "string" || n.length > 500)) return bad("notes invalides");
  if (!m.package || m.package.name !== `gamma-app-${m.version}.pack` || !HASH.test(m.package.sha256) || !Number.isInteger(m.package.size) || m.package.size <= 0 || m.package.size > MAX_PACKAGE) return bad("paquet invalide");
  const files = Object.entries(m.files ?? {});
  if (!files.length || files.length > 5e3 || files.some(([f, h]) => !FILE.test(f) || f.length > 180 || !HASH.test(h))) return bad("liste de fichiers invalide");
  if (REQUIRED.some((f) => !m.files[f])) return bad("fichiers manquants");
  return m;
}
function verifyInstalled(dir, publicKey) {
  const manifest = openManifest(import_node_fs.default.readFileSync(import_node_path2.default.join(dir, INSTALLED_MANIFEST), "utf8"), publicKey);
  if (import_node_path2.default.basename(dir) !== manifest.version) throw new Error("Version install\xE9e incoh\xE9rente.");
  for (const [name, hash] of Object.entries(manifest.files)) if (sha256(import_node_fs.default.readFileSync(import_node_path2.default.join(dir, ...name.split("/")))) !== hash) throw new Error(`Fichier modifi\xE9 : ${name}`);
  return manifest;
}

// apps/desktop/src/update/versions.ts
var MAX_ATTEMPTS = 2;
function readState(versionsDir2) {
  const list = (x) => Array.isArray(x) ? x.filter(isVersion) : [];
  try {
    const s = JSON.parse(import_node_fs2.default.readFileSync(import_node_path3.default.join(versionsDir2, "state.json"), "utf8"));
    const attempts = Object.fromEntries(Object.entries(s.attempts ?? {}).filter(([v, n]) => isVersion(v) && Number.isInteger(n)));
    return { auto: s.auto !== false, good: list(s.good), bad: list(s.bad), attempts, rolledBackFrom: isVersion(s.rolledBackFrom) ? s.rolledBackFrom : null };
  } catch {
    return { auto: true, good: [], bad: [], attempts: {}, rolledBackFrom: null };
  }
}
function updateState(versionsDir2, change) {
  const s = readState(versionsDir2);
  change(s);
  import_node_fs2.default.mkdirSync(versionsDir2, { recursive: true });
  const tmp = import_node_path3.default.join(versionsDir2, "state.json.tmp");
  import_node_fs2.default.writeFileSync(tmp, JSON.stringify(s, null, 2));
  import_node_fs2.default.renameSync(tmp, import_node_path3.default.join(versionsDir2, "state.json"));
  return s;
}
function installedVersions(versionsDir2) {
  try {
    return import_node_fs2.default.readdirSync(versionsDir2, { withFileTypes: true }).filter((d) => d.isDirectory() && isVersion(d.name)).map((d) => d.name).sort((a, b) => compareVersions(b, a));
  } catch {
    return [];
  }
}
function markBad(versionsDir2, version2) {
  updateState(versionsDir2, (s) => {
    if (!s.bad.includes(version2)) s.bad.push(version2);
    s.good = s.good.filter((v) => v !== version2);
    delete s.attempts[version2];
    s.rolledBackFrom = version2;
  });
}
function usable(manifest, electron) {
  return compareVersions(manifest.electron, electron) <= 0;
}
function chooseVersion(o) {
  const bundled = { version: o.bundledVersion, root: o.bundledRoot, bundledVersion: o.bundledVersion, versionsDir: o.versionsDir, trial: false };
  if (!o.publicKey) return bundled;
  for (const v of installedVersions(o.versionsDir)) {
    if (compareVersions(v, o.bundledVersion) <= 0) break;
    const state = readState(o.versionsDir);
    if (state.bad.includes(v)) continue;
    const root2 = import_node_path3.default.join(o.versionsDir, v);
    try {
      if (!usable(verifyInstalled(root2, o.publicKey), o.electron)) continue;
    } catch {
      continue;
    }
    if (state.good.includes(v)) return { ...bundled, version: v, root: root2 };
    if ((state.attempts[v] ?? 0) >= MAX_ATTEMPTS) {
      markBad(o.versionsDir, v);
      continue;
    }
    updateState(o.versionsDir, (s) => {
      s.attempts[v] = (s.attempts[v] ?? 0) + 1;
    });
    return { ...bundled, version: v, root: root2, trial: true };
  }
  return bundled;
}

// apps/desktop/src/boot.ts
var root = process.resourcesPath;
var versionsDir = import_node_path4.default.join(setupUserData(), "versions");
var readJson = (f) => JSON.parse(import_node_fs3.default.readFileSync(f, "utf8"));
var { version } = readJson(import_node_path4.default.join(root, "app", "package.json"));
var info = { version, root, bundledVersion: version, versionsDir, trial: false };
try {
  const { publicKey } = readJson(import_node_path4.default.join(root, "app", "update.json"));
  info = chooseVersion({ bundledVersion: version, bundledRoot: root, versionsDir, publicKey, electron: process.versions.electron });
} catch {
}
globalThis.__gammaBoot = info;
try {
  require(import_node_path4.default.join(info.root, "app", "dist", "main.cjs"));
} catch (e) {
  if (info.root === root) throw e;
  markBad(versionsDir, info.version);
  import_electron2.app.relaunch();
  import_electron2.app.exit(0);
}
