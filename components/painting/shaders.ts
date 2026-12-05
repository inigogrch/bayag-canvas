// Painterly filter: an anisotropic Kuwahara filter with polynomial sector weighting
// (Kyprianidis, Semmo, Kang and Döllner, 2010; after Papari et al.), the technique behind
// Maxime Heckel's painterly shaders. Passes:
//   1. cover: draw the image, cropped like CSS object-fit: cover, at the canvas's size
//   2. tensor: the local structure tensor from Sobel gradients
//   3–4. blur the tensor (separable Gaussian) so stroke directions flow smoothly
//   5. kuwahara: for each pixel, an ellipse stretched and turned along the local edge, split into
//      8 weighted sectors; the result favours the sectors whose colour varies least
//   6. finish: colour banding, saturation, impasto (the strokes lit as raised paint) and paper grain

export const VERTEX = /* glsl */ `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

export const COVER = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uImage;
uniform vec2 uCropMin;
uniform vec2 uCropMax;
void main() {
  outColor = vec4(texture(uImage, mix(uCropMin, uCropMax, vUv)).rgb, 1.0);
}`

export const TENSOR = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
vec3 px(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
  vec3 sx = (-px(-1., -1.) - 2.0 * px(-1., 0.) - px(-1., 1.) + px(1., -1.) + 2.0 * px(1., 0.) + px(1., 1.)) / 4.0;
  vec3 sy = (-px(-1., -1.) - 2.0 * px(0., -1.) - px(1., -1.) + px(-1., 1.) + 2.0 * px(0., 1.) + px(1., 1.)) / 4.0;
  outColor = vec4(dot(sx, sx), dot(sy, sy), dot(sx, sy), 1.0);
}`

export const BLUR = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uDir;
void main() {
  // 9-tap Gaussian, sigma about 2 texels.
  float w[5] = float[](0.2270, 0.1945, 0.1216, 0.0540, 0.0162);
  vec4 sum = texture(uTex, vUv) * w[0];
  for (int i = 1; i < 5; i++) {
    sum += texture(uTex, vUv + uDir * float(i)) * w[i];
    sum += texture(uTex, vUv - uDir * float(i)) * w[i];
  }
  outColor = sum;
}`

export const KUWAHARA = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform sampler2D uTensor;
uniform vec2 uTexel;
uniform float uRadius;
uniform float uAlpha;
uniform float uHardness;
uniform float uSharpness;

const int N = 8;
const int MAX_EXTENT = 14;

