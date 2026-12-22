// QR codes, ISO/IEC 18004: byte mode, error correction level M, which survives about 15% damage.

/** By version, from 1. */
const CHECK_BYTES = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, ...Array<number>(19).fill(28)];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
/** The two bits that stand for level M are 00, so only the mask is left in the format number. */
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Room for data and check bytes together, in bits. */
function countRawBits(version: number): number {
  let bits = (16 * version + 128) * version + 64;
  if (2 <= version) {
    const align = Math.floor(version / 7) + 2;
    bits -= (25 * align - 10) * align - 55;
    if (7 <= version) bits -= 36;
  }
  return bits;
}

const countDataBytes = (version: number) =>
  Math.floor(countRawBits(version) / 8) - CHECK_BYTES[version - 1] * BLOCKS[version - 1];

function multiply(a: number, b: number): number {
  let product = 0;
  for (let bit = 7; 0 <= bit; bit--) product = ((product << 1) ^ ((product >>> 7) * 0x11d)) ^ (((b >>> bit) & 1) * a);
  return product;
}

/** Reed-Solomon check bytes for one block. */
function getCheckBytes(data: number[], degree: number): number[] {
  const divisor = Array<number>(degree).fill(0);
  divisor[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    root = multiply(root, 2);
  }
  const rest = Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ (rest.shift() as number);
    rest.push(0);
    divisor.forEach((coefficient, i) => (rest[i] ^= multiply(coefficient, factor)));
  }
  return rest;
}

/** Splits the data into blocks, adds check bytes and weaves the blocks together. */
function weave(data: number[], version: number): number[] {
  const blockCount = BLOCKS[version - 1];
  const checkLength = CHECK_BYTES[version - 1];
  const raw = Math.floor(countRawBits(version) / 8);
  const shortCount = blockCount - (raw % blockCount);
  const shortLength = Math.floor(raw / blockCount) - checkLength;
  const blocks: number[][] = [];
  for (let i = 0, start = 0; i < blockCount; i++) {
    const length = shortLength + (i < shortCount ? 0 : 1);
    blocks.push(data.slice(start, start + length));
    start += length;
  }
  const checks = blocks.map((block) => getCheckBytes(block, checkLength));
  const take = (parts: number[][], length: number) =>
    Array.from({ length }, (_, i) => parts.map((part) => part[i])).flat().filter((byte) => byte !== undefined);
  return [...take(blocks, shortLength + 1), ...take(checks, checkLength)];
}

/** Rows of dark and light squares, or null when the text is too long for any code (2,331 bytes). */
export function encodeQr(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  const headerBits = (version: number) => 4 + (version < 10 ? 8 : 16);
  let version = 1;
  while (countDataBytes(version) * 8 < headerBits(version) + bytes.length * 8) if (40 < ++version) return null;

  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; 0 <= i; i--) bits.push((value >>> i) & 1);
  };
  push(4, 4);
  push(bytes.length, headerBits(version) - 4);
  bytes.forEach((byte) => push(byte, 8));
  const capacity = countDataBytes(version) * 8;
  push(0, Math.min(4, capacity - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));

  const size = version * 4 + 17;
  const dark = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const isFixed = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const fix = (x: number, y: number, isDark: boolean) => {
    if (x < 0 || y < 0 || size <= x || size <= y) return;
    dark[y][x] = isDark;
    isFixed[y][x] = true;
  };

  for (let i = 0; i < size; i++) {
    fix(6, i, i % 2 === 0);
    fix(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        fix(cx + dx, cy + dy, ring !== 2 && ring !== 4);
      }
    }
  }
  const alignCount = version === 1 ? 0 : Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + alignCount * 3 + 5) / (alignCount * 4 - 4)) * 2;
  const places = Array.from({ length: alignCount }, (_, i) => (i === 0 ? 6 : size - 7 - (alignCount - 1 - i) * step));
  places.forEach((cx, i) =>
    places.forEach((cy, j) => {
      const isInCorner = (i === 0 && j === 0) || (i === 0 && j === alignCount - 1) || (i === alignCount - 1 && j === 0);
      if (isInCorner) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) fix(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    })
  );

  const drawFormat = (mask: number) => {
    let rest = mask;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const format = ((mask << 10) | rest) ^ 0x5412;
    const bit = (i: number) => ((format >>> i) & 1) === 1;
    for (let i = 0; i < 15; i++) {
      // Round the first corner, skipping the timing line. The second copy is split over the other two corners.
      if (i < 8) fix(8, i < 6 ? i : i + 1, bit(i));
      else fix(i === 8 ? 7 : 14 - i, 8, bit(i));
      if (i < 8) fix(size - 1 - i, 8, bit(i));
      else fix(8, size - 15 + i, bit(i));
    }
    fix(8, size - 8, true);
  };
  drawFormat(0);
  if (7 <= version) {
    let rest = version;
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
    const number = (version << 12) | rest;
    for (let i = 0; i < 18; i++) {
      const isDark = ((number >>> i) & 1) === 1;
      fix(size - 11 + (i % 3), Math.floor(i / 3), isDark);
      fix(Math.floor(i / 3), size - 11 + (i % 3), isDark);
    }
  }

  // Two columns at a time, from the right, up and down in turn.
  const stream = weave(data, version);
  let next = 0;
  for (let right = size - 1; 1 <= right; right -= 2) {
    if (right === 6) right = 5;
    for (let row = 0; row < size; row++) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - row : row;
      for (const x of [right, right - 1]) {
        if (isFixed[y][x]) continue;
        dark[y][x] = (((stream[next >>> 3] ?? 0) >>> (7 - (next & 7))) & 1) === 1;
        next++;
      }
    }
  }

  let best = dark;
  let bestPenalty = Infinity;
  MASKS.forEach((isFlipped, mask) => {
    drawFormat(mask);
    const masked = dark.map((row, y) => row.map((cell, x) => cell !== (!isFixed[y][x] && isFlipped(x, y))));
    const penalty = scorePenalty(masked);
    if (penalty < bestPenalty) [best, bestPenalty] = [masked, penalty];
  });
  return best;
}

/** How hard a pattern is to read: long runs, solid blocks, lookalikes of the corners, and too much of one shade. */
function scorePenalty(cells: boolean[][]): number {
  const size = cells.length;
  let penalty = 0;
  let darkCount = 0;
  const lines = [...cells, ...cells.map((_, x) => cells.map((row) => row[x]))];
  for (const line of lines) {
    const text = line.map(Number).join('');
    for (const [run] of text.matchAll(/0{5,}|1{5,}/g)) penalty += run.length - 2;
    for (const finder of ['10111010000', '00001011101']) {
      for (let at = text.indexOf(finder); at !== -1; at = text.indexOf(finder, at + 1)) penalty += 40;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (cells[y][x]) darkCount++;
      const isBlock = cells[y][x] === cells[y][x + 1] && cells[y][x] === cells[y + 1]?.[x] && cells[y][x] === cells[y + 1]?.[x + 1];
      if (isBlock) penalty += 3;
    }
  }
  return penalty + Math.floor(Math.abs((darkCount * 20) / size ** 2 - 10)) * 10;
}
