const WEIGHTS = { foot: 0.4, color: 0.25, pattern: 0.2, age: 0.15 };

// Your sock. Change these to change who you can match with.
export const DEFAULT_USER_SOCK = {
  foot: "left",
  age: 2,
  art: { color: "#4f8cff", pattern: "stripes" },
};

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorSimilarity(a, b) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const dist = Math.hypot(r1 - r2, g1 - g2, b1 - b2);
  return Math.max(0, 1 - dist / 300);
}

function patternSimilarity(a, b) {
  if (a === b) return 1;
  if (a === "solid" || b === "solid") return 0.5;
  return 0.25;
}

// Stable 0..1 number from a string, so each sock's pickiness never changes
function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export const pickiness = (sock) => 0.5 + hash01(sock.id) * 0.25; // 0.50 to 0.75

export function evaluate(userSock, sock) {
  const parts = {
    foot: userSock.foot !== sock.foot ? 1 : 0,
    color: colorSimilarity(userSock.art.color, sock.art?.color ?? "#888888"),
    pattern: patternSimilarity(userSock.art.pattern, sock.art?.pattern ?? "solid"),
    age: 1 - Math.min(Math.abs(userSock.age - sock.age), 10) / 10,
  };
  const score = Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + parts[k] * w, 0);
  return {
    parts,
    compatibility: Math.round(score * 100),
    threshold: Math.round(pickiness(sock) * 100),
    likesBack: score >= pickiness(sock),
  };
}

// history = [{ sockId, liked, compatibility, likesBack }]
export function computeStats(history) {
  const swipes = history.length;
  const likes = history.filter((h) => h.liked).length;
  const matches = history.filter((h) => h.liked && h.likesBack).length;
  const missed = history.filter((h) => !h.liked && h.likesBack).length;
  const correct = history.filter((h) => h.liked === h.likesBack).length;
  const pct = (n, d) => (d === 0 ? 0 : (n / d) * 100);

  return {
    swipes,
    likes,
    matches,
    missed,
    matchRate: pct(matches, likes),
    likeRate: pct(likes, swipes),
    accuracy: pct(correct, swipes),
    avgCompat: swipes
      ? Math.round(history.reduce((s, h) => s + h.compatibility, 0) / swipes)
      : 0,
  };
}

export const formatRate = (s) => (s.likes === 0 ? "—" : `${s.matchRate.toFixed(1)}%`);

export function commentary(s) {
  if (s.swipes === 0) return "No data yet. The algorithm is warming up its lint.";
  if (s.likes === 0) return "You haven't liked anyone yet. The socks are starting to talk.";
  if (s.matches === 0) return `${s.likes} likes, 0 matches. Sock dating is brutal.`;
  if (s.matchRate >= 60) return "Strong match rate. Suspiciously strong. Are you a sock?";
  if (s.matchRate >= 30) return "Solid numbers. For a sock dating app. For humans, nothing.";
  return "Low match rate. Typical, and statistically on brand.";
}