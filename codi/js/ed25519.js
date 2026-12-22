// Verificacao de assinatura Ed25519 (RFC 8032) em JavaScript puro (BigInt). Sem dependencias.
// A assinatura e feita pelo vendedor (tools/gerar-licenca.mjs); aqui so se confere.
const P = 2n ** 255n - 19n;
const L = 2n ** 252n + 27742317777372353535851937790883648493n;
const mod = (a, m = P) => ((a % m) + m) % m;
function pow(b, e, m = P) { let r = 1n; b = mod(b, m); while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; }
const inv = (x) => pow(x, P - 2n);
const D = mod(-121665n * inv(121666n));
const I = pow(2n, (P - 1n) / 4n);

function recoverX(y, sign) {
  if (y >= P) return null;
  const x2 = mod((y * y - 1n) * inv(D * y * y + 1n));
  if (x2 === 0n) return sign ? null : 0n;
  let x = pow(x2, (P + 3n) / 8n);
  if (mod(x * x - x2) !== 0n) x = mod(x * I);
  if (mod(x * x - x2) !== 0n) return null;
  if ((x & 1n) !== BigInt(sign)) x = P - x;
  return x;
}
const By = mod(4n * inv(5n));
const Bx = recoverX(By, 0);
const G = [Bx, By, 1n, mod(Bx * By)];
const ZERO = [0n, 1n, 1n, 0n];

function add(p, q) {
  const A = mod((p[1] - p[0]) * (q[1] - q[0])), B = mod((p[1] + p[0]) * (q[1] + q[0]));
  const C = mod(2n * p[3] * q[3] * D), Dd = mod(2n * p[2] * q[2]);
  const E = B - A, F = Dd - C, Gg = Dd + C, H = B + A;
  return [mod(E * F), mod(Gg * H), mod(F * Gg), mod(E * H)];
}
function mul(p, e) { let q = ZERO; while (e > 0n) { if (e & 1n) q = add(q, p); p = add(p, p); e >>= 1n; } return q; }
const eq = (p, q) => mod(p[0] * q[2] - q[0] * p[2]) === 0n && mod(p[1] * q[2] - q[1] * p[2]) === 0n;

const leInt = (b) => { let n = 0n; for (let i = b.length - 1; i >= 0; i--) n = (n << 8n) | BigInt(b[i]); return n; };
function decode(b) {
  const y = leInt(b) & ((1n << 255n) - 1n);
  const x = recoverX(y, b[31] >> 7);
  if (x === null) return null;
  return [x, y, 1n, mod(x * y)];
}
async function sha512(bytes) { return new Uint8Array(await crypto.subtle.digest('SHA-512', bytes)); }

export async function verificar(assinatura, msg, pk) {
  try {
    if (assinatura.length !== 64 || pk.length !== 32) return false;
    const R = decode(assinatura.subarray(0, 32)), A = decode(pk);
    if (!R || !A) return false;
    const S = leInt(assinatura.subarray(32));
    if (S >= L) return false;
    const buf = new Uint8Array(64 + msg.length);
    buf.set(assinatura.subarray(0, 32), 0); buf.set(pk, 32); buf.set(msg, 64);
    const h = leInt(await sha512(buf)) % L;
    return eq(mul(G, S), add(R, mul(A, h)));
  } catch { return false; }
}
