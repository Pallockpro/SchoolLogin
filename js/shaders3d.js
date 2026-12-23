"use strict";
// =====================================================================
//  Shaders for 3D worlds. Q is the quality tier:
//    0  Fast     no shadow map, drawn straight to the screen
//    1  Fancy    sun shadows, HDR, bloom, clear water, waving plants
//    2  Shaders  softer shadows, light beams, reflections, surface relief
//  Colours are worked out in linear light and tone mapped at the end.
// =====================================================================
const SHADERS3D = Q => {
const HEAD = `#define Q ${Q}\n#define PI 3.14159265\n`;

// ---- shared by everything that is lit
const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
`;
const ENV = `
uniform vec3 uSun, uLit, uLitC, uAmb, uTop, uHor, uGlow, uFogC, uHeld, uCam;
uniform vec4 uFog;              // start, end, haze, under water
uniform float uTime, uExpo, uOut, uShOn, uDeep;   // uDeep: 1 when you are far below ground, where haze is dark
${NOISE}
vec3 skyCol(vec3 d){
  float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHor, uTop, 1. - exp(-h*3.4)); c = mix(c, uHor*.7, smoothstep(0., -.5, d.y)*.7);
  return c + uGlow*(pow(s*.5+.5, 6.)*.28 + pow(s, 14.)*.45)*exp(-h*2.6);
}
vec3 fogged(vec3 c, vec3 p){
  float d = length(p); if (uFog.w > .5) return mix(uFogC, c, exp(-d*uFog.z));
  vec3 v = p/max(d, .001); float f = max(smoothstep(uFog.x, uFog.y, length(p.xz)), 1. - exp(-pow(d*uFog.z, 1.5)));
  return mix(c, skyCol(vec3(v.x, max(v.y, 0.)*.6, v.z))*(1. - .97*uDeep), f);
}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
vec3 grade(vec3 c){ c = aces(c*uExpo); float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, 1.14); return pow(clamp(c, 0., 1.), vec3(1./2.2)); }
vec4 finish(vec3 c, float a){ return vec4(uOut > .5 ? grade(c) : c, a); }
`;
const SHADOW_GEO = `
vec3 warp(vec3 p){ return vec3(p.xy/(length(p.xy)*.86+.14), p.z); }
`;
const SHADOW = Q ? `
uniform highp sampler2DShadow uSh; uniform mat4 uShM; uniform vec3 uShP;   // texel size, reach, blocks per texel
${SHADOW_GEO}
float sunlit(vec3 p, vec3 n, float ndl, vec2 fc){
  float far = smoothstep(.82, 1., length(p.xz)/uShP.y); if (far >= 1.) return 1.;
  vec3 q0 = (uShM*vec4(p, 1.)).xyz; float k = length(q0.xy)*.86+.14, ts = uShP.z*k*k/.14;
  vec3 q = (uShM*vec4(p + n*(ts*1.6 + .012), 1.)).xyz; q.z -= (.0006 + ts*.0035)*(1.2 - ndl);
  float a = ign(fc)*6.2832, s = 0., r = (${Q > 1 ? '.075' : '.05'} + ts*1.1)/uShP.y;
  for (int i = 0; i < ${Q > 1 ? 9 : 4}; i++) { float t = sqrt((float(i)+.5)/${Q > 1 ? '9.' : '4.'}), b = a + float(i)*2.39996; vec3 w = warp(vec3(q.xy + vec2(cos(b), sin(b))*t*r, q.z)); s += texture(uSh, w*.5+.5); }
  return mix(s/${Q > 1 ? '9.' : '4.'}, 1., far);
}
` : '';
const LIGHT = `
${SHADOW}
float gSun;     // how much direct sun reached the last lit point
vec3 lightAt(vec3 p, vec3 n, float sky, float blk, float ao, float thin, vec2 fc){
  float nl = dot(n, uLit), ndl = mix(max(nl, 0.), .62 + .2*nl, thin);
  float open = smoothstep(.12, .62, sky); gSun = 0.;
  if (ndl > 0. && open > 0. && uLitC.r + uLitC.b > .0005) {
#if Q > 0
    gSun = (uShOn > .5 ? sunlit(p, n, ndl, fc) : 1.)*open;
#else
    gSun = smoothstep(.72, 1., sky);
#endif
  }
  vec3 back = thin*uLitC*pow(max(dot(normalize(p + vec3(1e-4)), uLit), 0.), 5.)*.7;
  vec3 dir = (uLitC*ndl + back)*gSun*mix(ao, 1., .55);
  float s = sky*sky; vec3 amb = uAmb*mix(.52, 1., n.y*.5+.5)*(s*.86 + .14*sky)*ao + uLitC*.05*s*(1. - n.y*.4)*ao;
  float held = clamp(1. - length(p)/12., 0., 1.), b = max(blk, 0.);
  vec3 warm = vec3(1., .57, .25)*(b*b*b*1.35 + b*b*.25)*mix(1., ao, .8)*(1. + .035*sin(uTime*9.1) + .025*sin(uTime*13.7+2.));
  warm += uHeld*(held*held*held*1.5 + held*held*.25)*(.35 + .65*max(dot(n, -normalize(p + vec3(1e-4))), 0.));
  return dir + amb + warm + vec3(.0055, .006, .0085)*(.5 + .5*ao);
}
`;

// ---- terrain and anything made of block faces
const WAVE = `
uniform vec3 uO, uW;            // chunk corner from the camera, and in the world
in vec3 aP; in vec4 aT; in vec4 aL;
vec3 swayed(vec3 p, float kind, vec3 w, float v){
#if Q > 0
  float g = .55 + .45*sin(uTime*.35 + w.x*.05 + w.z*.03);
  if (kind == 1.) { float a = v/16.*.11*g; p.x += a*(sin(uTime*2.1 + w.x*.9 + w.z*.6) + .4*sin(uTime*4.3 + w.x*2.1)); p.z += a*(cos(uTime*1.8 + w.z*.8 + w.x*.5) + .4*sin(uTime*3.9 + w.z*2.3)); }
  else if (kind == 2.) { float a = .035*g; p += a*vec3(sin(uTime*1.6 + w.x*1.3 + w.y*.9 + w.z*.4), sin(uTime*1.9 + w.x*.7 + w.z*1.1)*.6, cos(uTime*1.7 + w.z*1.2 + w.y*.8 + w.x*.3)); }
#endif
  if (kind == 4.) p.y += (sin(uTime*1.3 + w.x*.9) + sin(uTime*1.05 + w.z*1.1 + w.x*.3))*.028 - .03;
  return p;
}
`;
const chunkVS = HEAD + `uniform mat4 uVP; uniform float uTime; ${WAVE}
  out vec2 vT; flat out float vLay, vKind, vFace; out vec3 vL, vP, vW;
  void main(){ float m = aT.w, face = mod(m, 8.), kind = floor(m/8.); vec3 w = aP + uW, p = swayed(aP, kind == 4. && aL.w < .5 ? 0. : kind, w, aT.y) + uO;
    gl_Position = uVP*vec4(p, 1.); vT = aT.xy/16.; vLay = aT.z + (kind == 4. ? floor(mod(uTime*7., 8.)) : kind == 8. ? floor(mod(uTime*2.6 + floor(mod(w.x*.37 + w.z*.21, 3.)), 8.)) : kind == 9. ? floor(mod(uTime*11., 8.)) : 0.); vL = aL.xyz/255.; vP = p; vW = w; vKind = kind; vFace = face; }`;
const NORMAL = `
vec3 faceN(float f, vec3 p){ if (f < .5) return vec3(1,0,0); if (f < 1.5) return vec3(-1,0,0); if (f < 2.5) return vec3(0,1,0); if (f < 3.5) return vec3(0,-1,0); if (f < 4.5) return vec3(0,0,1); if (f < 5.5) return vec3(0,0,-1); if (f < 6.5) return vec3(0,1,0); return normalize(cross(dFdx(p), dFdy(p))); }
`;
const chunkFS = HEAD + `in vec2 vT; flat in float vLay, vKind, vFace; in vec3 vL, vP, vW;
  uniform mediump sampler2DArray uTex; uniform float uCut, uFlash, uFade; ${ENV}${LIGHT}${NORMAL} out vec4 o;
  void main(){ vec4 t = texture(uTex, vec3(vT, vLay)); if (t.a < uCut) discard;
    vec3 n = faceN(vFace, vP), alb = pow(t.rgb, vec3(2.2));
    float thin = vKind == 1. ? 1. : vKind == 2. ? .55 : 0.;
#if Q > 1
    if (vKind != 1. && vFace < 5.5) { // raised texels catch the light
      float e = 1./16., l = dot(t.rgb, vec3(.333)); float dx = dot(texture(uTex, vec3(vT + vec2(e, 0.), vLay)).rgb, vec3(.333)) - l, dy = dot(texture(uTex, vec3(vT + vec2(0., e), vLay)).rgb, vec3(.333)) - l;
      vec3 T = vFace < 1.5 ? vec3(0,0, vFace < .5 ? -1. : 1.) : vec3(vFace > 4.5 ? -1. : 1.,0,0), B = vFace > 1.5 && vFace < 3.5 ? vec3(0,0, vFace < 2.5 ? -1. : 1.) : vec3(0,1,0);
      n = normalize(n - (T*dx + B*dy)*1.7*(1. - smoothstep(12., 40., length(vP)))); }
#endif
    if (vKind > 7.5) { vec3 h = pow(vKind < 8.5 ? mix(t.rgb, textureLod(uTex, vec3(vT, vLay), 3.).rgb, smoothstep(12., 44., length(vP))) : t.rgb, vec3(2.2)); h = h*(vKind < 8.5 ? 1.25 : 1.15) + h*h*(vKind < 8.5 ? .55 : .5); if (vKind < 8.5) { vec2 q = vW.xz + vW.y*.6; float n = sin(q.x*.21 + sin(q.y*.17 + uTime*.11)*1.7) + sin(q.y*.27 - uTime*.09 + sin(q.x*.13)*2.1) + .7*sin((q.x + q.y)*.61 + uTime*.23 + sin(q.y*.43)*1.3); h *= mix(vec3(.50,.36,.30), vec3(1.22,1.12,1.02), smoothstep(-1.7, 1.6, n)); } o = finish(fogged(h, vP), 1.); return; }   // lava, fire and the Nether portal light themselves
    if (vKind == 7.) { // End portal: layers of drifting stars that lie deeper and deeper
      vec3 v = normalize(vP), s = vec3(.0035, .0075, .0140); vec2 q0 = mod(vW.xz, 64.), k = v.xz/max(abs(v.y), .22);
      for (int i = 0; i < 8; i++) { float f = float(i), a = f*2.1 + .4, h = .35 + f*.62; vec2 q = q0 + k*h; q = mat2(cos(a), sin(a), -sin(a), cos(a))*q + vec2(uTime*.035*(1. + f*.3), f*7.3 - uTime*.02); vec2 g = floor(q*(9. - f*.55)); float r = h21(g + f*17.);
        vec3 tint = i == 0 ? vec3(.30,1.,.80) : i == 1 ? vec3(.25,.55,1.) : i == 2 ? vec3(.62,.35,1.) : i == 3 ? vec3(.20,.85,.55) : i == 4 ? vec3(.9,.5,1.) : vec3(.35,.55,.9);
        s += tint*step(.962, r)*(.25 + .75*h21(g + 3.))*(.7 + .3*sin(uTime*1.7 + r*900.))*(1.05/(1. + f*.42)); s += tint*.0065*smoothstep(.45, .9, vn(q*1.3)); }
      o = finish(fogged(s, vP), 1.); return; }
    vec3 c = alb*lightAt(vP, n, vL.x, vL.y, vL.z*2., thin, gl_FragCoord.xy);
    if (vKind == 3.) { float g = dot(alb, vec3(.35,.5,.15)); c = max(c, alb*(.8 + 3.4*smoothstep(.12, .6, g))); }
#if Q > 0
    if (vKind == 5.) { vec3 r = reflect(normalize(vP), n); c = mix(c, skyCol(vec3(r.x, abs(r.y), r.z))*vL.x*vL.x, .12 + .5*pow(1. - max(dot(-normalize(vP), n), 0.), 4.)); c += uLitC*pow(max(dot(r, uLit), 0.), 90.)*gSun*1.5; }
#endif
    c = mix(c, vec3(1.4), uFlash); c = fogged(c, vP); c = mix(c, skyCol(normalize(vec3(vP.x, max(vP.y, 0.)*.6, vP.z)))*(1. - .97*uDeep), uFade); o = finish(c, t.a); }`;

// ---- water
const waterFS = HEAD + `in vec2 vT; flat in float vLay, vKind, vFace; in vec3 vL, vP, vW;
  uniform mediump sampler2DArray uTex; uniform float uFade; ${ENV}${LIGHT}${NORMAL} out vec4 o;
