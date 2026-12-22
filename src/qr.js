/*
 * Pure JavaScript QR Code generator — no external dependencies.
 * Byte mode, error correction level M, versions 1–10 (up to 213 UTF-8 bytes).
 * Follows ISO/IEC 18004: finder/timing/alignment patterns, Reed–Solomon ECC,
 * BCH format & version information, and all 8 data masks with penalty scoring.
 *
 * Exposes: qrBuild(text) -> boolean matrix | null, qrSvg(text, opts) -> SVG string | null
 */

const QR_ECC_M = {
  1:  { ec: 10, blocks: [[1, 16]] },
  2:  { ec: 16, blocks: [[1, 28]] },
  3:  { ec: 26, blocks: [[1, 44]] },
  4:  { ec: 18, blocks: [[2, 32]] },
  5:  { ec: 24, blocks: [[2, 43]] },
  6:  { ec: 16, blocks: [[4, 27]] },
  7:  { ec: 18, blocks: [[4, 31]] },
  8:  { ec: 22, blocks: [[2, 38], [2, 39]] },
  9:  { ec: 22, blocks: [[3, 36], [2, 37]] },
  10: { ec: 26, blocks: [[4, 43], [1, 44]] },
};

const QR_ALIGN = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
  6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};

function qrGetBit(x, i) {
  return ((x >>> i) & 1) !== 0;
}

function qrRsMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function qrRsDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = qrRsMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = qrRsMul(root, 2);
  }
  return result;
}

function qrRsRemainder(data, divisor) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    for (let i = 0; i < divisor.length; i++) result[i] ^= qrRsMul(divisor[i], factor);
  }
  return result;
}

function qrDataCodewordCount(version) {
  let n = 0;
  for (const [count, cw] of QR_ECC_M[version].blocks) n += count * cw;
  return n;
}

function qrChooseVersion(byteLen) {
  for (let v = 1; v <= 10; v++) {
    const cci = v <= 9 ? 8 : 16;
    if (4 + cci + byteLen * 8 <= qrDataCodewordCount(v) * 8) return v;
  }
  return null;
}

function qrBuildDataCodewords(bytes, version) {
  const dataCw = qrDataCodewordCount(version);
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const capBits = dataCw * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    out.push(v);
  }
  const pad = [0xec, 0x11];
  let p = 0;
  while (out.length < dataCw) out.push(pad[p++ % 2]);
  return out;
}

function qrBuildCodewords(bytes, version) {
  const info = QR_ECC_M[version];
  const data = qrBuildDataCodewords(bytes, version);
  const blocks = [];
  let offset = 0;
  let maxDataLen = 0;
  for (const [count, cw] of info.blocks) {
    for (let i = 0; i < count; i++) {
      const d = data.slice(offset, offset + cw);
      offset += cw;
      blocks.push({ data: d, ecc: qrRsRemainder(d, qrRsDivisor(info.ec)) });
      if (cw > maxDataLen) maxDataLen = cw;
    }
  }
  const out = [];
  for (let i = 0; i < maxDataLen; i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  for (let i = 0; i < info.ec; i++) for (const b of blocks) out.push(b.ecc[i]);
  return out;
}

function qrMaskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return false;
  }
}

function qrPenalty(m) {
  const n = m.length;
  let score = 0;
  // Rule 1: runs of 5+ same-colour modules in a row/column.
  for (let y = 0; y < n; y++) {
    let run = 1;
    for (let x = 1; x < n; x++) {
      if (m[y][x] === m[y][x - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
      else run = 1;
    }
  }
  for (let x = 0; x < n; x++) {
    let run = 1;
    for (let y = 1; y < n; y++) {
      if (m[y][x] === m[y - 1][x]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
      else run = 1;
    }
  }
  // Rule 2: 2x2 blocks of the same colour.
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
    }
  }
  // Rule 3: finder-like 1:1:3:1:1 patterns with 4 light modules on either side.
  const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const matches = (get, base) => {
    let a = true, b = true;
    for (let i = 0; i < 11; i++) {
      const v = get(base + i);
      if (v !== p1[i]) a = false;
      if (v !== p2[i]) b = false;
    }
    return (a ? 1 : 0) + (b ? 1 : 0);
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x <= n - 11; x++) score += 40 * matches((i) => m[y][i], x);
  }
  for (let x = 0; x < n; x++) {
    for (let y = 0; y <= n - 11; y++) score += 40 * matches((i) => m[i][x], y);
  }
  // Rule 4: dark/light balance.
  let dark = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dark += m[y][x];
  const total = n * n;
  const k = Math.floor(Math.abs(dark * 100 / total - 50) / 5);
  score += k * 10;
  return score;
}

