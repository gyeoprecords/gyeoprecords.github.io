/* 겹겹이 흐르는 배경. 그릴 수 없는 기기에서는 style.css 의 색 배경이 그대로 보인다. */
{
  const canvas = document.getElementById('art');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const VERT = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 size,aim;uniform float t,edge;uniform vec3 pal[6];out vec4 o;
float field(vec2 p){
  vec2 q=p;
  q+=.55*vec2(sin(q.y*1.7+t*.21),cos(q.x*1.5-t*.17));
  q+=.32*vec2(sin(q.y*2.9-t*.13+1.3),cos(q.x*2.6+t*.19+.7));
  q+=.14*vec2(sin(q.y*5.3+t*.11),cos(q.x*4.7-t*.15));
  return .5+.5*sin(q.x*1.35+q.y*1.1+t*.08);
}
vec3 ramp(float x){
  vec3 c=mix(pal[0],pal[1],smoothstep(0.,.22,x));
  c=mix(c,pal[2],smoothstep(.18,.42,x));
  c=mix(c,pal[3],smoothstep(.38,.64,x));
  c=mix(c,pal[4],smoothstep(.6,.82,x));
  return mix(c,pal[5],smoothstep(.8,1.,x));
}
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  float wide=size.x/size.y;
  vec2 p=(uv-.5)*vec2(min(wide,1.9),1.)*2.1+aim*.12;
  float lift=smoothstep(.12,.98,uv.y*.86+uv.x*.2);
  float open=smoothstep(edge-.1,edge+.16,uv.y);      // 글자 뒤는 깊은 붉은 층만 나온다
  float h=(field(p)*(.28+.62*lift)+.16*lift)*mix(.5,1.,open);
  const float N=11.;
  float n=h*N,k=floor(n),f=n-k,w=fwidth(n);
  vec3 low=ramp(k/N),up=ramp((k+1.)/N);
  vec3 c=low*(1.+.22*(1.-f));                       // 겹마다 위쪽이 살짝 밝다
  c*=1.-.62*smoothstep(.45,1.,f);                    // 위 겹이 드리우는 그림자
  c+=low*.75*(1.-smoothstep(0.,max(.055,w*1.5),f));  // 빛을 받은 가장자리
  c=mix(c,up,smoothstep(1.-w,1.,f)*.6);
  c*=mix(.6,1.,open)*mix(.4,1.,smoothstep(0.,edge,uv.y));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
  o=vec4(c,1.);
}`;
  // 배경 색: 어두운 층부터 밝은 층까지 여섯 색씩. 적힌 순서대로 돌고 처음으로 돌아온다
  const COLORS = [
    [[.040, .020, .034], [.20, .022, .075], [.56, .035, .095], [.93, .17, .085], [1, .47, .24], [1, .80, .62]],   // 빨강
    [[.035, .018, .050], [.15, .025, .17], [.40, .04, .42], [.74, .14, .72], [.93, .45, .86], [1, .80, .93]],     // 보라
    [[.016, .022, .050], [.03, .05, .22], [.04, .12, .56], [.08, .30, .95], [.32, .62, 1], [.76, .90, 1]],        // 파랑
    [[.012, .030, .036], [.01, .10, .13], [.01, .26, .30], [.03, .55, .56], [.30, .82, .74], [.80, .98, .88]],    // 청록
    [[.040, .025, .014], [.17, .07, .015], [.44, .17, .02], [.85, .40, .04], [1, .68, .24], [1, .90, .64]],       // 금빛
  ];
  const START = 21, HOLD = 5, FADE = 5;   // 한 색으로 머무는 초, 다음 색으로 물드는 초
  const palette = (sec) => {
    const u = sec / (HOLD + FADE), i = Math.floor(u), x = Math.max(0, ((u - i) * (HOLD + FADE) - HOLD) / FADE), k = x * x * (3 - 2 * x);
    const a = COLORS[i % COLORS.length], b = COLORS[(i + 1) % COLORS.length];
    return new Float32Array(a.flatMap((c, n) => c.map((v, m) => v + (b[n][m] - v) * k)));
  };
  const make = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
  let at = null, last = 0, clock = START, timer = 0, edge = .5;
  const aim = [0, 0], want = [0, 0];
  // 그림판을 준비한다. 사파리는 다른 앱에 다녀오면 그림판을 비울 때가 있어 다시 부를 수 있게 둔다
  const setup = () => {
    at = null;
    if (!gl || gl.isContextLost()) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    at = { size: gl.getUniformLocation(prog, 'size'), aim: gl.getUniformLocation(prog, 'aim'), t: gl.getUniformLocation(prog, 't'), edge: gl.getUniformLocation(prog, 'edge'), pal: gl.getUniformLocation(prog, 'pal') };
  };
  const draw = () => {
    if (!at) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.size, canvas.width, canvas.height); gl.uniform2f(at.aim, aim[0], aim[1]); gl.uniform1f(at.t, clock); gl.uniform1f(at.edge, edge); gl.uniform3fv(at.pal, palette(clock - START));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, s = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.6e6 / Math.max(1, w * h)));
    // 글자가 시작되는 높이. 그 아래를 어둡게 해서 어느 화면에서나 글이 읽히게 한다
    const box = canvas.getBoundingClientRect(), top = document.querySelector('.top').getBoundingClientRect().top;
    edge = 1 - (top - box.top) / Math.max(1, box.height);
    canvas.width = Math.max(1, Math.round(w * s)); canvas.height = Math.max(1, Math.round(h * s)); draw();
  };
  const step = (now) => {
    timer = requestAnimationFrame(step);
    if (now - last < 30) return;
    const d = Math.max(0, Math.min(now - last, 100)) / 1000; last = now;
    clock += d;
    for (const i of [0, 1]) aim[i] += (want[i] - aim[i]) * Math.min(1, d * 2);
    draw();
  };
  const run = () => { cancelAnimationFrame(timer); if (at && !still.matches && !document.hidden) { last = performance.now(); timer = requestAnimationFrame(step); } };
  const start = () => { setup(); canvas.classList.toggle('on', !!at); document.body.classList.toggle('flat', !at); if (at) fit(); run(); };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; want[0] = e.clientX / innerWidth * 2 - 1; want[1] = 1 - e.clientY / innerHeight * 2; }, { passive: true });
  addEventListener('resize', fit);
  addEventListener('pageshow', run);
  still.addEventListener('change', run);   // "동작 줄이기"를 켠 기기에서는 멈춘 그림으로 둔다
  document.addEventListener('visibilitychange', run);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(timer); at = null; canvas.classList.remove('on'); document.body.classList.add('flat'); });
  canvas.addEventListener('webglcontextrestored', start);
  start();
  if (document.fonts) document.fonts.ready.then(fit);
}
