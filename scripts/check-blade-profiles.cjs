// Run with node scripts/check-blade-profiles.cjs [model-id ...] from the site checkout.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const samplesPerMm = 8;
const toleranceMm = 0.05; // Two position increments on the packed meshes.
const maxNeckTurn = 25; // Degrees between adjacent 1 mm spans of the shoulder.

function load(file) {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), { window }, { filename: file });
  return window;
}

function unpack(encoded, Type) {
  const bytes = Buffer.from(encoded, 'base64');
  return new Type(bytes.buffer, bytes.byteOffset, bytes.length / Type.BYTES_PER_ELEMENT);
}

function checkBlade(model, bandMm) {
  assert(Number.isFinite(bandMm) && bandMm > 0, 'Missing handle height');
  // Measure in native mesh mm. The viewer scales both sides equally.
  // Start at the collar so raised seams on spiral grip wraps are excluded.
  const bottom = Math.ceil(bandMm * samplesPerMm);
  const left = [], right = [], holeLeft = [], holeRight = [];
  for (const part of model.parts) {
    if (part.group === 'ball') continue;
    // A centered outer guard can hide a displaced opening on an open-throat blade.
    const opening = /open.*throat.*inner wall/i.test(part.name);
    const L = opening ? holeLeft : left;
    const R = opening ? holeRight : right;
    const v = unpack(part.v, part.quantized ? Int16Array : Float32Array);
    const triangles = unpack(part.i, Uint16Array);
    const mm = part.quantized ? 1 / 40 : 1000;
    assert.equal(v.length % 8, 0);
    assert.equal(triangles.length % 3, 0);
    assert(triangles.every(index => index * 8 < v.length), 'Invalid mesh index');

    // Intersect triangle edges with horizontal scanlines. Comparing vertex
    // pairs alone misses asymmetric meshes with different triangulations.
    function edge(a, b) {
      const y = v[a + 1] * mm * samplesPerMm;
      const end = v[b + 1] * mm * samplesPerMm;
      if (end <= y || end < bottom) return;
      const x = v[a] * mm;
      const dx = (v[b] - v[a]) * mm / (end - y);
      for (let row = Math.max(bottom, Math.ceil(y)); row <= end; row++) {
        const at = x + (row - y) * dx;
        const i = row - bottom;
        if (L[i] === undefined || -at > L[i]) L[i] = -at;
        if (R[i] === undefined || at > R[i]) R[i] = at;
      }
    }
    for (let j = 0; j < triangles.length; j += 3) {
      const a = triangles[j] * 8, b = triangles[j + 1] * 8, c = triangles[j + 2] * 8;
      edge(a, b); edge(b, a);
      edge(b, c); edge(c, b);
      edge(c, a); edge(a, c);
    }
  }

  const d = samplesPerMm;
  assert(left.length > 56 * d, 'Incomplete blade');
  let mismatch = 0, turn = 0;
  for (let i = 0; i < left.length; i++) {
    assert(Number.isFinite(left[i] + right[i]), 'Gap in the blade outline');
    // A 180 degree turn about the handle maps x to -x. The visible
    // footprints should therefore match without translating either view.
    mismatch = Math.max(mismatch, Math.abs(left[i] - right[i]));
    if (holeLeft[i] !== undefined) {
      mismatch = Math.max(mismatch, Math.abs(holeLeft[i] - holeRight[i]));
    }
    if (i < d || i > 55 * d) continue;
    for (const radius of [left, right]) {
      const before = Math.atan(radius[i] - radius[i - d]);
      const after = Math.atan(radius[i + d] - radius[i]);
      turn = Math.max(turn, Math.abs(after - before) * 180 / Math.PI);
    }
  }
  return { mismatch, turn };
}

const catalog = load('js/catalog.js').PADDLE_LAB_CATALOG;
const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(catalog);
let failures = 0;
for (const id of ids) {
  assert(Object.hasOwn(catalog, id), 'Unknown paddle ' + id);
  const model = load('models/' + id + '.js').PADDLE_LAB_MODELS[id];
  const { mismatch, turn } = checkBlade(model, catalog[id].handleToBandMm);
  if (mismatch > toleranceMm || turn > maxNeckTurn) {
    console.error(id, 'mirror difference', mismatch.toFixed(3), 'mm, neck turn', turn.toFixed(1), 'degrees');
    failures++;
  }
}
console.log('Checked', ids.length, 'blade profiles,', failures, 'failed.');
if (failures) process.exitCode = 1;