void main() {
  vec3 t = texture(uTensor, vUv).rgb;
  float E = t.x, G = t.y, F = t.z;
  float root = sqrt((E - G) * (E - G) + 4.0 * F * F);
  float l1 = 0.5 * (E + G + root);
  float l2 = 0.5 * (E + G - root);
  vec2 v = vec2(l1 - E, -F);
  vec2 dir = length(v) > 0.0 ? normalize(v) : vec2(0.0, 1.0);
  float phi = -atan(dir.y, dir.x);
  float A = (l1 + l2 > 0.0) ? (l1 - l2) / (l1 + l2) : 0.0;

  float a = uRadius * clamp((uAlpha + A) / uAlpha, 0.1, 2.0);
  float b = uRadius * clamp(uAlpha / (uAlpha + A), 0.1, 2.0);
  float c = cos(phi), s = sin(phi);
  mat2 SR = mat2(0.5 / a, 0.0, 0.0, 0.5 / b) * mat2(c, -s, s, c);
  int maxX = min(MAX_EXTENT, int(sqrt(a * a * c * c + b * b * s * s)));
  int maxY = min(MAX_EXTENT, int(sqrt(a * a * s * s + b * b * c * c)));

  float zeta = 2.0 / uRadius;
  float zeroCross = 0.58;
  float sinZero = sin(zeroCross);
  float eta = (zeta + cos(zeroCross)) / (sinZero * sinZero);

  vec4 m[N];
  vec3 sq[N];
  for (int k = 0; k < N; k++) { m[k] = vec4(0.0); sq[k] = vec3(0.0); }

  for (int y = -MAX_EXTENT; y <= MAX_EXTENT; y++) {
    if (y < -maxY || y > maxY) continue;
    for (int x = -MAX_EXTENT; x <= MAX_EXTENT; x++) {
      if (x < -maxX || x > maxX) continue;
      vec2 p = SR * vec2(float(x), float(y));
      if (dot(p, p) > 0.25) continue;
      vec3 col = texture(uTex, vUv + vec2(float(x), float(y)) * uTexel).rgb;
      float w[N];
      float sum = 0.0, z, vxx, vyy;
      vxx = zeta - eta * p.x * p.x;
      vyy = zeta - eta * p.y * p.y;
      z = max(0.0, p.y + vxx); w[0] = z * z; sum += w[0];
      z = max(0.0, -p.x + vyy); w[2] = z * z; sum += w[2];
      z = max(0.0, -p.y + vxx); w[4] = z * z; sum += w[4];
      z = max(0.0, p.x + vyy); w[6] = z * z; sum += w[6];
      vec2 q = 0.70710678 * vec2(p.x - p.y, p.x + p.y);
      vxx = zeta - eta * q.x * q.x;
      vyy = zeta - eta * q.y * q.y;
      z = max(0.0, q.y + vxx); w[1] = z * z; sum += w[1];
      z = max(0.0, -q.x + vyy); w[3] = z * z; sum += w[3];
      z = max(0.0, -q.y + vxx); w[5] = z * z; sum += w[5];
      z = max(0.0, q.x + vyy); w[7] = z * z; sum += w[7];
      float g = exp(-3.125 * dot(p, p)) / max(sum, 1e-6);
      for (int k = 0; k < N; k++) {
        float wk = w[k] * g;
        m[k] += vec4(col * wk, wk);
        sq[k] += col * col * wk;
      }
    }
  }

  vec4 outSum = vec4(0.0);
  for (int k = 0; k < N; k++) {
    if (m[k].w <= 0.0) continue;
    vec3 mean = m[k].rgb / m[k].w;
    vec3 variance = abs(sq[k] / m[k].w - mean * mean);
    float sigma2 = variance.r + variance.g + variance.b;
    float wk = 1.0 / (1.0 + pow(uHardness * 1000.0 * sigma2, 0.5 * uSharpness));
    outSum += vec4(mean * wk, wk);
  }
  outColor = vec4(outSum.w > 0.0 ? outSum.rgb / outSum.w : texture(uTex, vUv).rgb, 1.0);
}`

export const FINISH = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uLevels;
uniform float uSaturation;
uniform float uGrain;
uniform float uSeed;
uniform float uDepth;
uniform float uLight;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float height(vec2 uv) { return lum(texture(uTex, uv).rgb); }

void main() {
  vec3 col = texture(uTex, vUv).rgb;

  // Banding by brightness, so colours keep their hue while tones step like paint.
  if (uLevels > 1.0) {
    float l = lum(col);
    float stepped = floor(l * uLevels + 0.5) / uLevels;
    col *= mix(1.0, stepped / max(l, 1e-4), 0.55);
  }
  col = mix(vec3(lum(col)), col, uSaturation);

  // Impasto: treat brightness as the height of the paint and light it from one side.
  if (uDepth > 0.0) {
    vec2 t = 1.0 / uSize;
    float hx = height(vUv + vec2(t.x, 0.0)) - height(vUv - vec2(t.x, 0.0));
    float hy = height(vUv + vec2(0.0, t.y)) - height(vUv - vec2(0.0, t.y));
    vec3 n = normalize(vec3(-hx * uDepth * 6.0, -hy * uDepth * 6.0, 1.0));
    vec3 l = normalize(vec3(cos(uLight), sin(uLight), 0.9));
    float diffuse = clamp(dot(n, l), 0.0, 1.0);
    float flat_ = l.z / length(l);
    float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
    col *= mix(1.0, diffuse / flat_, 0.9);
    col += spec * 0.18 * uDepth;
  }

  // Paper: a fine tooth plus a slower, cloudier unevenness.
  vec2 p = vUv * uSize;
  float tooth = noise(p * 0.9) * 0.6 + noise(p * 0.23) * 0.4;
  col *= 1.0 - uGrain * (tooth - 0.5);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`