#if Q > 0
  uniform sampler2D uScene; uniform highp sampler2D uDepth; uniform vec2 uRes, uNF; uniform mat4 uVPm;
  float lin(float d){ return 2.*uNF.x*uNF.y/(uNF.y + uNF.x - (2.*d-1.)*(uNF.y - uNF.x)); }
#endif
  vec3 waveN(vec2 p, float d){ float k = 1./(1. + d*.045); vec2 g = vec2(0.);
    g += vec2(1.0,.35)*cos(dot(p, vec2(1.0,.35))*1.1 + uTime*1.1)*.045; g += vec2(-.5,.95)*cos(dot(p, vec2(-.5,.95))*1.7 + uTime*1.4)*.035; g += vec2(.75,-.8)*cos(dot(p, vec2(.75,-.8))*3.1 + uTime*2.)*.024;
    vec2 q = p*2.2 + uTime*vec2(.35,.22); float a = vn(q); g += vec2(vn(q+vec2(.35,0.)) - a, vn(q+vec2(0.,.35)) - a)*.19;
    return normalize(vec3(-g.x*k, 1., -g.y*k)); }
  // the sun on the water: single pixels that sparkle up close, a smooth streak far away
  float glint(vec3 r, float d){ float far = pow(max(dot(r, uLit), 0.), 300.)*.8, near = 0.; if (d < 44.) { vec2 q = (floor(vW.xz*8.) + .5)/8.; vec3 n = waveN(q, d); vec2 j = vec2(vn(q*7.3 + 3.), vn(q*7.3 + 71.)) - .5; n = normalize(n + vec3(j.x, 0., j.y)*.16); vec3 v = normalize(vP + vec3(q.x - vW.x, 0., q.y - vW.z)); near = smoothstep(.988, .998, dot(reflect(v, n), uLit))*smoothstep(.42, .72, vn(q*5.1 + uTime*1.3)); } return mix(near, far, smoothstep(20., 44., d)); }
  void main(){ vec4 t = texture(uTex, vec3(vT, vLay)); vec3 alb = pow(t.rgb, vec3(2.2)), n = faceN(vFace, vP), v = normalize(vP); float d = length(vP);
    if (vKind != 4.) { vec3 L = lightAt(vP, n, vL.x, vL.y, vL.z*2., .3, gl_FragCoord.xy), c = alb*L*1.08 + vec3(.03,.10,.17)*vL.x*L*.35; vec3 r = reflect(v, n); c = mix(c, skyCol(vec3(r.x, abs(r.y), r.z))*vL.x*vL.x, .1 + .5*pow(1. - abs(dot(v, n)), 4.)); c += uLitC*pow(max(dot(r, uLit), 0.), 120.)*gSun*2.; c = fogged(c, vP); o = finish(mix(c, skyCol(v), uFade), t.a); return; }
    bool top = vFace > 1.5 && vFace < 2.5; if (top) n = waveN(vW.xz, d); bool below = dot(v, n) > 0.; if (below) n = -n;
    vec3 L = lightAt(vP, vec3(0,1,0), vL.x, vL.y, 1., 0., gl_FragCoord.xy); float sun = gSun, sk = vL.x*vL.x;
    float fr = below ? .06 : .03 + .97*pow(1. - max(dot(-v, n), 0.), 5.); vec3 r = reflect(v, n); r.y = abs(r.y)*.98 + .02;
    vec3 ref = skyCol(r)*sk;
#if Q > 0
    vec2 uv = gl_FragCoord.xy/uRes; float own = lin(gl_FragCoord.z), off = .05/(1. + own*.12); vec2 uv2 = clamp(uv + n.xz*off, .001, .999);
    float z = lin(texture(uDepth, uv2).r); if (z < own) { uv2 = uv; z = lin(texture(uDepth, uv).r); } float thick = max(z - own, 0.)*d/max(own, .01);
    float rip = dot(t.rgb, vec3(.333)); vec3 body = mix(vec3(.010,.060,.110), vec3(.030,.150,.215), smoothstep(.42, .78, rip)*.55*smoothstep(.25, .75, vn(vW.xz*.3 + uTime*.08)))*(L*1.1 + .02), sc = texture(uScene, uv2).rgb;
    vec3 c = below ? sc : sc*exp(-thick*vec3(.42,.13,.085)) + body*(1. - exp(-thick*.42));
    if (!below) { float f = smoothstep(.32, .0, thick)*smoothstep(.35, .6, vn(vW.xz*3. + uTime*.4) + .15*sin(uTime*1.5 + vW.x)); c = mix(c, L*.55, f*.45); }
#if Q > 1
    if (!below && top) { // march the picture itself for reflections
      vec3 p = vP; float st = .35 + d*.03, jit = ign(gl_FragCoord.xy); p += r*st*jit; float hit = 0.; vec2 hu = vec2(0.);
      for (int i = 0; i < 22; i++) { p += r*st; vec4 q = uVPm*vec4(p, 1.); if (q.w < .05) break; vec3 s = q.xyz/q.w; if (abs(s.x) > 1. || abs(s.y) > 1.) break; vec2 u = s.xy*.5+.5; float sz = lin(texture(uDepth, u).r), pz = lin(s.z*.5+.5); if (sz < pz - .02 && sz > pz - st*2.4 - .4) { hu = u; hit = 1.; break; } st *= 1.17; }
      if (hit > .5) { vec2 e = smoothstep(vec2(0.), vec2(.12), hu)*smoothstep(vec2(0.), vec2(.12), 1. - hu); ref = mix(ref, texture(uScene, hu).rgb, e.x*e.y); } }
#endif
    c = mix(c, ref, clamp(fr, 0., 1.)); c += uLitC*(below ? 0. : glint(r, d))*sun*3.4; c = fogged(c, vP); o = finish(mix(c, skyCol(v), uFade), 1.);
#else
    vec3 c = mix(alb*L*.9 + vec3(.004,.03,.05)*L, ref, clamp(fr, 0., 1.)); c += uLitC*(below ? 0. : glint(r, d))*sun*1.5; c = fogged(c, vP); o = finish(mix(c, skyCol(v), uFade), mix(.72, .97, fr));
#endif
  }`;

// ---- creatures, items, particles
const entVS = HEAD + `in vec3 aP; in vec2 aU; in vec4 aC; in vec4 aE; uniform mat4 uVP; out vec2 vU; out vec4 vC, vE; out vec3 vP; void main(){ gl_Position = uVP*vec4(aP, 1.); vU = aU; vC = aC; vE = aE; vP = aP; }`;
const entFS = HEAD + `in vec2 vU; in vec4 vC, vE; in vec3 vP; uniform sampler2D uTex; ${ENV}${LIGHT} out vec4 o;
  void main(){ vec4 t = texture(uTex, vU)*vC; if (t.a < .08) discard; vec3 alb = pow(t.rgb, vec3(2.2)), c;
    if (vE.z > .5) c = alb*vE.w*8.; else { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); c = alb*lightAt(vP, n, vE.x, vE.y, 1., 0., gl_FragCoord.xy); }
    o = finish(fogged(c, vP), t.a); }`;

// ---- sky: haze, square sun, two moons, stars, blocky clouds you can see the sides of
const skyFS = HEAD + `#define DUST(s) (vn(d.yz*s*1.3 + s*5. + 40.)*k3.x + vn(d.xz*s*1.3 + s*9. + 20.)*k3.y + vn(d.xy*s*1.3 + s*3. + 60.)*k3.z)
  in vec2 vP; uniform vec3 uR, uU, uF; uniform vec2 uTan; uniform float uNight, uEnd; ${ENV} out vec4 o;
  float cloud(vec2 g){ return step(.565, vn(g*.23)*.68 + vn(g*.61+9.)*.32); }
  void main(){ vec3 d = normalize(uF + uR*vP.x*uTan.x + uU*vP.y*uTan.y), c = skyCol(d);
    if (uEnd > 1.5) { o = finish(uHor, 1.); return; }   // the Nether: rock and haze all around
    if (uEnd > .5) { // the End: no sun and no moon, only violet dust and stars all around
      vec3 a = abs(d); vec2 q = a.y>a.x&&a.y>a.z ? d.xz/a.y : a.x>a.z ? d.yz/a.x+7. : d.xy/a.z+13.; vec3 k3 = a*a*a*a; k3 /= k3.x + k3.y + k3.z; float n = DUST(3.)*.55 + DUST(7.)*.3 + DUST(17.)*.15, m = DUST(2.2); vec2 g = floor(q*70.); float r = h21(g), w = h21(floor(q*36.) + 9.);
      c = mix(vec3(.0060,.0035,.0115), vec3(.034,.014,.055), smoothstep(.32,.72,n)) + vec3(.050,.011,.066)*smoothstep(.46,.86,m*n*1.75) + vec3(.006,.014,.030)*smoothstep(.5,.9,DUST(4.3)); c *= .82 + .36*h21(floor(q*90.));
      c += step(.9925, r)*(.3+.7*h21(g+5.))*(.7+.3*sin(uTime*1.4+r*900.))*vec3(.85,.72,1.1)*.7 + step(.9965, w)*vec3(.55,.35,.9)*.16; o = finish(c, 1.); return; }
    if (uFog.w > .5) { o = finish(uFogC, 1.); return; } if (uDeep > .99) { o = finish(c*.03, 1.); return; }
    float up = smoothstep(-.03, .12, d.y);
    vec3 a = abs(d); vec2 q = a.y>a.x&&a.y>a.z ? d.xz/a.y : a.x>a.z ? d.yz/a.x+7. : d.xy/a.z+13.; q *= 78.;
    float r = h21(floor(q)); c += step(.9915, r)*uNight*up*(.35+.65*h21(floor(q)+5.))*(.7+.3*sin(uTime*1.7+r*900.))*vec3(.75,.85,1.1)*.55;
    c += uNight*up*vec3(.05,.045,.09)*.5*smoothstep(.45,.85, vn(d.xz*3.+d.y*2.)*.7+vn(d.zx*9.)*.3)*smoothstep(.5,.0,abs(dot(d, normalize(vec3(.5,.35,-.8)))));
    vec3 X = normalize(cross(vec3(0,0,1), uSun)), Y = cross(uSun, X); float sd = dot(d, uSun);
    if (sd > 0.) { vec2 s = vec2(dot(d,X), dot(d,Y))/sd; float m = max(abs(s.x), abs(s.y)); c += vec3(1.,.86,.6)*step(m, .052)*(Q0SUN)*smoothstep(-.12,.02,d.y); c += uGlow*pow(max(sd,0.), 260.)*1.6; }
    vec3 M = -uSun; float md = dot(d, M); if (md > 0. && uNight > .02) { vec2 s = vec2(dot(d,X), dot(d,Y))/md; float m = max(abs(s.x), abs(s.y)); if (m < .045) { float k = h21(floor((s+.045)/.09*8.)+3.); c = mix(c, vec3(.82,.88,1.)*(.62+.38*step(.3,k))*1.5, uNight*up); } c += vec3(.10,.14,.26)*pow(max(md,0.),60.)*uNight;
      vec2 s2 = s - vec2(.17,.1); m = max(abs(s2.x),abs(s2.y)); if (m < .02) c = mix(c, vec3(.45,.95,.9)*(.7+.3*step(.4,h21(floor((s2+.02)/.04*4.)+8.)))*1.1, uNight*up); }
    if (d.y > .012) { // clouds: a thin slab, walked cell by cell
      const float CS = 12., LO = 116., HI = 121.; vec2 mv = vec2(uTime*1.1, uTime*.25); float t0 = max((LO - uCam.y)/d.y, 0.), t1 = (HI - uCam.y)/d.y; vec2 p = (uCam.xz + mv + d.xz*t0)/CS, dv = d.xz/CS; vec2 cell = floor(p), sg = sign(dv), iv = 1./max(abs(dv), 1e-5), nx = (sg*(cell - p) + sg*.5 + .5)*iv; float t = t0; float sh = 0.;
      if (cloud(cell) > .5) sh = .62; else for (int i = 0; i < 7; i++) { bool ax = nx.x < nx.y; float tt = t0 + min(nx.x, nx.y); if (tt > t1) break; if (ax) { cell.x += sg.x; nx.x += iv.x; } else { cell.y += sg.y; nx.y += iv.y; } if (cloud(cell) > .5) { t = tt; vec3 n = ax ? vec3(-sg.x,0,0) : vec3(0,0,-sg.y); sh = .8 + .3*max(dot(n, uLit), 0.); break; } }
      if (sh > 0.) { vec3 lit = uLitC*.56 + uAmb*1.35 + uGlow*.14*pow(max(dot(d,uSun)*.5+.5,0.),3.); float f = exp(-t*.0019)*smoothstep(.012,.09,d.y); c = mix(c, lit*sh, .88*f); } }
    o = finish(c, 1.); }`.replace('Q0SUN', Q ? '14.' : '3.');
const quadVS = `in vec2 aP; out vec2 vP; void main(){ vP = aP; gl_Position = vec4(aP, .99999, 1.); }`;

// ---- picture finishing
const DOWN = HEAD + `in vec2 vP; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst; out vec4 o; void main(){ vec2 u = vP*.5+.5; vec3 c = texture(uTex, u).rgb*4.; c += texture(uTex, u+uPx).rgb + texture(uTex, u-uPx).rgb + texture(uTex, u+vec2(uPx.x,-uPx.y)).rgb + texture(uTex, u+vec2(-uPx.x,uPx.y)).rgb; c /= 8.; if (uFirst > .5) { c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.1, 3.4, l); } o = vec4(c, 1.); }`;
const UP = HEAD + `in vec2 vP; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o; void main(){ vec2 u = vP*.5+.5; vec3 c = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i)*.785398; c += texture(uTex, u + vec2(cos(a), sin(a))*uPx*1.4).rgb; } o = vec4(c/8., 1.); }`;
const BEAMS = HEAD + `in vec2 vP; uniform vec3 uR, uU, uF; uniform vec2 uTan, uNF; uniform highp sampler2D uDepth; uniform highp sampler2DShadow uSh; uniform mat4 uShM; uniform vec3 uShP, uLit, uLitC, uCam; uniform float uHaze; ${NOISE}${SHADOW_GEO} out vec4 o;
  void main(){ vec3 d = uF + uR*vP.x*uTan.x + uU*vP.y*uTan.y; float l = length(d); d /= l; float z = texture(uDepth, vP*.5+.5).r, dist = 2.*uNF.x*uNF.y/(uNF.y + uNF.x - (2.*z-1.)*(uNF.y - uNF.x))*l; dist = min(dist, min(uShP.y*.92, 72.));
    const float N = 16.; float st = dist/N, t = st*ign(gl_FragCoord.xy), s = 0.; for (int i = 0; i < 16; i++) { vec3 p = d*t; vec3 w = warp((uShM*vec4(p, 1.)).xyz); s += texture(uSh, vec3(w.xy, w.z - .002)*.5+.5)*exp(-max(p.y + uCam.y - 38., 0.)/26.); t += st; }
    float c = dot(d, uLit), g = .62, ph = (1. - g*g)/pow(1. + g*g - 2.*g*c, 1.5)*.18 + .1; o = vec4(uLitC*s*st*uHaze*ph, 1.); }`;
const ADD = HEAD + `in vec2 vP; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o; void main(){ vec2 u = vP*.5+.5; vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uTex, u + vec2(x, y)*uPx).rgb; o = vec4(c/9., 1.); }`;
const FINAL = HEAD + `in vec2 vP; uniform sampler2D uScene, uBloom; uniform float uTime, uExpo, uWet, uBl; out vec4 o;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
  void main(){ vec2 u = vP*.5+.5; if (uWet > .5) u += vec2(sin(u.y*22.+uTime*2.1), cos(u.x*18.+uTime*1.7))*.0028; vec3 c = texture(uScene, u).rgb + texture(uBloom, u).rgb*uBl; c = aces(c*uExpo); float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, 1.14); c *= 1. - .2*pow(length(vP)*.72, 3.); c = pow(clamp(c, 0., 1.), vec3(1./2.2)); c += (fract(52.98*fract(dot(gl_FragCoord.xy, vec2(.0671,.00584)))) - .5)/255.; o = vec4(c, dot(c, vec3(.299,.587,.114))); }`;
const PIC = HEAD + `in vec2 vP; uniform sampler2D uTex; out vec4 o; void main(){ o = texture(uTex, vP*.5+.5); }`;   // a finished picture, as it is
// the look of the film: blur along the movement of the camera, a warm grade with dark brown shadows and cream lights, vignette, fades
const REEL = HEAD + `in vec2 vP; uniform sampler2D uTex; uniform vec4 uMove, uLook, uFade; uniform vec3 uSun; uniform vec2 uTurn, uRes; out vec4 o;
  float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
  void main(){ vec2 p = vP*uTurn.x, q = vec2(p.x*uRes.x/uRes.y, p.y); float s = sin(uTurn.y), r = cos(uTurn.y); q = vec2(q.x*r - q.y*s, q.x*s + q.y*r); p = vec2(q.x*uRes.y/uRes.x, q.y); vec2 u = p*.5+.5; vec3 c = vec3(0.); float j = n(gl_FragCoord.xy + uLook.w) - .5;
    vec2 m = uMove.xy + p*uMove.z; if (dot(m, m) < 1e-7) c = texture(uTex, u).rgb; else { for (int i = 0; i < 16; i++) c += texture(uTex, clamp(u + m*((float(i) + j)/16. - .47), .001, .999)).rgb; c /= 16.; }
    if (uSun.z > .001) { vec2 st = (uSun.xy - u)/26.; vec3 b = vec3(0.); float k = 1.; for (int i = 0; i < 26; i++) { vec3 t = texture(uTex, clamp(u + st*(float(i) + j + .5), .001, .999)).rgb; b += t*smoothstep(.62, 1., t.r)*smoothstep(-.05, .25, t.r - t.b)*k; k *= .955; } c += b/26.*vec3(1., .62, .40)*uSun.z; }   // rays of light
    float l = dot(c, vec3(.299, .587, .114)), g = uLook.x; vec3 w = mix(vec3(.055,.043,.038), vec3(1.0,.955,.88), smoothstep(0., 1., l)); w = mix(w, vec3(.95,.52,.34)*l*1.9, (1. - abs(l*2. - 1.))*.22); c = mix(c, c*.62 + w*.38, g); c = mix(vec3(dot(c, vec3(.299,.587,.114))), c, 1. + .10*g); c = (c - .5)*(1. + .10*g) + .5;
    float v = dot(vP, vP); c *= (1. - uLook.y*smoothstep(.35, 2.1, v))*uLook.z; c += vec3(1., .47, .24)*uMove.w*pow(max(0., 1. - length(vP - vec2(1.15, .75))*.62), 2.);
    o = vec4(mix(c, uFade.rgb, uFade.a), 1.); }`;
// the logo in front of the picture: its rays shoot out one after the other, it glows, and the picture can be seen through it
const CREST = HEAD + `in vec2 vP; uniform sampler2D uTex, uBack; uniform vec4 uGate, uBg; uniform vec3 uGlow; uniform vec2 uRes; uniform float uTime; out vec4 o;
  float h(float n){ return fract(sin(n*78.233)*43758.5453); }
  // glowing dust that drifts away from the middle, faster when uBurst is up
  float dust(vec2 q, float t, float s, float k){ float a = atan(q.y, q.x), r = length(q), n = floor(a*s/6.2832), w = h(n*3.1 + k*17.), sp = .10 + w*.16, z = fract(w*7. + t*sp), rr = z*1.7 + .05; float da = (fract(a*s/6.2832) - .5 - (h(n + k) - .5)*.6)*6.2832/s*rr, dr = r - rr; float d = length(vec2(da, dr)); return exp(-d*d*(9000. - 5200.*w))*(1. - z)*smoothstep(0., .12, z)*(.6 + .4*sin(t*5. + w*40.)); }
  void main(){ vec2 q = vec2(vP.x*uRes.x/uRes.y, vP.y); float s = sin(uGate.y), r = cos(uGate.y); q = vec2(q.x*r - q.y*s, q.x*s + q.y*r); vec2 l = vec2(q.x, -q.y)/uGate.x*.5 + .5; float d = length(q)/uGate.x, an = floor((atan(q.y, q.x) + 3.1416)/6.2832*13.);
    float od = h(an + 3.)*.5, R = smoothstep(od, od + .5, uGate.w)*1.3, a = texture(uTex, l).a*smoothstep(R + .02, R - .10, d); vec2 cl = clamp(l, 0., 1.); float g = (textureLod(uTex, cl, 3.5).a*.5 + textureLod(uTex, cl, 5.).a*.45 + textureLod(uTex, cl, 6.5).a*.35)*exp(-max(0., d - .9)*2.4)*smoothstep(0., .8, uGate.w);
    float v = length(vec2(vP.x*.8, vP.y)); vec3 bg = uBg.w > .5 ? texture(uBack, vP*.5 + .5).rgb*uBg.r : uBg.rgb*(1.25 - .8*v) + vec3(.16, .062, .032)*exp(-v*2.2)*uGlow.x;
    float ray = pow(max(0., 1. - abs(q.y)*(26. + 40.*uGlow.y)), 2.)*exp(-abs(q.x)*.9); bg += vec3(1., .50, .30)*g*uGlow.x*.85 + vec3(1., .72, .52)*ray*uGlow.z;
    vec3 ink = mix(vec3(.851, .467, .341), vec3(1., .93, .84), clamp(uGlow.y + .38*exp(-d*4.2)*uGlow.x, 0., 1.))*uGate.z; if (uBg.w < .5) bg += vec3(1., .60, .34)*(dust(q, uGlow.x*.0 + uTime, 34., 1.) + dust(q, uTime*1.3 + 5., 52., 2.) + dust(q, uTime*.8 + 9., 23., 3.))*uGlow.x*1.6;
    float rim = smoothstep(.05, .5, a)*(1. - smoothstep(.5, .98, a)); o = vec4(mix(bg, ink, a) + vec3(1., .62, .42)*rim*(1. - uGate.z)*.9, mix(1., uGate.z, a)); }`;
const FXAA = HEAD + `in vec2 vP; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
  void main(){ vec2 u = vP*.5+.5; vec4 m = texture(uTex, u); float a = texture(uTex, u+vec2(-1,-1)*uPx).a, b = texture(uTex, u+vec2(1,-1)*uPx).a, c = texture(uTex, u+vec2(-1,1)*uPx).a, d = texture(uTex, u+vec2(1,1)*uPx).a, lo = min(m.a, min(min(a,b),min(c,d))), hi = max(m.a, max(max(a,b),max(c,d)));
    if (hi - lo < max(.09, hi*.2)) { o = vec4(m.rgb, 1.); return; } vec2 g = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); float k = 1./(min(abs(g.x), abs(g.y)) + max((a+b+c+d)*.03, .008)); g = clamp(g*k, -6., 6.)*uPx;
    vec3 A = .5*(texture(uTex, u+g*(-1./6.)).rgb + texture(uTex, u+g*(1./6.)).rgb), B = A*.5 + .25*(texture(uTex, u-g*.5).rgb + texture(uTex, u+g*.5).rgb); float l = dot(B, vec3(.299,.587,.114)); o = vec4(l < lo || l > hi ? A : B, 1.); }`;

// ---- the sun's own view of the world
const shChunkVS = HEAD + `uniform mat4 uShM; uniform float uTime; ${WAVE}${SHADOW_GEO} out vec2 vT; flat out float vLay; void main(){ float kind = floor(aT.w/8.); vec3 p = swayed(aP, kind, aP + uW, aT.y) + uO; gl_Position = vec4(warp((uShM*vec4(p, 1.)).xyz), 1.); vT = aT.xy/16.; vLay = aT.z; }`;
const shChunkFS = HEAD + `in vec2 vT; flat in float vLay; uniform mediump sampler2DArray uTex; void main(){ if (texture(uTex, vec3(vT, vLay)).a < .4) discard; }`;
const shEntVS = HEAD + `in vec3 aP; in vec2 aU; in vec4 aC; in vec4 aE; uniform mat4 uShM; ${SHADOW_GEO} out vec2 vU; out float vA; void main(){ gl_Position = vec4(warp((uShM*vec4(aP, 1.)).xyz), 1.); vU = aU; vA = aC.a*(1. - step(.5, aE.z)); }`;
const shEntFS = HEAD + `in vec2 vU; in float vA; uniform sampler2D uTex; void main(){ if (texture(uTex, vU).a*vA < .5) discard; }`;

const C3 = ['aP', 'aT', 'aL'], E4 = ['aP', 'aU', 'aC', 'aE'];
return Object.assign({ chunk: [chunkVS, chunkFS, C3], water: [chunkVS, waterFS, C3], ent: [entVS, entFS, E4], sky: [quadVS, skyFS, ['aP']], pic: [quadVS, PIC, ['aP']], reel: [quadVS, REEL, ['aP']], crest: [quadVS, CREST, ['aP']] },
  Q ? { down: [quadVS, DOWN, ['aP']], up: [quadVS, UP, ['aP']], final: [quadVS, FINAL, ['aP']], fxaa: [quadVS, FXAA, ['aP']], shChunk: [shChunkVS, shChunkFS, C3], shEnt: [shEntVS, shEntFS, E4] } : {},
  Q > 1 ? { beams: [quadVS, BEAMS, ['aP']], add: [quadVS, ADD, ['aP']] } : {});
};