function qrBuild(text) {
  const bytes = new TextEncoder().encode(String(text));
  const version = qrChooseVersion(bytes.length);
  if (!version) return null;
  const size = version * 4 + 17;
  const codewords = qrBuildCodewords(bytes, version);
  const base = Array.from({ length: size }, () => new Array(size).fill(0));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFunc = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    base[y][x] = dark ? 1 : 0;
    isFunc[y][x] = true;
  };

  // Finder patterns (with separators).
  const finder = (cx, cy) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const inFinder = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        const dist = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        setFunc(x, y, inFinder && (dist === 3 || dist <= 1));
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);

  // Timing patterns.
  for (let i = 8; i < size - 8; i++) {
    setFunc(i, 6, i % 2 === 0);
    setFunc(6, i, i % 2 === 0);
  }

  // Alignment patterns.
  const pos = QR_ALIGN[version];
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
      const cx = pos[i], cy = pos[j];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunc(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // Format information (ECC level M = 0b00) — also reserves the format modules + dark module.
  const drawFormatBits = (mask) => {
    const data = mask; // (ECL_M << 3) | mask, ECL_M = 0
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) setFunc(8, i, qrGetBit(bits, i));
    setFunc(8, 7, qrGetBit(bits, 6));
    setFunc(8, 8, qrGetBit(bits, 7));
    setFunc(7, 8, qrGetBit(bits, 8));
    for (let i = 9; i < 15; i++) setFunc(14 - i, 8, qrGetBit(bits, i));
    for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, qrGetBit(bits, i));
    for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, qrGetBit(bits, i));
    setFunc(8, size - 8, true);
  };
  drawFormatBits(0);

  // Version information (versions 7+).
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = qrGetBit(bits, i);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data bits in zig-zag columns, skipping the vertical timing column.
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunc[y][x] && bitIndex < codewords.length * 8) {
          base[y][x] = qrGetBit(codewords[bitIndex >>> 3], 7 - (bitIndex & 7)) ? 1 : 0;
          bitIndex++;
        }
      }
    }
  }

  // Choose the lowest-penalty mask.
  let best = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.map((row) => row.slice());
    const isF = isFunc.map((row) => row.slice());
    // Build a function-aware mask setter for format bits without mutating the shared isFunc.
    const drawFormat = (mk) => {
      const data = mk;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((data << 10) | rem) ^ 0x5412;
      const set = (x, y, dark) => { m[y][x] = dark ? 1 : 0; };
      for (let i = 0; i <= 5; i++) set(8, i, qrGetBit(bits, i));
      set(8, 7, qrGetBit(bits, 6));
      set(8, 8, qrGetBit(bits, 7));
      set(7, 8, qrGetBit(bits, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, qrGetBit(bits, i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, qrGetBit(bits, i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, qrGetBit(bits, i));
      set(8, size - 8, true);
    };
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isF[y][x] && qrMaskBit(mask, x, y)) m[y][x] ^= 1;
      }
    }
    drawFormat(mask);
    const sc = qrPenalty(m);
    if (sc < bestScore) { bestScore = sc; best = m; }
  }
  return best;
}

function qrSvg(text, opts) {
  opts = opts || {};
  const m = qrBuild(text);
  if (!m) return null;
  const n = m.length;
  const margin = opts.margin === undefined ? 4 : opts.margin;
  const total = n + margin * 2;
  const fg = opts.fg || "#000000";
  const bg = opts.bg || "#ffffff";
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (m[y][x]) d += "M" + (x + margin) + "," + (y + margin) + "h1v1h-1z";
    }
  }
  const px = opts.size || 512;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 ' + total + ' ' + total +
    '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="' + total + '" height="' + total +
    '" fill="' + bg + '"/><path d="' + d + '" fill="' + fg + '"/></svg>';
}
