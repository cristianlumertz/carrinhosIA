const TWO_PI = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function normalizeAngle(angle) {
  let result = angle;
  while (result > Math.PI) result -= TWO_PI;
  while (result < -Math.PI) result += TWO_PI;
  return result;
}

function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y;
}

function cross(a, b) {
  return a.x * b.y - a.y * b.x;
}

function subtract(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scale(v, amount) {
  return { x: v.x * amount, y: v.y * amount };
}

function normalize(v) {
  const length = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / length, y: v.y / length };
}

function pointOnSegmentProgress(point, a, b) {
  const ab = subtract(b, a);
  const lengthSq = dot(ab, ab) || 1;
  return clamp(dot(subtract(point, a), ab) / lengthSq, 0, 1);
}

function distancePointToSegment(point, a, b) {
  const t = pointOnSegmentProgress(point, a, b);
  const projected = {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t)
  };
  return {
    distance: distance(point, projected),
    point: projected,
    t
  };
}

function raySegmentIntersection(rayStart, rayEnd, segA, segB) {
  const r = subtract(rayEnd, rayStart);
  const s = subtract(segB, segA);
  const denominator = cross(r, s);
  if (Math.abs(denominator) < 0.000001) return null;

  const qp = subtract(segA, rayStart);
  const t = cross(qp, s) / denominator;
  const u = cross(qp, r) / denominator;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;

  return {
    x: rayStart.x + r.x * t,
    y: rayStart.y + r.y * t,
    offset: t
  };
}

function segmentIntersection(a, b, c, d) {
  return raySegmentIntersection(a, b, c, d);
}

function rect(x, y, width, height) {
  return { x, y, width, height };
}

function rectContainsPoint(rectangle, point) {
  return point.x >= rectangle.x
    && point.x <= rectangle.x + rectangle.width
    && point.y >= rectangle.y
    && point.y <= rectangle.y + rectangle.height;
}

function rectSegments(rectangle) {
  const p1 = { x: rectangle.x, y: rectangle.y };
  const p2 = { x: rectangle.x + rectangle.width, y: rectangle.y };
  const p3 = { x: rectangle.x + rectangle.width, y: rectangle.y + rectangle.height };
  const p4 = { x: rectangle.x, y: rectangle.y + rectangle.height };
  return [
    { a: p1, b: p2 },
    { a: p2, b: p3 },
    { a: p3, b: p4 },
    { a: p4, b: p1 }
  ];
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function randomGaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TWO_PI * v);
}
