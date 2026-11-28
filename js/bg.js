/* =========================================================
   NỀN TRẮNG TƯƠNG TÁC: di chuột để "khuấy" nền như chất lỏng
   ========================================================= */
(function () {
  var cv = document.getElementById("bg");
  if (!cv) return;

  var gl = null;
  try {
    gl = cv.getContext("webgl", { alpha: false, antialias: false }) ||
         cv.getContext("experimental-webgl");
  } catch (e) {}
  if (!gl) { console.warn("Trình duyệt không hỗ trợ WebGL: nền tương tác bị tắt."); return; }

  /* ====== CHỈ CẦN SỬA Ở ĐÂY ====== */
  var CFG = {
    image: "",                 // để trống = nền pastel + chấm. Muốn dùng ảnh: "images/bg.jpg"
    strength: 0.09,            // ĐỘ MÉO khi khuấy: lớn = nền bị cuốn mạnh hơn
    brush: 0.10,               // cỡ vùng chuột khuấy (0.05 nhỏ, 0.2 to)
    force: 1.0,                // lực khuấy theo tốc độ chuột
    decay: 0.99,               // độ lâu dòng chảy lặng lại: gần 1 = lâu hơn (0.97 nhanh, 0.995 rất lâu)
    sim: 256,                  // độ mịn lớp dòng chảy (256 là đủ, 128 nếu máy yếu)
    gap: 30,                   // khoảng cách giữa các chấm (px)
    bands: false,              // true = bật dải màu mềm như lụa (tùy chọn, mặc định tắt)
    bandAlpha: 0.55,           // độ đậm dải màu (0.3 nhẹ, 0.8 đậm)
    dots: false,                // false = tắt chấm
    dotColor: [30, 36, 70],    // màu chấm
    dotAlpha: 0.22,
    blobAlpha: 0.55,           // độ đậm quầng màu: 0 = trắng tinh
    colors: [[150,180,255], [255,175,215], [255,215,150]]   // 3 quầng màu pastel
  };
  /* ================================ */

  var VS = "attribute vec2 aPos; varying vec2 vUv;" +
           "void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }";

  var HEAD = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n" +
    "varying vec2 vUv;\n" +
    "vec2 dec(vec4 c){ return (c.xy*255.0 - 128.0)/127.0; }\n" +
    "vec4 enc(vec2 v){ return vec4((v*127.0 + 128.0)/255.0, 0.0, 1.0); }\n";

  /* Lớp mô phỏng dòng chảy */
  var SIM_FS = HEAD + [
    "uniform sampler2D uPrev;",
    "uniform vec2 uTexel, uM0, uM1, uForce;",
    "uniform float uAspect, uRadius, uDecay;",
    "void main(){",
    "  vec2 v = dec(texture2D(uPrev, vUv));",
    "  vec2 a = dec(texture2D(uPrev, vUv - v*0.012));",
    "  vec2 n = dec(texture2D(uPrev, vUv + vec2(uTexel.x,0.0)))",
    "         + dec(texture2D(uPrev, vUv - vec2(uTexel.x,0.0)))",
    "         + dec(texture2D(uPrev, vUv + vec2(0.0,uTexel.y)))",
    "         + dec(texture2D(uPrev, vUv - vec2(0.0,uTexel.y)));",
    "  vec2 nv = mix(a, n*0.25, 0.3);",
    "  nv = sign(nv) * max(abs(nv)*uDecay - 0.0045, 0.0);",
    "  vec2 pa = vUv - uM0; vec2 ba = uM1 - uM0;",
    "  pa.x *= uAspect; ba.x *= uAspect;",
    "  float h = clamp(dot(pa,ba)/max(dot(ba,ba),0.0001), 0.0, 1.0);",
    "  vec2 d = pa - ba*h;",
    "  float f = exp(-dot(d,d)/(uRadius*uRadius));",
    "  vec2 F = uForce + vec2(-uForce.y, uForce.x)*0.25;",
    "  nv = clamp(nv + F*f, -1.0, 1.0);",
    "  gl_FragColor = enc(nv);",
    "}"
  ].join("\n");

  /* Lớp hiển thị: vẽ nền rồi bóp méo theo dòng chảy */
  var DRAW_FS = HEAD + [
    "uniform sampler2D uVel, uImg;",
    "uniform float uAspect, uTime, uStrength, uHasImg, uDots, uDotsOn, uDotA, uBlobA, uBandsOn, uBandA;",
    "uniform vec2 uCover;",
    "uniform vec3 uC1, uC2, uC3, uDotCol;",
    "vec3 blob(vec3 col, vec2 p, vec2 c, float r, vec3 tint){",
    "  float k = smoothstep(1.0, 0.0, length(p-c)/r); k *= k;",
    "  return mix(col, tint, k*uBlobA);",
    "}",
    "void main(){",
    "  vec2 v = dec(texture2D(uVel, vUv));",
    "  float mag = length(v);",
    "  vec2 uv = vUv - v*uStrength;",
    "  vec3 col = vec3(1.0);",
    "  if (uHasImg > 0.5) {",
    "    col = texture2D(uImg, (uv-0.5)*uCover + 0.5).rgb;",
    "  } else {",
    "    vec2 p = vec2(uv.x*uAspect, uv.y);",
    "    col = blob(col, p, vec2(0.22*uAspect + 0.05*sin(uTime*0.30), 0.72 + 0.04*cos(uTime*0.27)), 0.62, uC1);",
    "    col = blob(col, p, vec2(0.78*uAspect + 0.05*cos(uTime*0.22), 0.78 + 0.04*sin(uTime*0.31)), 0.58, uC2);",
    "    col = blob(col, p, vec2(0.60*uAspect + 0.06*sin(uTime*0.18), 0.20 + 0.04*cos(uTime*0.25)), 0.66, uC3);",
    "    if (uBandsOn > 0.5) {",
    "      float w1 = 0.5 + 0.5*sin((p.x*0.8 + p.y*1.3)*5.0 + sin(p.y*2.6 + uTime*0.20)*1.3);",
    "      float w2 = 0.5 + 0.5*sin((p.x*1.2 - p.y*0.7)*4.0 + sin(p.x*2.2 - uTime*0.17)*1.5 + 2.0);",
    "      float w3 = 0.5 + 0.5*sin((p.x*0.5 + p.y*0.4)*7.0 + sin(p.y*3.4 + uTime*0.13)*1.1 + 4.0);",
    "      col = mix(col, uC1, smoothstep(0.55, 1.0, w1)*uBandA);",
    "      col = mix(col, uC2, smoothstep(0.62, 1.0, w2)*uBandA);",
    "      col = mix(col, uC3, smoothstep(0.70, 1.0, w3)*uBandA*0.8);",
    "    }",
    "    if (uDotsOn > 0.5) {",
    "      vec2 f = fract(p*uDots) - 0.5;",
    "      float r = 0.17 + mag*0.10;",
    "      float dm = smoothstep(r + 0.10, r - 0.02, length(f));",
    "      col = mix(col, uDotCol, dm*(uDotA + mag*0.35));",
    "    }",
    "  }",
    "  float sh = dot(v, vec2(0.6, -0.8));",
    "  col *= 1.0 - clamp(sh, -1.0, 1.0)*0.07;",
    "  col = mix(col, vec3(0.80, 0.85, 0.96), clamp(mag*0.45, 0.0, 0.40));",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, "aPos");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function uniforms(p, names) {
    var o = {};
    names.forEach(function (n) { o[n] = gl.getUniformLocation(p, n); });
    return o;
  }

  var pSim, pDraw, uSim, uDraw;
  try {
    pSim = program(SIM_FS);
    pDraw = program(DRAW_FS);
  } catch (e) {
    console.warn("Lỗi shader nền tương tác:", e.message);
    return;
  }
  uSim = uniforms(pSim, ["uPrev","uTexel","uM0","uM1","uForce","uAspect","uRadius","uDecay"]);
  uDraw = uniforms(pDraw, ["uVel","uImg","uAspect","uTime","uStrength","uHasImg","uDots","uDotsOn",
                           "uDotA","uBlobA","uBandsOn","uBandA","uCover","uC1","uC2","uC3","uDotCol"]);

  var quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function texParams() {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function makeRT(w, h) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    texParams();
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(128/255, 128/255, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex: tex, fb: fb };
  }

  var imgTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, imgTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255,255,255,255]));
  texParams();
  var hasImg = 0, imgA = 1;
  if (CFG.image) {
    var im = new Image();
    im.onload = function () {
      try {
        gl.bindTexture(gl.TEXTURE_2D, imgTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        texParams();
        imgA = im.width / im.height;
        hasImg = 1;
      } catch (e) { console.warn("Không nạp được ảnh nền:", e.message); }
    };
    im.onerror = function () { console.warn("Không tìm thấy ảnh nền: " + CFG.image); };
    im.src = CFG.image;
  }

  var W = 0, H = 0, sw = 0, sh = 0, rt = [], cur = 0;
  var mx = 0, my = 0, px = 0, py = 0, has = false;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    var s = CFG.sim;
    if (W >= H) { sw = s; sh = Math.max(32, Math.round(s * H / W)); }
    else        { sh = s; sw = Math.max(32, Math.round(s * W / H)); }
    rt.forEach(function (r) { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); });
    rt = [makeRT(sw, sh), makeRT(sw, sh)];
    cur = 0;
    if (reduce) render(0);
  }

  function rgb(c) { return [c[0]/255, c[1]/255, c[2]/255]; }

  function simStep() {
    var fx = 0, fy = 0;
    if (has) {
      var K = 30 * CFG.force;
      fx = (mx - px) * K; fy = (my - py) * K;
      var len = Math.sqrt(fx*fx + fy*fy);
      if (len > 1) { fx /= len; fy /= len; }
    }
    var src = rt[cur], dst = rt[1 - cur];
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, sw, sh);
    gl.useProgram(pSim);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(uSim.uPrev, 0);
    gl.uniform2f(uSim.uTexel, 1/sw, 1/sh);
    gl.uniform2f(uSim.uM0, has ? px : mx, has ? py : my);
    gl.uniform2f(uSim.uM1, mx, my);
    gl.uniform2f(uSim.uForce, fx, fy);
    gl.uniform1f(uSim.uAspect, W / H);
    gl.uniform1f(uSim.uRadius, CFG.brush);
    gl.uniform1f(uSim.uDecay, CFG.decay);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    cur = 1 - cur;
    px = mx; py = my;
  }

  function render(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.useProgram(pDraw);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rt[cur].tex);
    gl.uniform1i(uDraw.uVel, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, imgTex);
    gl.uniform1i(uDraw.uImg, 1);
    var sa = W / H, cx = 1, cy = 1;
    if (sa > imgA) cy = imgA / sa; else cx = sa / imgA;
    gl.uniform2f(uDraw.uCover, cx, cy);
    gl.uniform1f(uDraw.uAspect, sa);
    gl.uniform1f(uDraw.uTime, t);
    gl.uniform1f(uDraw.uStrength, CFG.strength);
    gl.uniform1f(uDraw.uHasImg, hasImg);
    gl.uniform1f(uDraw.uDots, H / CFG.gap);
    gl.uniform1f(uDraw.uDotsOn, CFG.dots ? 1 : 0);
    gl.uniform1f(uDraw.uDotA, CFG.dotAlpha);
    gl.uniform1f(uDraw.uBlobA, CFG.blobAlpha);
    gl.uniform1f(uDraw.uBandsOn, CFG.bands ? 1 : 0);
    gl.uniform1f(uDraw.uBandA, CFG.bandAlpha);
    gl.uniform3fv(uDraw.uC1, rgb(CFG.colors[0]));
    gl.uniform3fv(uDraw.uC2, rgb(CFG.colors[1]));
    gl.uniform3fv(uDraw.uC3, rgb(CFG.colors[2]));
    gl.uniform3fv(uDraw.uDotCol, rgb(CFG.dotColor));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop(now) {
    if (!document.hidden) { simStep(); render(now / 1000); }
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", function (e) {
    mx = e.clientX / W;
    my = 1 - e.clientY / H;
    if (!has) { px = mx; py = my; has = true; }
  });
  document.addEventListener("pointerleave", function () { has = false; });
  window.addEventListener("blur", function () { has = false; });

  resize();
  if (!reduce) requestAnimationFrame(loop);
})();
