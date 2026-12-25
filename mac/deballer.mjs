// mac/deballer.src.ts
import fs2 from "node:fs";
import path2 from "node:path";

// apps/desktop/src/update/package.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
var INSTALLED_MANIFEST = "gamma-update.json";
var MAX_PACKAGE = 80 * 1024 * 1024;
var MAX_UNPACKED = 300 * 1024 * 1024;
var VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
var HASH = /^[0-9a-f]{64}$/;
var FILE = /^(?:(?:app|core|ui)\/(?:[A-Za-z0-9_@-][A-Za-z0-9._@-]*\/)*[A-Za-z0-9_@-][A-Za-z0-9._@-]*|icon\.png)$/;
var REQUIRED = ["app/dist/main.cjs", "app/dist/preload.cjs", "core/core.mjs", "ui/index.html"];
function sha256(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}
function isVersion(v) {
  return typeof v === "string" && VERSION.test(v);
}
function openManifest(text2, publicKey2) {
  let payload;
  let signature;
  try {
    const o = JSON.parse(text2);
    if (typeof o.payload !== "string" || typeof o.signature !== "string") throw new Error();
    payload = Buffer.from(o.payload, "base64");
    signature = Buffer.from(o.signature, "base64");
  } catch {
    throw new Error("Fichier de mise \xE0 jour illisible.");
  }
  const key = crypto.createPublicKey({ key: Buffer.from(publicKey2, "base64"), format: "der", type: "spki" });
  if (key.asymmetricKeyType !== "ed25519" || !crypto.verify(null, payload, key, signature)) throw new Error("Signature invalide : mise \xE0 jour refus\xE9e.");
  return checkManifest(JSON.parse(payload.toString("utf8")));
}
function checkManifest(input2) {
  const bad = (why) => {
    throw new Error(`Mise \xE0 jour refus\xE9e : ${why}.`);
  };
  const m2 = input2;
  if (!m2 || m2.format !== 1) return bad("format inconnu");
  if (!isVersion(m2.version) || !isVersion(m2.electron)) return bad("num\xE9ro de version invalide");
  if (!Array.isArray(m2.notes) || m2.notes.length > 50 || m2.notes.some((n) => typeof n !== "string" || n.length > 500)) return bad("notes invalides");
  if (!m2.package || m2.package.name !== `gamma-app-${m2.version}.pack` || !HASH.test(m2.package.sha256) || !Number.isInteger(m2.package.size) || m2.package.size <= 0 || m2.package.size > MAX_PACKAGE) return bad("paquet invalide");
  const files = Object.entries(m2.files ?? {});
  if (!files.length || files.length > 5e3 || files.some(([f, h]) => !FILE.test(f) || f.length > 180 || !HASH.test(h))) return bad("liste de fichiers invalide");
  if (REQUIRED.some((f) => !m2.files[f])) return bad("fichiers manquants");
  return m2;
}
function installPackage(versionsDir, manifestText, publicKey2, data) {
  const manifest = openManifest(manifestText, publicKey2);
  if (data.length !== manifest.package.size || sha256(data) !== manifest.package.sha256) throw new Error("T\xE9l\xE9chargement ab\xEEm\xE9 : mise \xE0 jour refus\xE9e.");
  const { files } = JSON.parse(zlib.gunzipSync(data, { maxOutputLength: MAX_UNPACKED }).toString("utf8"));
  const names = Object.keys(files);
  if (names.length !== Object.keys(manifest.files).length) throw new Error("Mise \xE0 jour refus\xE9e : contenu inattendu.");
  const dest2 = path.join(versionsDir, manifest.version);
  const tmp = `${dest2}.tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const name of names) {
    const buf = Buffer.from(files[name], "base64");
    if (!Object.hasOwn(manifest.files, name) || sha256(buf) !== manifest.files[name]) {
      fs.rmSync(tmp, { recursive: true, force: true });
      throw new Error(`Mise \xE0 jour refus\xE9e : fichier inattendu (${name.slice(0, 80)}).`);
    }
    const target = path.join(tmp, ...name.split("/"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buf);
  }
  fs.writeFileSync(path.join(tmp, INSTALLED_MANIFEST), manifestText);
  fs.rmSync(dest2, { recursive: true, force: true });
  fs.renameSync(tmp, dest2);
  return dest2;
}

// mac/deballer.src.ts
var [input, dest, ask] = process.argv.slice(2);
var { publicKey } = JSON.parse(fs2.readFileSync(path2.join(import.meta.dirname, "update.json"), "utf8"));
var text = fs2.readFileSync(path2.join(input, "gamma-update.json"), "utf8");
var m = openManifest(text, publicKey);
if (!fs2.existsSync(path2.join(dest, m.version))) installPackage(dest, text, publicKey, fs2.readFileSync(path2.join(input, m.package.name)));
console.log(ask === "electron" ? m.electron : m.version);
