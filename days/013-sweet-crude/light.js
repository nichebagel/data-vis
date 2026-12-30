// The light: a fragment shader behind the chart. Each year has a colour (the partner Cuba leaned on) and a brightness
// (income against its best year so far), read from a one-pixel-high strip. Over that go a column
// of lens ghosts, a flare on the chosen year, and film grain. Luminance is capped so white text stays readable.
window.Light = function (canvas, strip) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  const css = () => { const n = strip.length / 4, s = []; for (let i = 0; i < n; i += 6) { const b = strip[i * 4 + 3] / 255 * 0.45; s.push(`rgb(${[0, 1, 2].map((k) => Math.round(strip[i * 4 + k] * b)).join(",")})`); } canvas.style.background = `linear-gradient(90deg, ${s.join(",")})`; };
  if (!gl) { css(); return { set() {} }; }
  const VS = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";
  const FS = `precision highp float;
  uniform vec2 R; uniform vec2 X; uniform float T, S, F; uniform sampler2D Y;
  float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  vec4 yr(float x) { return texture2D(Y, vec2(clamp((x - X.x) / (X.y - X.x), .002, .998), .5)); }
  float disc(vec2 p, float r) { return smoothstep(r, r * .82, length(p)) * (.62 + .38 * smoothstep(r * .5, r, length(p))); }
  void main() {
    vec2 u = gl_FragCoord.xy / R; u.y = 1. - u.y; float asp = R.x / R.y;
    // out of focus: the columns spread and swim a little, more so above and below the chart
    float away = u.y - .55, swim = (n(vec2(u.x * 3.5 + 3., u.y * 2.6 + T * .04)) - .5) * (.014 + .05 * away * away);
    vec4 c = yr(u.x - (u.x - .52) * away * .06 + swim); float b = c.a;
    // a band of light, like a bright doorway across a dark room; its sill sags at the sides and wavers
    float bow = (u.x - .5) * (u.x - .5) * .3, wob = (n(vec2(u.x * 4., T * .05)) - .5) * .16;
    float v = u.y + wob + bow * .35;
    float cloud = .55 + .75 * n(vec2(u.x * 5. - T * .02, u.y * 3.2 + T * .015));
    float band = smoothstep(.1, .62, v) * (1. - smoothstep(.7, .99, u.y - wob * .5 + bow * .5));
    vec3 hot = mix(c.rgb, c.rgb * vec3(1.25, 1.12, .8) + vec3(.1, .04, 0.), .6);
    vec3 col = c.rgb * b * b * band * cloud * .5;
    col += hot * b * b * exp(-pow((v - .68) * 4.6, 2.)) * cloud * .85;                  // its hot core
    col += mix(c.rgb, vec3(.5, .3, .38), .6) * b * exp(-u.y * 3.6) * .3;                // rosy haze along the top
    col += vec3(.05, .03, .045) * (1. - u.y * .6);
    // lens ghosts hanging under the flare
    float gx = (u.x - mix(.52, S, .35)) * asp;
    float g = disc(vec2(gx, u.y - .04), .13) * .55 + disc(vec2(gx + .012, u.y - .2), .1) * .45 + disc(vec2(gx - .01, u.y - .36), .085) * .25 + disc(vec2(gx + .02, u.y - .9), .12) * .5;
    col += vec3(.36, .27, .52) * g * .2;
    float L = dot(pow(max(col, 0.), vec3(2.2)), vec3(.2126, .7152, .0722)), cap = .14;
    float want = L / (1. + L / cap); col *= pow(want / max(L, 1e-5), .4545);
    // the flare: a thin horizontal streak through the chosen year, laid on after the cap because it is so slight
    float fx = abs(u.x - S), fy = abs(u.y - F) * R.y;
    col += vec3(1., .74, .46) * (exp(-fy * .85) * exp(-fx * 11.) * .75 + exp(-fy * .12) * exp(-fx * 16.) * .1 + exp(-length(vec2(fx * R.x, fy)) * .11) * .6);
    float gr = h(gl_FragCoord.xy + fract(T * 7.) * 91.) - .5; col += gr * (.04 + .17 * sqrt(max(want, 0.)));
    gl_FragColor = vec4(max(col, 0.), 1.);
  }`;
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); css(); return { set() {} }; }
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog); gl.useProgram(prog); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, strip.length / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, strip);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const U = Object.fromEntries(["R", "X", "T", "S", "F"].map((k) => [k, gl.getUniformLocation(prog, k)]));
  const still = matchMedia("(prefers-reduced-motion: reduce)"), want = { x0: 0, x1: 1, s: -1, f: 0.5 }; let s = -1, f = 0.5, last = 0, seen = true;
  function draw(t) {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const k = still.matches || s < 0 ? 1 : 0.16; s += (want.s - s) * k; f += (want.f - f) * k;
    gl.uniform2f(U.R, w, h); gl.uniform2f(U.X, want.x0, want.x1); gl.uniform1f(U.T, still.matches ? 3 : (t / 1000) % 1000); gl.uniform1f(U.S, s); gl.uniform1f(U.F, f);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(canvas);
  (function loop(t) { if (seen && !still.matches && t - last > 32) { last = t; draw(t); } requestAnimationFrame(loop); })(0);
  return { set(o) { Object.assign(want, o); if (still.matches) requestAnimationFrame(draw); } };
};
