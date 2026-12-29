/**
 * Shared GLSL noise & Planckian blackbody color functions.
 * Compatible with Three.js ShaderMaterial (GLSL ES 1.00 / WebGL1 & WebGL2).
 * Never redeclares Three.js built-in attributes or uniforms.
 */

export const NOISE_GLSL_CHUNKS = /* glsl */ `
vec3 mod289_v3(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289_v4(vec4 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

float mod289_f(float x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute_v4(vec4 x) {
  return mod289_v4(((x * 34.0) + 1.0) * x);
}

float permute_f(float x) {
  return mod289_f(((x * 34.0) + 1.0) * x);
}

vec4 taylorInvSqrt_v4(vec4 r) {
  return 1.79284291400159 - 0.85373472095314 * r;
}

float taylorInvSqrt_f(float r) {
  return 1.79284291400159 - 0.85373472095314 * r;
}

// 3D Simplex Noise (Ashima Arts)
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289_v3(i);
  vec4 p = permute_v4(
    permute_v4(
      permute_v4(i.z + vec4(0.0, i1.z, i2.z, 1.0)) +
      i.y + vec4(0.0, i1.y, i2.y, 1.0)
    ) +
    i.x + vec4(0.0, i1.x, i2.x, 1.0)
  );

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt_v4(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

// 4D Simplex Noise (Ashima Arts)
vec4 grad4(float j, vec4 ip) {
  const vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
  vec4 p;
  vec4 s;
  p.xyz = floor(fract(vec3(j) * ip.xyz) * 7.0) * ip.z - 1.0;
  p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
  s = vec4(lessThan(p, vec4(0.0)));
  p.xyz = p.xyz + (s.xyz * 2.0 - 1.0) * s.www;
  return p;
}

float snoise4D(vec4 v) {
  const vec4 F4 = vec4(
    0.309016994374947451,
    0.309016994374947451,
    0.309016994374947451,
    0.309016994374947451
  );
  const vec4 C = vec4(
    0.138196601125011,
    0.276393202250021,
    0.414589803375032,
    -0.447213595499958
  );

  vec4 i = floor(v + dot(v, F4));
  vec4 x0 = v - i + dot(i, C.xxxx);

  vec4 i0;
  vec3 isX = step(x0.yzw, x0.xxx);
  vec3 isYZ = step(x0.zww, x0.yyz);
  i0.x = isX.x + isX.y + isX.z;
  i0.yzw = 1.0 - isX;
  i0.y += isYZ.x + isYZ.y;
  i0.zw += 1.0 - isYZ.xy;
  i0.z += isYZ.z;
  i0.w += 1.0 - isYZ.z;

  vec4 i3 = clamp(i0, 0.0, 1.0);
  vec4 i2 = clamp(i0 - 1.0, 0.0, 1.0);
  vec4 i1 = clamp(i0 - 2.0, 0.0, 1.0);

  vec4 x1 = x0 - i1 + C.xxxx;
  vec4 x2 = x0 - i2 + C.yyyy;
  vec4 x3 = x0 - i3 + C.zzzz;
  vec4 x4 = x0 + C.wwww;

  i = mod289_v4(i);
  float j0 = permute_f(permute_f(permute_f(permute_f(i.w) + i.z) + i.y) + i.x);
  vec4 j1 = permute_v4(
    permute_v4(
      permute_v4(
        permute_v4(i.w + vec4(i1.w, i2.w, i3.w, 1.0)) +
        i.z + vec4(i1.z, i2.z, i3.z, 1.0)
      ) +
      i.y + vec4(i1.y, i2.y, i3.y, 1.0)
    ) +
    i.x + vec4(i1.x, i2.x, i3.x, 1.0)
  );

  vec4 ip = vec4(1.0 / 294.0, 1.0 / 49.0, 1.0 / 7.0, 0.0);

  vec4 p0 = grad4(j0, ip);
  vec4 p1 = grad4(j1.x, ip);
  vec4 p2 = grad4(j1.y, ip);
  vec4 p3 = grad4(j1.z, ip);
  vec4 p4 = grad4(j1.w, ip);

  vec4 norm = taylorInvSqrt_v4(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  p4 *= taylorInvSqrt_f(dot(p4, p4));

  vec3 m0 = max(0.6 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
  vec2 m1 = max(0.6 - vec2(dot(x3, x3), dot(x4, x4)), 0.0);
  m0 = m0 * m0;
  m1 = m1 * m1;

  return 49.0 * (
    dot(m0 * m0, vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2))) +
    dot(m1 * m1, vec2(dot(p3, x3), dot(p4, x4)))
  );
}

vec3 hash33(vec3 p) {
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453123);
}

// 3D Worley cellular noise returning vec2(F1, F2)
vec2 worley3D(vec3 p) {
  vec3 n = floor(p);
  vec3 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;

  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 o = hash33(n + g);
        vec3 r = g + o - f;
        float d = dot(r, r);
        if (d < f1) {
          f2 = f1;
          f1 = d;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
  }
  return vec2(sqrt(f1), sqrt(f2));
}

float worleyCellular(vec3 p) {
  vec2 w = worley3D(p);
  return clamp(w.y - w.x, 0.0, 1.0);
}

// Multi-octave 3D FBM
float fbm3D(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  vec3 shift = vec3(19.3, 47.1, 11.7);
  for (int i = 0; i < 5; i++) {
    value += amplitude * snoise(p);
    p = p * 2.03 + shift;
    amplitude *= 0.5;
  }
  return value;
}

// Multi-octave 4D FBM
float fbm4D(vec4 p) {
  float value = 0.0;
  float amplitude = 0.5;
  vec4 shift = vec4(17.1, 31.7, 13.3, 7.9);
  for (int i = 0; i < 4; i++) {
    value += amplitude * snoise4D(p);
    p = p * 2.02 + shift;
    amplitude *= 0.5;
  }
  return value;
}

// Divergence-free 3D curl noise
vec3 curlNoise3D(vec3 p) {
  const float e = 0.06;
  float n1 = snoise(p + vec3(0.0, e, 0.0));
  float n2 = snoise(p - vec3(0.0, e, 0.0));
  float n3 = snoise(p + vec3(0.0, 0.0, e));
  float n4 = snoise(p - vec3(0.0, 0.0, e));
  float n5 = snoise(p + vec3(e, 0.0, 0.0));
  float n6 = snoise(p - vec3(e, 0.0, 0.0));

  float x = (n1 - n2) - (n3 - n4);
  float y = (n3 - n4) - (n5 - n6);
  float z = (n5 - n6) - (n1 - n2);

  vec3 c = vec3(x, y, z) / (2.0 * e);
  float len = length(c);
  return len > 0.0001 ? c / len : vec3(0.0, 1.0, 0.0);
}

// Planckian blackbody locus approximation for 1800K - 45000K
vec3 kelvinToRGB(float kelvin) {
  float temp = clamp(kelvin, 1800.0, 45000.0) * 0.01;
  float r;
  float g;
  float b;

  if (temp <= 66.0) {
    r = 255.0;
    g = 99.4708025861 * log(max(temp, 1.0)) - 161.1195681661;
    if (temp <= 19.0) {
      b = 0.0;
    } else {
      b = 138.5177312231 * log(max(temp - 10.0, 1.0)) - 305.0447927307;
    }
  } else {
    float t60 = max(temp - 60.0, 0.1);
    r = 329.698727446 * pow(t60, -0.1332047592);
    g = 288.1221695283 * pow(t60, -0.0755148492);
    b = 255.0;
  }

  vec3 col = clamp(vec3(r, g, b) / 255.0, 0.0, 1.0);
  // Subtle crimson warmth below 2400K for brown dwarfs and late M supergiants
  float coolFactor = 1.0 - smoothstep(1800.0, 2600.0, clamp(kelvin, 1800.0, 45000.0));
  col = mix(col, vec3(0.95, 0.24, 0.06), coolFactor * 0.42);
  return pow(max(col, vec3(0.0001)), vec3(1.12));
}
`;
