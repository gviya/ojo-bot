// The app's emblem: a lidless eye of fire, drawn for it (no image is copied): a wreath of flame round an iris of molten
// gold with a slit for a pupil, on a tile of black rock. Its colours are fixed, since the tile is dark in both themes;
// hidden from screen readers (the name is written beside it). The flames and the streaks of the iris come from a fixed
// sequence, so the Eye is the same every time. Pure.

// A fixed pseudo-random sequence (Park–Miller).
function sequence(start) {
  let value = start;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}
const f = (n) => n.toFixed(1);
// The streaks of the iris: thin curved strokes from near the pupil outward, light and dark.
function streaks(rnd) {
  let out = "";
  for (let i = 0; i < 120; i++) {
    const turn = rnd() * Math.PI * 2;
    const from = 6 + rnd() * 5;
    const to = 17 + rnd() * 15;
    const bend = (rnd() - 0.5) * 0.5;
    const at = (r, t) => [
      60 + Math.cos(turn + bend * t) * r * 1.75,
      60 + Math.sin(turn + bend * t) * r,
    ];
    const [x0, y0] = at(from, 0);
    const [xm, ym] = at((from + to) / 2, 0.5);
    const [x1, y1] = at(to, 1);
    const dark = rnd() < 0.42;
    out +=
      '<path d="M' +
      f(x0) +
      " " +
      f(y0) +
      "Q" +
      f(xm) +
      " " +
      f(ym) +
      " " +
      f(x1) +
      " " +
      f(y1) +
      '" stroke="' +
      (dark ? "#d94a0c" : "#fff6d0") +
      '" stroke-opacity="' +
      ((dark ? 0.42 : 0.3) + rnd() * 0.25).toFixed(2) +
      '" stroke-width="' +
      (0.35 + rnd() * 0.8).toFixed(2) +
      '"/>';
  }
  return out;
}
// The tongues of the wreath: each leaves the edge of the eye outward, leaning a little upward, longest at the corners.
function tongues(rnd) {
  let out = "";
  const count = 44;
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const ex = 60 + Math.cos(turn) * 38;
    const ey = 60 + Math.sin(turn) * 18;
    let nx = Math.cos(turn) / 38;
    let ny = Math.sin(turn) / 18;
    let size = Math.hypot(nx, ny);
    nx /= size;
    ny = ny / size - 0.25;
    size = Math.hypot(nx, ny);
    nx /= size;
    ny /= size;
    const length = 8 + rnd() * (Math.abs(Math.cos(turn)) > 0.8 ? 16 : 11);
    const width = 2.2 + rnd() * 2.2;
    const [tx, ty] = [ex + nx * length, ey + ny * length];
    const [sx, sy] = [-ny * width, nx * width];
    const cx = ex + nx * length * 0.55 + (rnd() - 0.5) * 4;
    const cy = ey + ny * length * 0.55 + (rnd() - 0.5) * 4;
    out +=
      '<path d="M' +
      f(ex + sx) +
      " " +
      f(ey + sy) +
      "Q" +
      f(cx) +
      " " +
      f(cy) +
      " " +
      f(tx) +
      " " +
      f(ty) +
      "Q" +
      f(cx) +
      " " +
      f(cy) +
      " " +
      f(ex - sx) +
      " " +
      f(ey - sy) +
      'Z" fill="' +
      (rnd() < 0.5 ? "#ff6a10" : "#e03a06") +
      '" opacity="' +
      (0.55 + rnd() * 0.4).toFixed(2) +
      '"/>';
  }
  return out;
}
// The drawing, with its ids prefixed by `id` so that two copies on one page do not share them.
export function emblemSVG(id = "em") {
  const rnd = sequence(11);
  const lines = streaks(rnd);
  const flames = tongues(rnd);
  const url = (name) => "url(#" + id + name + ')"';
  return (
    '<svg class="emblem" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><defs>' +
    '<radialGradient id="' +
    id +
    'Tile" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#2e0b05"/><stop offset=".55" stop-color="#120707"/><stop offset="1" stop-color="#050304"/></radialGradient>' +
    '<radialGradient id="' +
    id +
    'Fire" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".35" stop-color="#ffab33"/><stop offset=".62" stop-color="#f25a0c"/><stop offset=".84" stop-color="#a81e02"/><stop offset="1" stop-color="#4a0600" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="' +
    id +
    'Iris" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffdf0"/><stop offset=".18" stop-color="#ffe7a0"/><stop offset=".5" stop-color="#ffa630"/><stop offset=".8" stop-color="#e8550c"/><stop offset="1" stop-color="#b52c04"/></radialGradient>' +
    '<radialGradient id="' +
    id +
    'Fade" cx="50%" cy="50%" r="50%"><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>' +
    '<mask id="' +
    id +
    'Mask"><ellipse cx="60" cy="60" rx="33" ry="18.5" fill="' +
    url("Fade") +
    "/></mask>" +
    '<filter id="' +
    id +
    'Flame" x="-30%" y="-80%" width="160%" height="260%"><feTurbulence type="fractalNoise" baseFrequency=".035 .07" numOctaves="4" seed="5"/><feDisplacementMap in="SourceGraphic" scale="24" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    '<filter id="' +
    id +
    'Flame2" x="-30%" y="-80%" width="160%" height="260%"><feTurbulence type="fractalNoise" baseFrequency=".06 .13" numOctaves="3" seed="14"/><feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    '<filter id="' +
    id +
    'Tongue" x="-30%" y="-80%" width="160%" height="260%"><feTurbulence type="fractalNoise" baseFrequency=".05 .1" numOctaves="2" seed="21"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".9"/></filter>' +
    '<filter id="' +
    id +
    'Molten" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency=".09 .18" numOctaves="3" seed="2" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 1 0 0 0 0 .55 0 0 0 0 .1 0 0 0 -2.2 1.25" result="spots"/><feComposite in="spots" in2="SourceGraphic" operator="in" result="lit"/><feBlend in="lit" in2="SourceGraphic" mode="multiply"/></filter>' +
    '<filter id="' +
    id +
    'Blur" x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="7"/></filter>' +
    '<filter id="' +
    id +
    'Soft" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>' +
    '<filter id="' +
    id +
    'Fine"><feGaussianBlur stdDeviation=".35"/></filter>' +
    '</defs><rect width="120" height="120" rx="28" fill="' +
    url("Tile") +
    '/><ellipse cx="60" cy="60" rx="54" ry="32" fill="#ff3a00" opacity=".5" filter="' +
    url("Blur") +
    '/><g filter="' +
    url("Tongue") +
    ">" +
    flames +
    '</g><ellipse cx="60" cy="60" rx="50" ry="27" fill="' +
    url("Fire") +
    ' filter="' +
    url("Flame") +
    '/><ellipse cx="60" cy="60" rx="43" ry="22" fill="' +
    url("Fire") +
    ' filter="' +
    url("Flame2") +
    '/><g mask="' +
    url("Mask") +
    '><ellipse cx="60" cy="60" rx="33" ry="18.5" fill="' +
    url("Iris") +
    ' filter="' +
    url("Molten") +
    '/><g filter="' +
    url("Fine") +
    ">" +
    lines +
    '</g></g><ellipse cx="60" cy="60" rx="6.5" ry="20" fill="#fff4c8" opacity=".9" filter="' +
    url("Soft") +
    '/><path d="M60 40.5C62.8 50 62.8 70 60 79.5C57.2 70 57.2 50 60 40.5Z" fill="#070100"/></svg>'
  );
}
export const EMBLEM = emblemSVG();
