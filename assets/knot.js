// Spinning ASCII trefoil knot, coloured along the strand (beige -> blue -> beige).
// The curve (sin t + 2 sin 2t, cos t - 2 cos 2t, -sin 3t) is thickened into a tube,
// rotated, perspective-projected, depth-buffered and shaded with a ramp of characters.
(function () {
  var pre = document.getElementById('knot');
  if (!pre) return;

  var COLS = 64, ROWS = 32, AY = 0.6, D = 3.2, SCALE = 1.5;
  var RAMP = ' .,-~:;=!*#$@';
  var TAU = Math.PI * 2;
  var INK = [215, 207, 191], BLUE = [142, 182, 255];
  var LIGHT = norm([-0.45, 0.6, -0.66]);

  function norm(v) { var m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; }
  function curve(t) {
    return [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t)];
  }
  // A point on the tube: centre line plus a circle in the plane normal to the curve.
  function tube(u, v) {
    var e = 1e-3, c = curve(u), a = curve(u + e), b = curve(u - e);
    var T = norm([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
    var acc = [a[0] - 2 * c[0] + b[0], a[1] - 2 * c[1] + b[1], a[2] - 2 * c[2] + b[2]];
    var d = acc[0] * T[0] + acc[1] * T[1] + acc[2] * T[2];
    var N = norm([acc[0] - d * T[0], acc[1] - d * T[1], acc[2] - d * T[2]]);
    var B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]];
    var r = 0.36, cv = Math.cos(v), sv = Math.sin(v);
    return [c[0] + r * (cv * N[0] + sv * B[0]), c[1] + r * (cv * N[1] + sv * B[1]), c[2] + r * (cv * N[2] + sv * B[2])];
  }

  // Sample the surface once: positions, normals and the position along the strand (0..1).
  var P = [], Nn = [], U = [], NU = 560, NV = 28, e = 1e-3;
  for (var i = 0; i < NU; i++) for (var j = 0; j < NV; j++) {
    var u = TAU * (i + 0.5) / NU, v = TAU * (j + 0.5) / NV;
    var p = tube(u, v), pu = tube(u + e, v), mu = tube(u - e, v), pv = tube(u, v + e), mv = tube(u, v - e);
    var du = [pu[0] - mu[0], pu[1] - mu[1], pu[2] - mu[2]], dv = [pv[0] - mv[0], pv[1] - mv[1], pv[2] - mv[2]];
    P.push(p[0] / 4.2, p[1] / 4.2, p[2] / 4.2);
    var n = norm([du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]);
    Nn.push(n[0], n[1], n[2]);
    U.push((i + 0.5) / NU);
  }

  // 24 colours around the loop, blending beige into blue and back.
  var LEVELS = 24, COLOURS = [];
  for (var q = 0; q < LEVELS; q++) {
    var w = 0.5 - 0.5 * Math.cos(TAU * q / LEVELS);
    COLOURS.push('rgb(' + INK.map(function (c, k) { return Math.round(c + (BLUE[k] - c) * w); }).join(',') + ')');
  }

  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function mul(A, B) {
    var C = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++)
      C.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]);
    return C;
  }

  var lum = new Float32Array(COLS * ROWS), zbuf = new Float32Array(COLS * ROWS), col = new Int8Array(COLS * ROWS);

  function render(t) {
    // Spin in the knot's own plane (z axis), with a gentle wobble about x and y
    // so the over/under crossings show but the knot never turns edge-on.
    var m = mul(mul(rotX(0.5 * Math.sin(t * 0.5)), rotY(0.45 * Math.sin(t * 0.37 + 1))), rotZ(t * 0.35));
    var K = COLS * SCALE;
    lum.fill(0); zbuf.fill(0); col.fill(-1);
    for (var k = 0; k < P.length; k += 3) {
      var x = P[k], y = P[k + 1], z = P[k + 2];
      var X = m[0] * x + m[1] * y + m[2] * z, Y = m[3] * x + m[4] * y + m[5] * z, Z = m[6] * x + m[7] * y + m[8] * z + D;
      var ooz = 1 / Z;
      var sx = (COLS / 2 + K * X * ooz) | 0, sy = (ROWS / 2 - K * Y * ooz * AY) | 0;
      if (sx < 0 || sy < 0 || sx >= COLS || sy >= ROWS) continue;
      var idx = sy * COLS + sx;
      if (ooz <= zbuf[idx]) continue;
      var a = Nn[k], b = Nn[k + 1], c = Nn[k + 2];
      var nx = m[0] * a + m[1] * b + m[2] * c, ny = m[3] * a + m[4] * b + m[5] * c, nz = m[6] * a + m[7] * b + m[8] * c;
      if (nx * X + ny * Y + nz * Z > 0) { nx = -nx; ny = -ny; nz = -nz; }
      var l = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      zbuf[idx] = ooz;
      lum[idx] = l > 0 ? 0.1 + 0.9 * l : 0.07;
      col[idx] = Math.round(U[k / 3] * LEVELS) % LEVELS;
    }
    var html = '', cur = -2, run = '';
    function flush() { if (run) html += cur < 0 ? run : '<span style="color:' + COLOURS[cur] + '">' + run + '</span>'; run = ''; }
    for (var r = 0; r < ROWS; r++) {
      for (var s = 0; s < COLS; s++) {
        var id = r * COLS + s, L = lum[id], cq = L ? col[id] : -1;
        if (cq !== cur) { flush(); cur = cq; }
        run += L ? RAMP[Math.min(12, 1 + (L * 11.99) | 0)] : ' ';
      }
      run += '\n';
    }
    flush();
    pre.innerHTML = html;
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = true, t = 0, last = 0;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(pre);
  }

  render(t);
  if (reduce) return;

  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (visible && !document.hidden) { t += dt; render(t); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
