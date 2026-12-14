// Run with node scripts/check-photo-registration.cjs, optionally followed by model IDs.
// Checks the packed assets without a browser. The full visual audit also compares
// head-on renders to the cutout photos after removing margins and ground shadows.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

function load(file) {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), { window }, { filename: file });
  return window;
}

// Last safe row in front-photo pixels, plus that photo’s height. Reverse UVs
// share the normalized crop even when stored at a different resolution.
// Update these landmarks if the source crops are replaced.
const lastFaceRow = {
  'spitfire-w': [633, 978], 'flash-ft': [667, 1017], 'coral-w': [593, 901],
  j3cr: [670, 1067], frost: [684, 1060], swift: [705, 1051],
  'coral-hyb': [617, 916], 'coral-e': [596, 911], 'coral-flat-e': [1011, 1552], 'spitfire-e': [637, 969],
  inferno2: [478, 740], cannon: [1121, 1738], 'vsol-el': [681, 1015],
  flash: [688, 1022], jade: [650, 1022], q2: [680, 1027],
  m105: [647, 1009], j6cr: [696, 1075], j2cr: [756, 1167],
  vapor: [1400, 2081], hurache: [796, 1236], ultre: [816, 1223],
  jelly: [805, 1202], 'echo-e': [1291, 1940], 'cmd-hyb': [809, 1190],
  'cmd-el': [822, 1208], 'aura-hyb': [728, 1101],
};

function values(part) {
  const b = Buffer.from(part.v, 'base64');
  const Type = part.quantized ? Int16Array : Float32Array;
  return new Type(b.buffer, b.byteOffset, b.length / Type.BYTES_PER_ELEMENT);
}

function check(id, entry) {
  assert(fs.existsSync(path.join(root, entry.thumbnail.split('?')[0])), 'Missing reference image');
  const model = load('models/' + id + '.js').PADDLE_LAB_MODELS[id];
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  for (const part of model.parts) {
    if (part.group === 'ball') continue;
    const v = values(part);
    const unit = part.quantized ? 1 / 40 : 1000;
    for (let i = 0; i < v.length; i += 8) {
      left = Math.min(left, v[i] * unit);
      right = Math.max(right, v[i] * unit);
      bottom = Math.min(bottom, v[i + 1] * unit);
      top = Math.max(top, v[i + 1] * unit);
    }
  }
  // The viewer separately applies its physical measurement calibration.
  // Some native traces (notably Coral) have their own pre-calibration widths.
  const sourceWidth = model.spec?.nominalDimensionsMM?.width ?? entry.width * 25.4;
  assert(Math.abs(right - left - sourceWidth) <= 0.051, 'Native width differs from the source');
  assert(Math.abs(top - bottom - entry.length * 25.4) <= 0.051, 'Length differs from the source');

  if (!Object.hasOwn(lastFaceRow, id)) return;
  const [limit, height] = lastFaceRow[id];
  const faces = model.parts.filter(p => /\b(front|reverse) face\b/i.test(p.name));
  assert.equal(faces.length, 2, 'Expected two faces');
  const collar = model.parts.find(p => p.name.startsWith('Stock finishing collar'));
  assert(collar && Math.abs(collar.bounds[1][1] * 1000 - entry.handleToBandMm) <= 0.025, 'Collar position');
  for (const face of faces) {
    const v = values(face);
    let low = Infinity, last = -Infinity;
    for (let i = 0; i < v.length; i += 8) {
      low = Math.min(low, v[i + 1] * (face.quantized ? 1 / 40 : 1000));
      last = Math.max(last, v[i + 7] * height / (face.quantized ? 32767 : 1));
    }
    assert(Math.abs(low - entry.handleToBandMm) <= 0.025, 'Face does not meet collar');
    assert(last <= limit && last >= limit - 2, face.name + ' ends at photo row ' + last.toFixed(2));
  }
}

const catalog = load('js/catalog.js').PADDLE_LAB_CATALOG;
const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(catalog);
let failed = 0;
for (const id of ids) {
  try {
    assert(Object.hasOwn(catalog, id), 'Unknown model');
    check(id, catalog[id]);
  } catch (error) {
    failed++;
    console.error(id, error.message);
  }
}
console.log('Checked', ids.length, 'model sizes and references,',
  ids.filter(id => Object.hasOwn(lastFaceRow, id)).length, 'photo cutoffs,', failed, 'failed.');
if (failed) process.exitCode = 1;
