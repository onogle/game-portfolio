/**
 * digitalFireworksRenderer.ts
 *
 * Self-contained, dependency-free Canvas 2D procedural fireworks FX module
 * for digital game rendering (virtual light-sculpture effect only).
 *
 * Integration adapter:
 *   renderFireworkBurst(ctx, x, y, scale, time, seed, palette, kind, options?)
 *
 * Design goals:
 *   - Feathered, depth-layered aerial light sculptures (NOT dotted outlines,
 *     hard uniform rings, or flat confetti).
 *   - Stateless, deterministic trajectories via closed-form drag ballistics.
 *   - Mobile-first performance: zero shadowBlur, zero ctx.filter, cached radial
 *     glow sprites with gradient fallback, batched multi-band filament strokes,
 *     and reusable scratch buffers.
 *   - Zero side effects on game score, hit detection, gameplay timing, or BGM.
 */

// ---------------------------------------------------------------------------
// Public Types
// ---------------------------------------------------------------------------

                          
           
                  
           
                   
            
                
                 

                               
                  
                     
                 
                   
                           
                     
                  
                   
                   

                                                        

                                  
                                                 
               
                                     
                
                                       
                  
                                            
              
                                       
               
                                                                              
                
                                               
                
 

                                        
                                                            
                            
                                                          
                 
                                                                                 
                 
                                                                       
                    
                                                                                 
               
                                                                  
                  
                                           
                    
                                                                         
                     
                                                                              
                          
                                                           
                      
                                                                 
                               
                                                         
                             
 

                                 
              
                
                 
               
 

                                       
             
                     
                             
            
            
                
                
                   
              
                 
                
                                               
 

                               
                
                 
                                                                           
                   
                                     
                                           
 

                                           
                
                 
                                                              
               
                                                            
                         
     
                                                              
                                                                  
                                                                         
     
                 
                                                                         
                                
                                               
                                     
                                                                            
                            
                                                                  
                               
                                                                        
                            
                                
                 
 

// ---------------------------------------------------------------------------
// Constants & Palettes
// ---------------------------------------------------------------------------

/** Nominal burst core radius (px) when `scale = 1` (outer fringe reaches ~1.28x). */
export const NOMINAL_RADIUS_PX = 112;

const TWO_PI = Math.PI * 2;
const HEART_CDF_SAMPLES = 256;
const MAX_SPEC_CACHE = 48;
const MAX_SPRITE_CACHE = 64;
const SEG_COUNT = 8; // 9 points along each curved filament
const ALPHA_BUCKETS = [0.12, 0.25, 0.47, 0.72]         ;

export const FIREWORK_PALETTES                                             = {
  /** Reference left sculpture: electric cyan & ice-blue feathered heart */
  cyanIceHeart: {
    halo: '#315DAD',
    outer: '#4297C9',
    primary: '#69C5E5',
    mid: '#A7D8E7',
    core: '#D7E8ED',
    glint: '#9CDAD7',
    inner: '#70A1CB',
  },
  /** Reference right sculpture: violet/lilac-pink multi-burst heart + turquoise glints */
  violetTealHeart: {
    halo: '#7147A1',
    outer: '#A47BC8',
    primary: '#C48DD7',
    mid: '#DDA7DA',
    core: '#F0D9EC',
    glint: '#82D0C8',
    inner: '#D78ABB',
  },
  /** 90–99 score reward: luminous champagne-gold aerial heart */
  goldenHeart: {
    halo: '#A76A32',
    outer: '#D7A352',
    primary: '#E9C377',
    mid: '#F0D99F',
    core: '#F4E6C2',
    glint: '#F4D7CA',
    inner: '#D9A477',
  },
  peonyRoseAqua: {
    halo: '#BE185D',
    outer: '#F43F8E',
    primary: '#FF88B7',
    mid: '#FFD4E8',
    core: '#EBDCE3',
    glint: '#5FF5E9',
    inner: '#A78BFA',
  },
  chrysanthemumSapphire: {
    halo: '#1D4ED8',
    outer: '#38BDF8',
    primary: '#7DD3FC',
    mid: '#E0F2FE',
    core: '#E9E4DF',
    glint: '#FDE68A',
    inner: '#818CF8',
  },
  willowChampagne: {
    halo: '#92400E',
    outer: '#D97706',
    primary: '#F4C46B',
    mid: '#FDEAB3',
    core: '#FFFCEF',
    glint: '#BAE6FD',
    inner: '#D7A352',
  },
  sideTealMint: {
    halo: '#0F766E',
    outer: '#14B8A6',
    primary: '#4DF0DC',
    mid: '#B6FFF6',
    core: '#F2FFFD',
    glint: '#93C5FD',
    inner: '#38BDF8',
  },
  sideLilacRose: {
    halo: '#86198F',
    outer: '#C026D3',
    primary: '#EB7DF5',
    mid: '#FAD2FA',
    core: '#FFF7FE',
    glint: '#5EF2E8',
    inner: '#FB7185',
  },
  /** Hidden 100-point celestial aura: pearl aurora + iridescent cyan/orchid */
  mysteryCrown: {
    halo: '#4F46E5',
    outer: '#8B5CF6',
    primary: '#67E8F9',
    mid: '#FDE7F3',
    core: '#FFFDF5',
    glint: '#E9C377',
    inner: '#F472B6',
  },
};

const QUALITY_SETTINGS         
                  
                                                                      
  = {
  low: { filamentScale: 0.45, sparkScale: 0.5, heroGradients: 0 },
  medium: { filamentScale: 0.78, sparkScale: 0.8, heroGradients: 18 },
  high: { filamentScale: 1.0, sparkScale: 1.0, heroGradients: 40 },
};

// ---------------------------------------------------------------------------
// Internal Geometry & Color Types
// ---------------------------------------------------------------------------

const SLOT_HALO = 0;
const SLOT_OUTER = 1;
const SLOT_PRIMARY = 2;
const SLOT_MID = 3;
const SLOT_CORE = 4;
const SLOT_GLINT = 5;
const SLOT_INNER = 6;
const COLOR_SLOT_COUNT = 7;

                                           
                                             

                           
              
                                                    
                                                                         
 

                    
                                                       
             
             
                                               
             
             
                                      
               
                                                        
                  
                                       
                     
                                    
                
                                  
               
                                             
                    
                                               
                
                                                 
                     
                                                      
                
                                             
                  
                                                                      
                     
                                           
                     
                                            
                      
                                
                       
                                       
                     
                                 
                      
                                                                              
                  
                                                       
                      
 

                      
             
             
                
               
                 
                  
                      
                   
               
                
 

                      
             
             
             
             
               
                  
                
               
               
                  
                      
                
                 
 

                     
                     
                          
                       
                        
                            
                       
                                                               
                        
 

                               
                
                 
                                                          
 

                
            
            
 

// ---------------------------------------------------------------------------
// Deterministic Seeding & PRNG
// ---------------------------------------------------------------------------

function hashSeed(seed                 )         {
  if (typeof seed === 'string') {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  const n = Number.isFinite(seed) ? seed : 0;
  const intPart = Math.floor(n) | 0;
  const fracPart = Math.floor((n - Math.floor(n)) * 4294967296) >>> 0;
  let h = (intPart ^ Math.imul(fracPart ^ 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function createRng(seed        )               {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng              , min        , max        )         {
  return min + (max - min) * rng();
}

/** Approximate normal random [-3..3] via Irwin–Hall (zero log/cos cost). */
function randGauss(rng              )         {
  return (rng() + rng() + rng() - 1.5) * 1.65;
}

function clamp(v        , min        , max        )         {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0        , edge1        , x        )         {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Palette Parsing & Sprite Cache
// ---------------------------------------------------------------------------

function parseHexRGB(input        , fallback     )      {
  const s = input.trim();
  if (s.startsWith('#')) {
    if (s.length === 4) {
      const r = parseInt(s[1] + s[1], 16);
      const g = parseInt(s[2] + s[2], 16);
      const b = parseInt(s[3] + s[3], 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [r, g, b];
      }
    } else if (s.length >= 7) {
      const r = parseInt(s.slice(1, 3), 16);
      const g = parseInt(s.slice(3, 5), 16);
      const b = parseInt(s.slice(5, 7), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [r, g, b];
      }
    }
  }
  const m = s.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    return [
      clamp(Number(m[1]), 0, 255),
      clamp(Number(m[2]), 0, 255),
      clamp(Number(m[3]), 0, 255),
    ];
  }
  return fallback;
}

function rgbStr(c     )         {
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function rgbaStr(c     , a        )         {
  return `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(4)})`;
}

const resolvedPaletteCache = new Map                         ();

function resolvePalette(
  palette                                              
)                  {
  const base = FIREWORK_PALETTES.cyanIceHeart;
  const full                  =
    typeof palette === 'string'
      ? FIREWORK_PALETTES[palette] ?? base
      : {
          halo: palette.halo ?? base.halo,
          outer: palette.outer ?? base.outer,
          primary: palette.primary ?? base.primary,
          mid: palette.mid ?? base.mid,
          core: palette.core ?? base.core,
          glint: palette.glint ?? base.glint,
          inner: palette.inner ?? base.inner,
        };

  const key = `${full.halo}|${full.outer}|${full.primary}|${full.mid}|${full.core}|${full.glint}|${full.inner}`;
  const cached = resolvedPaletteCache.get(key);
  if (cached) return cached;

  const rgb                                      = [
    parseHexRGB(full.halo, [10, 107, 255]),
    parseHexRGB(full.outer, [12, 182, 255]),
    parseHexRGB(full.primary, [61, 230, 255]),
    parseHexRGB(full.mid, [162, 245, 255]),
    parseHexRGB(full.core, [242, 254, 255]),
    parseHexRGB(full.glint, [107, 255, 234]),
    parseHexRGB(full.inner, [79, 160, 255]),
  ];

  const resolved                  = {
    key,
    rgb,
    css: [
      rgbStr(rgb[0]),
      rgbStr(rgb[1]),
      rgbStr(rgb[2]),
      rgbStr(rgb[3]),
      rgbStr(rgb[4]),
      rgbStr(rgb[5]),
      rgbStr(rgb[6]),
    ],
  };

  if (resolvedPaletteCache.size > 64) {
    resolvedPaletteCache.clear();
  }
  resolvedPaletteCache.set(key, resolved);
  return resolved;
}

const spriteCache = new Map                             ();

function createOffscreen()                             {
  return null;
}

function getGlowSprite(
  inner     ,
  mid     ,
  outer     ,
  size = 128
)                             {
  const key = `${size}:${inner[0]},${inner[1]},${inner[2]}|${mid[0]},${mid[1]},${mid[2]}|${outer[0]},${outer[1]},${outer[2]}`;
  const hit = spriteCache.get(key);
  if (hit) {
    // Refresh LRU position
    spriteCache.delete(key);
    spriteCache.set(key, hit);
    return hit;
  }

  const canvas = createOffscreen();
  if (!canvas) return null;
  const gctx = canvas.getContext('2d');
  if (!gctx) return null;

  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  // Approximates PSF: pin-hot center + smooth saturated aura + long faint skirt
  grad.addColorStop(0.0, rgbaStr(inner, 0.92));
  grad.addColorStop(0.09, rgbaStr(inner, 0.62));
  grad.addColorStop(0.22, rgbaStr(mid, 0.34));
  grad.addColorStop(0.45, rgbaStr(outer, 0.125));
  grad.addColorStop(0.74, rgbaStr(outer, 0.028));
  grad.addColorStop(1.0, rgbaStr(outer, 0.0));

  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);

  if (spriteCache.size >= MAX_SPRITE_CACHE) {
    const oldest = spriteCache.keys().next().value;
    if (oldest !== undefined) spriteCache.delete(oldest);
  }
  spriteCache.set(key, canvas);
  return canvas;
}

function drawGlowBlob(
  ctx                          ,
  cx        ,
  cy        ,
  radius        ,
  inner     ,
  mid     ,
  outer     ,
  alpha        ,
  useSpriteCache         
)       {
  if (radius <= 0.5 || alpha <= 0.002) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = clamp(alpha, 0, 1);

  if (useSpriteCache) {
    const sprite = getGlowSprite(inner, mid, outer, 128);
    if (sprite) {
      ctx.drawImage(
        sprite                                ,
        cx - radius,
        cy - radius,
        radius * 2,
        radius * 2
      );
      ctx.globalAlpha = prevAlpha;
      return;
    }
  }

  // Fallback: direct radial gradient (also guarantees smooth look in headless mocks)
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0.0, rgbaStr(inner, 0.92));
  grad.addColorStop(0.09, rgbaStr(inner, 0.62));
  grad.addColorStop(0.22, rgbaStr(mid, 0.34));
  grad.addColorStop(0.45, rgbaStr(outer, 0.125));
  grad.addColorStop(0.74, rgbaStr(outer, 0.028));
  grad.addColorStop(1.0, rgbaStr(outer, 0.0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TWO_PI);
  ctx.fill();
  ctx.globalAlpha = prevAlpha;
}

// ---------------------------------------------------------------------------
// Arc-Length Parameterized Heart Curve (Canvas +Y Down, Centered at 0,0)
// ---------------------------------------------------------------------------

                       
            
            
             
             
 

const heartArcLengthCDF = new Float32Array(HEART_CDF_SAMPLES + 1);
const heartParamLUT = new Float32Array(HEART_CDF_SAMPLES + 1);

function rawHeartPoint(t        )       {
  const s = Math.sin(t);
  const x = 16 * s * s * s;
  const yMath =
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t);
  // Flip Y to Canvas downward coordinates and center vertically around 0
  return { x: x / 16.0, y: (-yMath - 2.55) / 16.0 };
}

(function initHeartLUT() {
  let accum = 0;
  let prev = rawHeartPoint(0);
  heartArcLengthCDF[0] = 0;
  heartParamLUT[0] = 0;
  for (let i = 1; i <= HEART_CDF_SAMPLES; i++) {
    const t = (i / HEART_CDF_SAMPLES) * TWO_PI;
    const p = rawHeartPoint(t);
    accum += Math.hypot(p.x - prev.x, p.y - prev.y);
    heartArcLengthCDF[i] = accum;
    heartParamLUT[i] = t;
    prev = p;
  }
  const inv = accum > 0 ? 1 / accum : 1;
  for (let i = 0; i <= HEART_CDF_SAMPLES; i++) {
    heartArcLengthCDF[i] *= inv;
  }
})();

function sampleHeartByArcLength(u        )              {
  const wrapped = ((u % 1) + 1) % 1;
  let lo = 0;
  let hi = HEART_CDF_SAMPLES;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (heartArcLengthCDF[mid] < wrapped) lo = mid;
    else hi = mid;
  }
  const c0 = heartArcLengthCDF[lo];
  const c1 = heartArcLengthCDF[hi];
  const frac = c1 > c0 ? (wrapped - c0) / (c1 - c0) : 0;
  const t = heartParamLUT[lo] + (heartParamLUT[hi] - heartParamLUT[lo]) * frac;

  const p = rawHeartPoint(t);
  const eps = 0.008;
  const pPrev = rawHeartPoint(t - eps);
  const pNext = rawHeartPoint(t + eps);
  const tx = pNext.x - pPrev.x;
  const ty = pNext.y - pPrev.y;
  const len = Math.hypot(tx, ty) || 1;
  // Outward normal for clockwise Canvas traversal
  return { x: p.x, y: p.y, nx: ty / len, ny: -tx / len };
}

// ---------------------------------------------------------------------------
// Closed-Form Drag Ballistics (Stateless & Time-Scrubbable)
// ---------------------------------------------------------------------------

function evalTrajectory(
  ox        ,
  oy        ,
  vx        ,
  vy        ,
  drag        ,
  gravity        ,
  windX        ,
  age        ,
  out      
)       {
  if (age <= 0) {
    out.x = ox;
    out.y = oy;
    return;
  }
  if (drag < 1e-3) {
    const halfT2 = 0.5 * age * age;
    out.x = ox + vx * age + windX * halfT2;
    out.y = oy + vy * age + gravity * halfT2;
    return;
  }
  const exp = Math.exp(-drag * age);
  const c1 = (1 - exp) / drag;
  const c2 = (age - c1) / drag;
  out.x = ox + vx * c1 + windX * c2;
  out.y = oy + vy * c1 + gravity * c2;
}

// ---------------------------------------------------------------------------
// Procedural Burst Spec Builders (Cached by seed + kind + quality)
// ---------------------------------------------------------------------------

function addHeartFilaments(
  rng              ,
  filaments            ,
  microBursts              ,
  glints              ,
  quality                 ,
  isCluster         ,
  isMystery         
)       {
  const qs = QUALITY_SETTINGS[quality];
  const baseOuter = isMystery ? 320 : isCluster ? 315 : 340;
  const baseInner = isMystery ? 240 : isCluster ? 230 : 245;
  const baseFringe = isMystery ? 155 : 150;

  const outerCount = Math.round(baseOuter * qs.filamentScale);
  const innerCount = Math.round(baseInner * qs.filamentScale);
  const fringeCount = Math.round(baseFringe * qs.filamentScale);
  const heroTarget = qs.heroGradients;
  const heroEvery = heroTarget > 0 ? Math.max(1, Math.floor(outerCount / heroTarget)) : 999999;

  // 1) Primary feathered heart mantle (3D depth-layered, arc-length uniform + organic jitter)
  for (let i = 0; i < outerCount; i++) {
    const u = (i + randRange(rng, 0.08, 0.92)) / outerCount;
    const h = sampleHeartByArcLength(u);
    const len = Math.hypot(h.x, h.y) || 1;
    const rx = h.x / len;
    const ry = h.y / len;

    // Slight radial/normal blend softens the top cleft and gives winged feather tips
    const normalBlend = randRange(rng, 0.02, 0.095);
    let dx = rx * (1 - normalBlend) + h.nx * normalBlend;
    let dy = ry * (1 - normalBlend) + h.ny * normalBlend;

    // Small angular organic feather scatter
    const jitterAng = randGauss(rng) * (isCluster ? 0.045 : 0.032);
    const ca = Math.cos(jitterAng);
    const sa = Math.sin(jitterAng);
    const jx = dx * ca - dy * sa;
    const jy = dx * sa + dy * ca;
    dx = jx;
    dy = jy;
    const dLen = Math.hypot(dx, dy) || 1;
    dx /= dLen;
    dy /= dLen;

    // Organic heart-radius modulation (prevents rigid uniform perimeter)
    const shellScale = clamp(0.98 + randGauss(rng) * 0.068, 0.79, 1.15);
    const depth = randRange(rng, -1, 1);
    const drag = randRange(rng, 2.35, 2.95);
    const speed = len * shellScale * drag * randRange(rng, 1.02, 1.18);

    // Slight origin scattering keeps the heart interior lush, never pinhole-stiff
    const ox = h.x * randRange(rng, 0.04, 0.14) + randGauss(rng) * 0.018;
    const oy = h.y * randRange(rng, 0.04, 0.14) + randGauss(rng) * 0.018;

    const rColor = rng();
    const slot            =
      isCluster && rColor < 0.15
        ? SLOT_GLINT
        : rColor < 0.24
          ? SLOT_OUTER
          : rColor < 0.72
            ? SLOT_PRIMARY
            : SLOT_MID;
    const tipSlot            =
      isCluster && rng() < 0.26
        ? SLOT_GLINT
        : isMystery && rng() < 0.32
          ? SLOT_GLINT
          : SLOT_CORE;

    filaments.push({
      vx: dx * speed,
      vy: dy * speed,
      ox,
      oy,
      drag,
      gravity: randRange(rng, 0.025, 0.07),
      windFactor: randRange(rng, 0.75, 1.25),
      delay: randRange(rng, 0.0, 0.095) + (1 - Math.abs(depth)) * 0.02,
      life: randRange(rng, 1.75, 2.55),
      trailSpan: randRange(rng, 0.36, 0.52),
      width: randRange(rng, 1.25, 2.15) * (0.78 + 0.32 * (depth * 0.5 + 0.5)),
      brightness: randRange(rng, 0.78, 1.16) * (0.74 + 0.34 * (depth * 0.5 + 0.5)),
      depth,
      slot,
      tipSlot,
      flutterAmp: randRange(rng, 0.008, 0.024),
      flutterFreq: randRange(rng, 3.2, 6.4),
      flutterPhase: randRange(rng, 0, TWO_PI),
      twinkleAmp: randRange(rng, 0.12, 0.42),
      twinkleFreq: randRange(rng, 10, 22),
      isHero: i % heroEvery === 0,
      hasCrackle: rng() < (isMystery ? 0.18 : 0.08),
    });
  }

  // 2) Inner lush heart chamber (fills the sculpture with velvety luminous depth)
  for (let i = 0; i < innerCount; i++) {
    const u = rng();
    const h = sampleHeartByArcLength(u);
    const fillRadial = Math.sqrt(randRange(rng, 0.05, 0.72));
    const depth = randRange(rng, -0.85, 0.85);
    const drag = randRange(rng, 2.65, 3.45);
    const speed = fillRadial * drag * randRange(rng, 0.72, 0.91);

    const angJit = randGauss(rng) * 0.055;
    const ca = Math.cos(angJit);
    const sa = Math.sin(angJit);
    const dx = h.x * ca - h.y * sa;
    const dy = h.x * sa + h.y * ca;

    const rSlot = rng();
    const slot            =
      rSlot < 0.46 ? SLOT_INNER : rSlot < 0.82 ? SLOT_PRIMARY : SLOT_OUTER;
    const tipSlot            = isCluster && rng() < 0.32 ? SLOT_GLINT : SLOT_MID;

    filaments.push({
      vx: dx * speed,
      vy: dy * speed,
      ox: h.x * fillRadial * 0.32,
      oy: h.y * fillRadial * 0.32,
      drag,
      gravity: randRange(rng, 0.025, 0.075),
      windFactor: randRange(rng, 0.6, 1.0),
      delay: randRange(rng, 0.015, 0.18),
      life: randRange(rng, 1.45, 2.2),
      trailSpan: randRange(rng, 0.22, 0.36),
      width: randRange(rng, 1.1, 1.9),
      brightness: randRange(rng, 0.56, 0.95),
      depth,
      slot,
      tipSlot,
      flutterAmp: randRange(rng, 0.005, 0.018),
      flutterFreq: randRange(rng, 2.5, 5.5),
      flutterPhase: randRange(rng, 0, TWO_PI),
      twinkleAmp: randRange(rng, 0.15, 0.48),
      twinkleFreq: randRange(rng, 12, 26),
      isHero: false,
      hasCrackle: false,
    });
  }

  // 3) Outer delicate wispy feather corona (gives ethereal aerial silk edges)
  for (let i = 0; i < fringeCount; i++) {
    const u = rng();
    const h = sampleHeartByArcLength(u);
    const len = Math.hypot(h.x, h.y) || 1;
    const nx = h.x / len * 0.92 + h.nx * 0.08;
    const ny = h.y / len * 0.92 + h.ny * 0.08;
    const nLen = Math.hypot(nx, ny) || 1;
    const drag = randRange(rng, 2.15, 2.75);
    const reach = randRange(rng, 1.02, 1.19);
    const speed = len * reach * drag;

    filaments.push({
      vx: (nx / nLen) * speed + randGauss(rng) * 0.04,
      vy: (ny / nLen) * speed + randGauss(rng) * 0.04,
      ox: h.x * 0.12,
      oy: h.y * 0.12,
      drag,
      gravity: randRange(rng, 0.05, 0.13),
      windFactor: randRange(rng, 1.0, 1.5),
      delay: randRange(rng, 0.04, 0.16),
      life: randRange(rng, 1.95, 2.85),
      trailSpan: randRange(rng, 0.38, 0.59),
      width: randRange(rng, 0.78, 1.38),
      brightness: randRange(rng, 0.48, 0.86),
      depth: randRange(rng, -0.9, 0.9),
      slot: rng() < 0.62 ? SLOT_OUTER : SLOT_MID,
      tipSlot: isCluster && rng() < 0.42 ? SLOT_GLINT : SLOT_CORE,
      flutterAmp: randRange(rng, 0.016, 0.04),
      flutterFreq: randRange(rng, 3.8, 7.2),
      flutterPhase: randRange(rng, 0, TWO_PI),
      twinkleAmp: randRange(rng, 0.25, 0.62),
      twinkleFreq: randRange(rng, 14, 28),
      isHero: false,
      hasCrackle: rng() < 0.22,
    });
  }

  // 4) Staggered secondary micro-bursts (turquoise rosettes on violet/teal heart, pearl bursts on mystery)
  const microCount = Math.round(
    (isMystery ? 16 : isCluster ? 14 : 6) * qs.sparkScale
  );
  for (let i = 0; i < microCount; i++) {
    const u = rng();
    const h = sampleHeartByArcLength(u);
    const rad = randRange(rng, 0.28, isCluster ? 0.96 : 0.82);
    const isTurquoise = isCluster ? rng() < 0.78 : rng() < 0.55;
    microBursts.push({
      cx: h.x * rad + randGauss(rng) * 0.04,
      cy: h.y * rad + randGauss(rng) * 0.04,
      delay: randRange(rng, isCluster ? 0.22 : 0.38, isMystery ? 1.15 : 0.98),
      life: randRange(rng, 0.52, 0.95),
      radius: randRange(rng, isCluster ? 0.14 : 0.10, isCluster ? 0.27 : 0.19),
      slot: isTurquoise ? SLOT_GLINT : SLOT_MID,
      coreSlot: SLOT_CORE,
      rayCount: Math.round(randRange(rng, 9, isCluster ? 16 : 12)),
      seed: (rng() * 0xffffffff) >>> 0,
      depth: randRange(rng, -0.7, 0.7),
    });
  }

  // 5) Floating pinprick glints & delicate 4-point optical diffraction sparks
  const glintCount = Math.round(
    (isMystery ? 120 : isCluster ? 95 : 70) * qs.sparkScale
  );
  for (let i = 0; i < glintCount; i++) {
    const u = rng();
    const h = sampleHeartByArcLength(u);
    const rad = Math.sqrt(randRange(rng, 0.18, 1.16));
    const useGlintColor = isCluster ? rng() < 0.65 : rng() < 0.4;
    glints.push({
      ox: h.x * rad * 0.94,
      oy: h.y * rad * 0.94,
      vx: h.x * randRange(rng, 0.18, 0.58) + randGauss(rng) * 0.12,
      vy: h.y * randRange(rng, 0.18, 0.58) + randGauss(rng) * 0.12,
      drag: randRange(rng, 2.2, 3.2),
      gravity: randRange(rng, 0.16, 0.46),
      delay: randRange(rng, 0.20, isMystery ? 1.45 : 1.08),
      life: randRange(rng, 0.75, 1.55),
      size: randRange(rng, 1.2, 2.9),
      slot: useGlintColor ? SLOT_GLINT : SLOT_CORE,
      twinkleFreq: randRange(rng, 14, 30),
      phase: randRange(rng, 0, TWO_PI),
      flare: rng() < 0.34,
    });
  }
}

function addSphericalFilaments(
  rng              ,
  filaments            ,
  microBursts              ,
  glints              ,
  quality                 ,
  style                                                     
)       {
  const qs = QUALITY_SETTINGS[quality];
  const counts = {
    peony: { main: 210, inner: 78, micro: 5, glints: 54 },
    chrysanthemum: { main: 235, inner: 86, micro: 6, glints: 62 },
    willow: { main: 195, inner: 60, micro: 4, glints: 78 },
    sideAccent: { main: 96, inner: 32, micro: 4, glints: 32 },
  }[style];

  const mainCount = Math.round(counts.main * qs.filamentScale);
  const innerCount = Math.round(counts.inner * qs.filamentScale);
  const heroEvery =
    qs.heroGradients > 0
      ? Math.max(1, Math.floor(mainCount / Math.max(1, qs.heroGradients * 0.7)))
      : 999999;

  // Golden-angle Fibonacci-sphere distribution projected onto 2D + jitter (NO rings!)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < mainCount; i++) {
    const fy = 1 - ((i + 0.5) / mainCount) * 2;
    const fRadius = Math.sqrt(Math.max(0, 1 - fy * fy));
    const theta = goldenAngle * i + randGauss(rng) * 0.22;

    const sx = Math.cos(theta) * fRadius + randGauss(rng) * 0.08;
    const sy = fy + randGauss(rng) * 0.08;
    const sz = Math.sin(theta) * fRadius;
    const sLen = Math.hypot(sx, sy) || 1;
    // Slight foreshortening keeps shell organic & full in the interior
    const proj = Math.pow(sLen, 0.78);
    const dx = sx / sLen;
    const dy = sy / sLen;

    const drag =
      style === 'willow'
        ? randRange(rng, 1.55, 2.05)
        : style === 'chrysanthemum'
          ? randRange(rng, 2.05, 2.55)
          : style === 'sideAccent'
            ? randRange(rng, 2.5, 3.2)
            : randRange(rng, 2.25, 2.85);

    const speedBase =
      style === 'willow'
        ? randRange(rng, 1.55, 2.35)
        : style === 'chrysanthemum'
          ? randRange(rng, 2.15, 3.05)
          : style === 'sideAccent'
            ? randRange(rng, 1.95, 2.85)
            : randRange(rng, 2.15, 2.92);

    const speed = speedBase * (0.48 + 0.56 * proj);
    const gravity =
      style === 'willow'
        ? randRange(rng, 0.78, 1.18)
        : style === 'chrysanthemum'
          ? randRange(rng, 0.36, 0.62)
          : style === 'sideAccent'
            ? randRange(rng, 0.32, 0.54)
            : randRange(rng, 0.28, 0.48);

    const life =
      style === 'willow'
        ? randRange(rng, 2.75, 3.85)
        : style === 'chrysanthemum'
          ? randRange(rng, 1.95, 2.75)
          : style === 'sideAccent'
            ? randRange(rng, 1.25, 1.85)
            : randRange(rng, 1.55, 2.25);

    const trailSpan =
      style === 'willow'
        ? randRange(rng, 0.52, 0.88)
        : style === 'chrysanthemum'
          ? randRange(rng, 0.42, 0.68)
          : style === 'sideAccent'
            ? randRange(rng, 0.26, 0.40)
            : randRange(rng, 0.24, 0.38);

    const depth = clamp(sz, -1, 1);
    const rSlot = rng();
    const slot            =
      rSlot < 0.26 ? SLOT_OUTER : rSlot < 0.72 ? SLOT_PRIMARY : SLOT_MID;
    const tipSlot            =
      style === 'willow'
        ? rng() < 0.22
          ? SLOT_GLINT
          : SLOT_CORE
        : rng() < 0.28
          ? SLOT_GLINT
          : SLOT_CORE;

    filaments.push({
      vx: dx * speed,
      vy: dy * speed,
      ox: dx * randRange(rng, 0.0, 0.04),
      oy: dy * randRange(rng, 0.0, 0.04),
      drag,
      gravity,
      windFactor: style === 'willow' ? randRange(rng, 1.1, 1.6) : randRange(rng, 0.7, 1.2),
      delay: randRange(rng, 0.0, 0.075),
      life,
      trailSpan,
      width:
        (style === 'willow' ? randRange(rng, 0.95, 1.65) : randRange(rng, 1.15, 2.1)) *
        (0.76 + 0.32 * (depth * 0.5 + 0.5)),
      brightness: randRange(rng, 0.72, 1.14) * (0.72 + 0.36 * (depth * 0.5 + 0.5)),
      depth,
      slot,
      tipSlot,
      flutterAmp: style === 'willow' ? randRange(rng, 0.018, 0.048) : randRange(rng, 0.008, 0.022),
      flutterFreq: randRange(rng, 2.6, 5.8),
      flutterPhase: randRange(rng, 0, TWO_PI),
      twinkleAmp: style === 'willow' ? randRange(rng, 0.28, 0.65) : randRange(rng, 0.14, 0.4),
      twinkleFreq: randRange(rng, 10, 24),
      isHero: style !== 'sideAccent' && i % heroEvery === 0,
      hasCrackle:
        style === 'chrysanthemum'
          ? rng() < 0.28
          : style === 'willow'
            ? rng() < 0.2
            : rng() < 0.1,
    });
  }

  // Inner complementary pistil core
  for (let i = 0; i < innerCount; i++) {
    const ang = randRange(rng, 0, TWO_PI);
    const rad = Math.sqrt(rng());
    const drag = randRange(rng, 2.6, 3.3);
    const speed = rad * drag * randRange(rng, 0.42, 0.72);
    filaments.push({
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      ox: 0,
      oy: 0,
      drag,
      gravity: style === 'willow' ? randRange(rng, 0.5, 0.8) : randRange(rng, 0.22, 0.4),
      windFactor: 0.75,
      delay: randRange(rng, 0.02, 0.14),
      life: style === 'willow' ? randRange(rng, 1.8, 2.5) : randRange(rng, 1.15, 1.75),
      trailSpan: randRange(rng, 0.18, 0.34),
      width: randRange(rng, 1.0, 1.75),
      brightness: randRange(rng, 0.62, 0.98),
      depth: randRange(rng, -0.6, 0.6),
      slot: rng() < 0.65 ? SLOT_INNER : SLOT_GLINT,
      tipSlot: SLOT_CORE,
      flutterAmp: 0.01,
      flutterFreq: 4.0,
      flutterPhase: randRange(rng, 0, TWO_PI),
      twinkleAmp: 0.25,
      twinkleFreq: 18,
      isHero: false,
      hasCrackle: false,
    });
  }

  const microCount = Math.round(counts.micro * qs.sparkScale);
  for (let i = 0; i < microCount; i++) {
    const ang = randRange(rng, 0, TWO_PI);
    const r = randRange(rng, 0.35, 0.78);
    microBursts.push({
      cx: Math.cos(ang) * r,
      cy: Math.sin(ang) * r,
      delay: randRange(rng, style === 'sideAccent' ? 0.24 : 0.36, style === 'willow' ? 1.55 : 0.95),
      life: randRange(rng, 0.45, 0.82),
      radius: randRange(rng, 0.10, 0.21),
      slot: rng() < 0.62 ? SLOT_GLINT : SLOT_MID,
      coreSlot: SLOT_CORE,
      rayCount: Math.round(randRange(rng, 8, 13)),
      seed: (rng() * 0xffffffff) >>> 0,
      depth: randRange(rng, -0.6, 0.6),
    });
  }

  const glintCount = Math.round(counts.glints * qs.sparkScale);
  for (let i = 0; i < glintCount; i++) {
    const ang = randRange(rng, 0, TWO_PI);
    const r = Math.sqrt(randRange(rng, 0.25, 1.08));
    glints.push({
      ox: Math.cos(ang) * r * 0.42,
      oy: Math.sin(ang) * r * 0.42,
      vx: Math.cos(ang) * randRange(rng, 0.55, 1.35),
      vy: Math.sin(ang) * randRange(rng, 0.55, 1.35),
      drag: randRange(rng, 1.85, 2.8),
      gravity: style === 'willow' ? randRange(rng, 0.72, 1.15) : randRange(rng, 0.28, 0.62),
      delay: randRange(rng, style === 'willow' ? 0.55 : 0.28, style === 'willow' ? 2.1 : 1.0),
      life: randRange(rng, 0.65, 1.45),
      size: randRange(rng, 1.1, 2.5),
      slot: rng() < 0.5 ? SLOT_GLINT : SLOT_CORE,
      twinkleFreq: randRange(rng, 15, 32),
      phase: randRange(rng, 0, TWO_PI),
      flare: rng() < 0.28,
    });
  }
}

const specCache = new Map                   ();

function getBurstSpec(
  seed                 ,
  kind              ,
  quality                 
)            {
  const sHash = hashSeed(seed);
  const key = `${sHash}:${kind}:${quality}`;
  const hit = specCache.get(key);
  if (hit) {
    specCache.delete(key);
    specCache.set(key, hit);
    return hit;
  }

  const rng = createRng(sHash);
  const filaments             = [];
  const microBursts               = [];
  const glints               = [];

  const isHeart = kind === 'heart' || kind === 'heartCluster' || kind === 'mystery100';
  if (isHeart) {
    addHeartFilaments(
      rng,
      filaments,
      microBursts,
      glints,
      quality,
      kind === 'heartCluster',
      kind === 'mystery100'
    );
  } else {
    addSphericalFilaments(rng, filaments, microBursts, glints, quality, kind);
  }

  const defaultDuration =
    kind === 'willow'
      ? 4.1
      : kind === 'mystery100'
        ? 3.3
        : kind === 'chrysanthemum'
          ? 2.95
          : kind === 'heart' || kind === 'heartCluster'
            ? 2.85
            : kind === 'sideAccent'
              ? 2.05
              : 2.5;

  const spec            = {
    kind,
    defaultDuration,
    defaultWindX: randRange(rng, -0.09, 0.09),
    filaments,
    microBursts,
    glints,
    centerOffsetY: isHeart ? -0.06 : 0,
  };

  if (specCache.size >= MAX_SPEC_CACHE) {
    const oldest = specCache.keys().next().value;
    if (oldest !== undefined) specCache.delete(oldest);
  }
  specCache.set(key, spec);
  return spec;
}

export function getFireworkDuration(kind              )         {
  switch (kind) {
    case 'willow':
      return 4.1;
    case 'mystery100':
      return 3.3;
    case 'chrysanthemum':
      return 2.95;
    case 'heart':
    case 'heartCluster':
      return 2.85;
    case 'sideAccent':
      return 2.05;
    default:
      return 2.5;
  }
}

// ---------------------------------------------------------------------------
// Pre-allocated Hot-Loop Scratch Buffers (Zero Per-Frame GC)
// ---------------------------------------------------------------------------

const MAX_SCRATCH_FILAMENTS = 768;
const STRIDE = SEG_COUNT + 1;
const scratchPX = new Float32Array(MAX_SCRATCH_FILAMENTS * STRIDE);
const scratchPY = new Float32Array(MAX_SCRATCH_FILAMENTS * STRIDE);
const scratchAlphaTier = new Uint8Array(MAX_SCRATCH_FILAMENTS);
const scratchWidth = new Float32Array(MAX_SCRATCH_FILAMENTS);
const scratchSlot = new Uint8Array(MAX_SCRATCH_FILAMENTS);
const scratchTipSlot = new Uint8Array(MAX_SCRATCH_FILAMENTS);
const scratchHeroFlag = new Uint8Array(MAX_SCRATCH_FILAMENTS);
const scratchActiveIdx = new Int32Array(MAX_SCRATCH_FILAMENTS);

// Bucket index arrays: colorSlot * 4 + alphaTier
const BUCKET_COUNT = COLOR_SLOT_COUNT * ALPHA_BUCKETS.length;
const bucketCounts = new Int32Array(BUCKET_COUNT);
const bucketItems = Array.from(
  { length: BUCKET_COUNT },
  () => new Int32Array(MAX_SCRATCH_FILAMENTS)
);

const tempVec       = { x: 0, y: 0 };

function strokeSubPath(
  ctx                          ,
  base        ,
  startIdx        ,
  endIdx        
)       {
  const s = base + startIdx;
  const e = base + endIdx;
  ctx.moveTo(scratchPX[s], scratchPY[s]);
  for (let i = s + 1; i < e; i++) {
    const mx = (scratchPX[i] + scratchPX[i + 1]) * 0.5;
    const my = (scratchPY[i] + scratchPY[i + 1]) * 0.5;
    ctx.quadraticCurveTo(scratchPX[i], scratchPY[i], mx, my);
  }
  ctx.lineTo(scratchPX[e], scratchPY[e]);
}

function drawFourPointFlare(
  ctx                          ,
  x        ,
  y        ,
  radius        ,
  alpha        ,
  colorCss        
)       {
  if (radius < 1.2 || alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.strokeStyle = colorCss;
  ctx.lineWidth = Math.max(0.75, radius * 0.14);
  ctx.beginPath();
  ctx.moveTo(x - radius, y);
  ctx.lineTo(x + radius, y);
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x, y + radius);
  ctx.stroke();

  const diag = radius * 0.42;
  ctx.globalAlpha = clamp(alpha * 0.55, 0, 1);
  ctx.beginPath();
  ctx.moveTo(x - diag, y - diag);
  ctx.lineTo(x + diag, y + diag);
  ctx.moveTo(x - diag, y + diag);
  ctx.lineTo(x + diag, y - diag);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Core Public Adapter: renderFireworkBurst
// ---------------------------------------------------------------------------

/**
 * Renders a single procedural digital firework burst onto `ctx`.
 *
 * Parameters:
 *   ctx     - Target Canvas 2D rendering context
 *   x, y    - Burst anchor center in Canvas CSS pixels
 *   scale   - Size multiplier (`1.0` ≈ 112px core radius, ~140px outer fringe)
 *   time    - Elapsed seconds since burst ignition (negative values optionally draw launch comet)
 *   seed    - Deterministic number or string seed
 *   palette - Preset palette ID or partial custom FireworkPalette object
 *   kind    - Firework sculpture type
 *   options - Optional quality, tilt, breeze, sprite cache, and opacity controls
 */
export function renderFireworkBurst(
  ctx                          ,
  x        ,
  y        ,
  scale        ,
  time        ,
  seed                 ,
  palette                                               = 'cyanIceHeart',
  kind               = 'heart',
  options                        = {}
)       {
  if (!Number.isFinite(scale) || scale <= 0.01) return;
  const masterAlpha = clamp(options.alpha ?? 1, 0, 1);
  if (masterAlpha <= 0.002) return;

  const launchLead = options.launchLeadTime ?? 0;
  if (time < 0) {
    if (launchLead > 0 && time >= -launchLead) {
      renderLaunchComet(ctx, x, y, scale, time, launchLead, palette, masterAlpha, options);
    }
    return;
  }

  const quality                  = options.quality ?? 'medium';
  const spec = getBurstSpec(seed, kind, quality);
  const duration = options.duration ?? spec.defaultDuration;
  if (time > duration) return;

  const pal = resolvePalette(palette);
  const radiusPx = NOMINAL_RADIUS_PX * scale;
  const useSprites = options.spriteCacheEnabled !== false;
  const showHalo = options.showHalo !== false;
  const windX = options.windX ?? spec.defaultWindX;
  const rot = options.rotation ?? 0;
  const flipSign = options.flipX ? -1 : 1;
  const yawCos = Math.cos(options.yaw ?? 0);
  const isHeart = kind === 'heart' || kind === 'heartCluster' || kind === 'mystery100';
  const depthTint = options.depthTint !== false;

  ctx.save();
  try {
    ctx.translate(x, y);
    if (rot !== 0) ctx.rotate(rot);
    if (flipSign < 0) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const progress = clamp(time / duration, 0, 1);
    const globalFade = 1 - smoothstep(0.68, 1.0, progress);

    // -----------------------------------------------------------------------
    // Layer 1: Atmospheric Halo & Ignition Flash (Natural Radial Gradients)
    // -----------------------------------------------------------------------
    if (showHalo) {
      // Broad soft sky scatter glow
      const haloExpand = 0.55 + 1.05 * smoothstep(0, 0.34, progress);
      const haloAlpha =
        masterAlpha *
        (isHeart ? 0.54 : 0.42) *
        smoothstep(0.0, 0.08, progress) *
        (1 - smoothstep(0.32, 0.96, progress));
      drawGlowBlob(
        ctx,
        0,
        spec.centerOffsetY * radiusPx,
        radiusPx * (isHeart ? 1.55 : 1.38) * haloExpand,
        pal.rgb[SLOT_PRIMARY],
        pal.rgb[SLOT_OUTER],
        pal.rgb[SLOT_HALO],
        haloAlpha,
        useSprites
      );

      // Inner chamber velvet warmth (gives hearts their dense illuminated body)
      if (isHeart) {
        const innerAlpha =
          masterAlpha *
          0.42 *
          smoothstep(0.0, 0.14, progress) *
          (1 - smoothstep(0.38, 0.94, progress));
        drawGlowBlob(
          ctx,
          -radiusPx * 0.28,
          -radiusPx * 0.18,
          radiusPx * 0.72,
          pal.rgb[SLOT_MID],
          pal.rgb[SLOT_INNER],
          pal.rgb[SLOT_HALO],
          innerAlpha * 0.65,
          useSprites
        );
        drawGlowBlob(
          ctx,
          radiusPx * 0.28,
          -radiusPx * 0.18,
          radiusPx * 0.72,
          pal.rgb[SLOT_MID],
          pal.rgb[SLOT_INNER],
          pal.rgb[SLOT_HALO],
          innerAlpha * 0.65,
          useSprites
        );
        drawGlowBlob(
          ctx,
          0,
          radiusPx * 0.18,
          radiusPx * 0.78,
          pal.rgb[SLOT_INNER],
          pal.rgb[SLOT_OUTER],
          pal.rgb[SLOT_HALO],
          innerAlpha * 0.55,
          useSprites
        );
      }

      // Brief incandescent lift-flash core (t < 0.28s)
      if (time < 0.30) {
        const flashT = time / 0.30;
        const flashAlpha = masterAlpha * (1 - flashT) * (1 - flashT) * 0.92;
        drawGlowBlob(
          ctx,
          0,
          0,
          radiusPx * (0.28 + flashT * 0.58),
          pal.rgb[SLOT_CORE],
          pal.rgb[SLOT_MID],
          pal.rgb[SLOT_PRIMARY],
          flashAlpha,
          useSprites
        );
      }
    }

    // -----------------------------------------------------------------------
    // Layer 2: Compute Active Filament Curves Into Scratch Buffers
    // -----------------------------------------------------------------------
    const filaments = spec.filaments;
    const fCount = Math.min(filaments.length, MAX_SCRATCH_FILAMENTS);
    let activeCount = 0;

    for (let i = 0; i < fCount; i++) {
      const f = filaments[i];
      const age = time - f.delay;
      if (age <= 0 || age > f.life) continue;

      const lifeFrac = age / f.life;
      const fadeIn = smoothstep(0.0, 0.06, lifeFrac);
      const fadeOut = 1 - smoothstep(0.52, 1.0, lifeFrac);
      const twinkle =
        1 -
        f.twinkleAmp *
          smoothstep(0.32, 0.95, lifeFrac) *
          (0.5 + 0.5 * Math.sin(age * f.twinkleFreq + f.flutterPhase));

      const rawAlpha = masterAlpha * globalFade * f.brightness * fadeIn * fadeOut * twinkle;
      if (rawAlpha < 0.025) continue;

      const tailLen = f.trailSpan * (0.82 + 0.28 * (1 - lifeFrac));
      const tailAge = Math.max(0, age - tailLen);
      const dt = (age - tailAge) / SEG_COUNT;
      if (dt <= 0.0005) continue;

      const base = activeCount * STRIDE;
      const wx = windX * f.windFactor;
      const depthScale = depthTint ? 0.88 + 0.16 * f.depth : 1.0;

      for (let s = 0; s <= SEG_COUNT; s++) {
        const tSample = tailAge + dt * s;
        evalTrajectory(
          f.ox,
          f.oy,
          f.vx,
          f.vy,
          f.drag,
          f.gravity,
          wx,
          tSample,
          tempVec
        );

        // Subtle silk flutter perpendicular to velocity direction
        const flutter =
          f.flutterAmp *
          Math.pow(tSample, 1.25) *
          Math.sin(tSample * f.flutterFreq + f.flutterPhase);

        const pxNorm = (tempVec.x * (isHeart ? yawCos : 1) + flutter * 0.7) * depthScale;
        const pyNorm = (tempVec.y + flutter * 0.45) * depthScale;
        scratchPX[base + s] = pxNorm * radiusPx;
        scratchPY[base + s] = pyNorm * radiusPx;
      }

      // Quantize opacity into 4 buckets for low-draw-call additive batching
      const tier =
        rawAlpha < 0.22 ? 0 : rawAlpha < 0.44 ? 1 : rawAlpha < 0.72 ? 2 : 3;
      scratchAlphaTier[activeCount] = tier;
      scratchWidth[activeCount] = f.width * scale;
      scratchSlot[activeCount] = f.slot;
      scratchTipSlot[activeCount] = f.tipSlot;
      scratchHeroFlag[activeCount] = f.isHero ? 1 : 0;
      scratchActiveIdx[activeCount] = i;
      activeCount++;
    }

    // -----------------------------------------------------------------------
    // Layer 3: Batched Multi-Band Tapered Filaments (Outer -> Mid -> Core)
    // -----------------------------------------------------------------------
    const baseStroke = clamp(scale, 0.45, 2.2);

    // Band 0 (Outer feather tail) + Band 1 (Saturated mid) + Band 2 (Shoulder)
    const bands = [
      { start: 0, end: 3, widthMult: 2.05, alphaMult: 0.24, useTip: false },
      { start: 2, end: 6, widthMult: 1.42, alphaMult: 0.48, useTip: false },
      { start: 5, end: 8, widthMult: 0.98, alphaMult: 0.67, useTip: false },
      { start: 7, end: 8, widthMult: 0.62, alphaMult: 0.78, useTip: true },
    ]         ;

    for (let b = 0; b < bands.length; b++) {
      const band = bands[b];
      bucketCounts.fill(0);

      for (let a = 0; a < activeCount; a++) {
        const slot = band.useTip ? scratchTipSlot[a] : scratchSlot[a];
        const tier = scratchAlphaTier[a];
        const bi = slot * ALPHA_BUCKETS.length + tier;
        bucketItems[bi][bucketCounts[bi]++] = a;
      }

      ctx.lineWidth = Math.max(0.65, 1.38 * baseStroke * band.widthMult);

      for (let slot = 0; slot < COLOR_SLOT_COUNT; slot++) {
        ctx.strokeStyle = pal.css[slot];
        for (let tier = 0; tier < ALPHA_BUCKETS.length; tier++) {
          const bi = slot * ALPHA_BUCKETS.length + tier;
          const cnt = bucketCounts[bi];
          if (cnt === 0) continue;

          ctx.globalAlpha = clamp(ALPHA_BUCKETS[tier] * band.alphaMult, 0, 1);
          const list = bucketItems[bi];
          ctx.beginPath();
          for (let j = 0; j < cnt; j++) {
            const idx = list[j];
            strokeSubPath(ctx, idx * STRIDE, band.start, band.end);
          }
          ctx.stroke();
        }
      }
    }

    // -----------------------------------------------------------------------
    // Layer 4: Curated Hero Silk Plumes (True Linear Gradient Continuity)
    // -----------------------------------------------------------------------
    const maxHeroes =
      options.heroGradientCount ?? QUALITY_SETTINGS[quality].heroGradients;
    if (maxHeroes > 0) {
      let drawnHeroes = 0;
      for (let a = 0; a < activeCount && drawnHeroes < maxHeroes; a++) {
        if (scratchHeroFlag[a] === 0) continue;
        const base = a * STRIDE;
        const tx = scratchPX[base];
        const ty = scratchPY[base];
        const hx = scratchPX[base + SEG_COUNT];
        const hy = scratchPY[base + SEG_COUNT];
        if (Math.hypot(hx - tx, hy - ty) < 2) continue;

        const slot = scratchSlot[a];
        const tipSlot = scratchTipSlot[a];
        const grad = ctx.createLinearGradient(tx, ty, hx, hy);
        grad.addColorStop(0.0, rgbaStr(pal.rgb[slot], 0.0));
        grad.addColorStop(0.32, rgbaStr(pal.rgb[slot], 0.28));
        grad.addColorStop(0.76, rgbaStr(pal.rgb[SLOT_MID], 0.62));
        grad.addColorStop(1.0, rgbaStr(pal.rgb[tipSlot], 0.76));

        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.0, scratchWidth[a] * 1.15);
        ctx.globalAlpha = clamp(ALPHA_BUCKETS[scratchAlphaTier[a]] * 0.76, 0, 1);
        ctx.beginPath();
        strokeSubPath(ctx, base, 0, SEG_COUNT);
        ctx.stroke();
        drawnHeroes++;
      }
    }

    // -----------------------------------------------------------------------
    // Layer 5: Tiny Late Tip Crackles (Subtle Organic Pop)
    // -----------------------------------------------------------------------
    ctx.strokeStyle = pal.css[SLOT_CORE];
    ctx.lineWidth = Math.max(0.65, 0.85 * baseStroke);
    for (let a = 0; a < activeCount; a++) {
      const f = filaments[scratchActiveIdx[a]];
      if (!f.hasCrackle) continue;
      const lifeFrac = (time - f.delay) / f.life;
      if (lifeFrac < 0.64 || lifeFrac > 0.92) continue;
      const cf = (lifeFrac - 0.64) / 0.28;
      const crAlpha = masterAlpha * Math.sin(cf * Math.PI) * 0.72;
      if (crAlpha < 0.05) continue;

      const hx = scratchPX[a * STRIDE + SEG_COUNT];
      const hy = scratchPY[a * STRIDE + SEG_COUNT];
      const spread = (4 + cf * 9) * baseStroke;
      ctx.globalAlpha = crAlpha;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const ang = f.flutterPhase + k * 1.57 + cf * 0.5;
        ctx.moveTo(hx + Math.cos(ang) * (spread * 0.25), hy + Math.sin(ang) * (spread * 0.25));
        ctx.lineTo(hx + Math.cos(ang) * spread, hy + Math.sin(ang) * spread);
      }
      ctx.stroke();
    }

    // -----------------------------------------------------------------------
    // Layer 6: Secondary Timed Micro-Bursts (e.g. Turquoise Florets on Violet)
    // -----------------------------------------------------------------------
    const microBursts = spec.microBursts;
    for (let i = 0; i < microBursts.length; i++) {
      const mb = microBursts[i];
      const age = time - mb.delay;
      if (age <= 0 || age > mb.life) continue;

      const mf = age / mb.life;
      const expand = 1 - Math.exp(-mf * 4.5);
      const mbAlpha =
        masterAlpha *
        globalFade *
        smoothstep(0.0, 0.08, mf) *
        (1 - smoothstep(0.42, 1.0, mf));
      if (mbAlpha < 0.03) continue;

      const mcx = mb.cx * (isHeart ? yawCos : 1) * radiusPx;
      const mcy = mb.cy * radiusPx;
      const mr = mb.radius * radiusPx;

      // Soft colored radial floret bloom
      drawGlowBlob(
        ctx,
        mcx,
        mcy,
        mr * (0.6 + expand * 0.95),
        pal.rgb[mb.coreSlot],
        pal.rgb[mb.slot],
        pal.rgb[SLOT_HALO],
        mbAlpha * 0.55,
        useSprites
      );

      // Delicate radiating micro-needles
      const mRng = createRng(mb.seed);
      const tailFrac = Math.max(0, expand - 0.55);
      ctx.strokeStyle = pal.css[mb.slot];
      ctx.lineWidth = Math.max(0.65, 1.05 * baseStroke);
      ctx.globalAlpha = clamp(mbAlpha * 0.85, 0, 1);
      ctx.beginPath();
      for (let r = 0; r < mb.rayCount; r++) {
        const ang = (r / mb.rayCount) * TWO_PI + randGauss(mRng) * 0.16;
        const rLen = mr * randRange(mRng, 0.58, 1.12);
        const r0 = rLen * tailFrac;
        const r1 = rLen * expand;
        const droop = mr * 0.22 * mf * mf;
        ctx.moveTo(mcx + Math.cos(ang) * r0, mcy + Math.sin(ang) * r0 + droop * 0.35);
        ctx.lineTo(mcx + Math.cos(ang) * r1, mcy + Math.sin(ang) * r1 + droop);
      }
      ctx.stroke();

      // Tiny crisp core sparkle
      ctx.fillStyle = pal.css[mb.coreSlot];
      ctx.globalAlpha = clamp(mbAlpha * 0.95, 0, 1);
      ctx.beginPath();
      ctx.arc(mcx, mcy, Math.max(0.9, 1.8 * baseStroke * (1 - mf * 0.5)), 0, TWO_PI);
      ctx.fill();
    }

    // -----------------------------------------------------------------------
    // Layer 7: Twinkling Pinprick Glints & Optical Diffraction Flares
    // -----------------------------------------------------------------------
    const glints = spec.glints;
    for (let i = 0; i < glints.length; i++) {
      const g = glints[i];
      const age = time - g.delay;
      if (age <= 0 || age > g.life) continue;

      const gf = age / g.life;
      const pulse = 0.5 + 0.5 * Math.sin(age * g.twinkleFreq + g.phase);
      const sharpPulse = pulse * pulse * pulse;
      const ga =
        masterAlpha *
        globalFade *
        smoothstep(0.0, 0.12, gf) *
        (1 - smoothstep(0.55, 1.0, gf)) *
        (0.28 + 0.72 * sharpPulse);
      if (ga < 0.04) continue;

      evalTrajectory(
        g.ox,
        g.oy,
        g.vx,
        g.vy,
        g.drag,
        g.gravity,
        windX,
        age,
        tempVec
      );
      const gx = tempVec.x * (isHeart ? yawCos : 1) * radiusPx;
      const gy = tempVec.y * radiusPx;
      const dotR = Math.max(0.75, g.size * 0.7 * baseStroke);

      ctx.fillStyle = pal.css[g.slot];
      ctx.globalAlpha = clamp(ga, 0, 1);
      ctx.beginPath();
      ctx.arc(gx, gy, dotR, 0, TWO_PI);
      ctx.fill();

      if (g.flare && sharpPulse > 0.58) {
        drawFourPointFlare(
          ctx,
          gx,
          gy,
          g.size * 3.1 * baseStroke * sharpPulse,
          ga * 0.78,
          pal.css[SLOT_CORE]
        );
      }
    }
  } finally {
    ctx.restore();
  }
}

function renderLaunchComet(
  ctx                          ,
  targetX        ,
  targetY        ,
  scale        ,
  time        ,
  leadTime        ,
  palette                                              ,
  masterAlpha        ,
  options                       
)       {
  const pal = resolvePalette(palette);
  const u = clamp(1 + time / leadTime, 0, 1);
  // Smooth ease-out ascent matching deceleration near apex
  const eased = 1 - Math.pow(1 - u, 2.2);
  const travel = NOMINAL_RADIUS_PX * scale * 2.15;
  const cx = targetX + Math.sin(u * 2.8) * 6 * scale * (1 - u);
  const cy = targetY + travel * (1 - eased);
  const tailLen = (26 + 34 * (1 - u)) * scale;

  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const grad = ctx.createLinearGradient(cx, cy + tailLen, cx, cy);
    grad.addColorStop(0.0, rgbaStr(pal.rgb[SLOT_OUTER], 0));
    grad.addColorStop(0.65, rgbaStr(pal.rgb[SLOT_MID], 0.45 * masterAlpha));
    grad.addColorStop(1.0, rgbaStr(pal.rgb[SLOT_CORE], 0.92 * masterAlpha));
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.2, 2.2 * scale);
    ctx.beginPath();
    ctx.moveTo(cx, cy + tailLen);
    ctx.lineTo(cx, cy);
    ctx.stroke();

    drawGlowBlob(
      ctx,
      cx,
      cy,
      12 * scale,
      pal.rgb[SLOT_CORE],
      pal.rgb[SLOT_PRIMARY],
      pal.rgb[SLOT_HALO],
      0.75 * masterAlpha,
      options.spriteCacheEnabled !== false
    );
  } finally {
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Read-Only Palette Helper (Never Mutates Game Score or State)
// ---------------------------------------------------------------------------

export function resolvePaletteForScore(
  score                    ,
  fallback                    = 'cyanIceHeart',
  revealPerfectSecret = false
)                    {
  if (score === 100 && revealPerfectSecret) return 'mysteryCrown';
  if (typeof score === 'number' && score >= 90 && score <= 99) return 'goldenHeart';
  return fallback;
}

// ---------------------------------------------------------------------------
// Optional Midnight Lake Reflection Pass (Opt-In, Leaves Backgrounds Untouched)
// ---------------------------------------------------------------------------

export function renderMidnightLakeReflection(
  ctx                          ,
  width        ,
  height        ,
  horizonY        ,
  sources                                                                                            ,
  time        ,
  alpha = 0.55
)       {
  if (horizonY >= height || alpha <= 0.01) return;
  const waterH = height - horizonY;

  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter';

    // Horizontal ripple bands beneath each illuminated sculpture
    const strips = Math.min(28, Math.max(10, Math.floor(waterH / 7)));
    const stripH = waterH / strips;

    for (let s = 0; s < sources.length; s++) {
      const src = sources[s];
      if (src.intensity <= 0.02) continue;
      const pal = resolvePalette(src.palette);
      const baseSpread = NOMINAL_RADIUS_PX * src.scale * 1.15;

      for (let i = 0; i < strips; i++) {
        const v = i / strips; // 0 at horizon -> 1 at foreground edge
        const sy = horizonY + i * stripH;
        const ripple = Math.sin(time * 2.4 + i * 0.92 + s * 1.7) * (3 + 12 * v);
        const w = baseSpread * (0.62 + v * 0.58) * (0.85 + 0.15 * Math.cos(i * 1.3 + time * 1.9));
        const a = alpha * src.intensity * (1 - v) * (0.20 + 0.06 * Math.sin(i * 2.1 - time * 3.1));
        if (a <= 0.008) continue;

        const grad = ctx.createLinearGradient(src.x + ripple - w, sy, src.x + ripple + w, sy);
        grad.addColorStop(0.0, rgbaStr(pal.rgb[SLOT_HALO], 0));
        grad.addColorStop(0.32, rgbaStr(pal.rgb[SLOT_OUTER], a * 0.58));
        grad.addColorStop(0.5, rgbaStr(pal.rgb[SLOT_MID], a));
        grad.addColorStop(0.68, rgbaStr(pal.rgb[SLOT_OUTER], a * 0.58));
        grad.addColorStop(1.0, rgbaStr(pal.rgb[SLOT_HALO], 0));
        ctx.fillStyle = grad;
        ctx.fillRect(src.x + ripple - w, sy, w * 2, Math.max(1.2, stripH * 0.62));
      }
    }
  } finally {
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Finale Composition & Safe-Area Choreography Planner
// ---------------------------------------------------------------------------

function clampBurstToSafeArea(
  cx        ,
  cy        ,
  scale        ,
  bounds                                                              ,
  outerMultiplier = 1.24
)                                          {
  const safeW = Math.max(24, bounds.right - bounds.left);
  const safeH = Math.max(24, bounds.bottom - bounds.top);
  const maxRadius = Math.min(safeW, safeH) * 0.48;
  const clampedScale = Math.min(scale, maxRadius / (NOMINAL_RADIUS_PX * outerMultiplier));
  const r = NOMINAL_RADIUS_PX * clampedScale * outerMultiplier;
  return {
    x: clamp(cx, bounds.left + r, bounds.right - r),
    y: clamp(cy, bounds.top + r, bounds.bottom - r),
    scale: clampedScale,
  };
}

/**
 * Computes responsive, safe-area-clamped finale composition:
 *   - Twin hero hearts (left cyan/ice-blue feathered, right violet/teal multi-burst)
 *   - Layered atmospheric support peony + chrysanthemum + willow veil
 *   - Two compact, distinct side fireworks strictly inside the visible safe area
 *   - Separate 100-point hidden reveal choreography (only rendered when unlocked)
 */
export function computeFinaleLayout(
  width        ,
  height        ,
  safeArea                          = {},
  lakeHorizonRatio = 0.78
)               {
  const pad = Math.max(10, Math.min(width, height) * 0.045);
  const bounds = {
    left: safeArea.left ?? pad,
    top: safeArea.top ?? pad,
    right: width - (safeArea.right ?? pad),
    bottom: height - (safeArea.bottom ?? pad),
  };
  const safeW = Math.max(64, bounds.right - bounds.left);
  const safeH = Math.max(64, bounds.bottom - bounds.top);
  const horizonY = bounds.top + safeH * clamp(lakeHorizonRatio, 0.55, 0.92);
  const skyH = Math.max(64, horizonY - bounds.top);

  const heroBaseScale =
    Math.min(safeW * 0.25, skyH * 0.34) / NOMINAL_RADIUS_PX;
  const sideBaseScale = heroBaseScale * 0.48;
  const supportScale = heroBaseScale * 0.62;

  const leftHeartPos = clampBurstToSafeArea(
    bounds.left + safeW * 0.34,
    bounds.top + skyH * 0.46,
    heroBaseScale * 1.04,
    bounds,
    1.18
  );
  const rightHeartPos = clampBurstToSafeArea(
    bounds.left + safeW * 0.66,
    bounds.top + skyH * 0.44,
    heroBaseScale * 1.02,
    bounds,
    1.18
  );

  // Two distinct small side fireworks guaranteed fully inside safe area
  const leftSidePos = clampBurstToSafeArea(
    bounds.left + safeW * 0.14,
    bounds.top + skyH * 0.68,
    sideBaseScale,
    bounds,
    1.32
  );
  const rightSidePos = clampBurstToSafeArea(
    bounds.left + safeW * 0.86,
    bounds.top + skyH * 0.66,
    sideBaseScale,
    bounds,
    1.32
  );

  const backWillowPos = clampBurstToSafeArea(
    bounds.left + safeW * 0.5,
    bounds.top + skyH * 0.28,
    supportScale,
    bounds,
    1.28
  );
  const backPeonyPos = clampBurstToSafeArea(
    bounds.left + safeW * 0.5,
    bounds.top + skyH * 0.56,
    supportScale * 0.82,
    bounds,
    1.24
  );

  const placements                         = [
    {
      id: 'back-willow',
      kind: 'willow',
      palette: 'willowChampagne',
      x: backWillowPos.x,
      y: backWillowPos.y,
      scale: backWillowPos.scale,
      delay: 0.05,
      rotation: 0,
      yaw: 0,
      flipX: false,
      alpha: 0.56,
      role: 'support',
    },
    {
      id: 'back-peony',
      kind: 'peony',
      palette: 'peonyRoseAqua',
      x: backPeonyPos.x,
      y: backPeonyPos.y,
      scale: backPeonyPos.scale,
      delay: 0.68,
      rotation: 0.1,
      yaw: 0,
      flipX: false,
      alpha: 0.44,
      role: 'support',
    },
    {
      id: 'hero-left-cyan-heart',
      kind: 'heart',
      palette: 'cyanIceHeart',
      x: leftHeartPos.x,
      y: leftHeartPos.y,
      scale: leftHeartPos.scale,
      delay: 0.36,
      rotation: -0.13,
      yaw: 0.2,
      flipX: false,
      alpha: 1.0,
      role: 'hero',
    },
    {
      id: 'hero-right-violet-heart',
      kind: 'heartCluster',
      palette: 'violetTealHeart',
      x: rightHeartPos.x,
      y: rightHeartPos.y,
      scale: rightHeartPos.scale,
      delay: 0.58,
      rotation: 0.15,
      yaw: -0.22,
      flipX: false,
      alpha: 1.0,
      role: 'hero',
    },
    {
      id: 'side-left-accent',
      kind: 'sideAccent',
      palette: 'sideTealMint',
      x: leftSidePos.x,
      y: leftSidePos.y,
      scale: leftSidePos.scale,
      delay: 0.92,
      rotation: -0.08,
      yaw: 0,
      flipX: false,
      alpha: 0.88,
      role: 'side',
    },
    {
      id: 'side-right-accent',
      kind: 'sideAccent',
      palette: 'sideLilacRose',
      x: rightSidePos.x,
      y: rightSidePos.y,
      scale: rightSidePos.scale,
      delay: 1.06,
      rotation: 0.08,
      yaw: 0,
      flipX: true,
      alpha: 0.88,
      role: 'side',
    },
  ];

  // Hidden 100-point finale crown (NEVER rendered unless score === 100 && revealed)
  const crownCenter = clampBurstToSafeArea(
    bounds.left + safeW * 0.5,
    bounds.top + skyH * 0.38,
    heroBaseScale * 1.18,
    bounds,
    1.22
  );
  const crownLeftWing = clampBurstToSafeArea(
    bounds.left + safeW * 0.28,
    bounds.top + skyH * 0.28,
    sideBaseScale * 1.15,
    bounds,
    1.28
  );
  const crownRightWing = clampBurstToSafeArea(
    bounds.left + safeW * 0.72,
    bounds.top + skyH * 0.28,
    sideBaseScale * 1.15,
    bounds,
    1.28
  );

  const secretPlacements                         = [
    {
      id: 'secret-aurora-crown',
      kind: 'mystery100',
      palette: 'mysteryCrown',
      x: crownCenter.x,
      y: crownCenter.y,
      scale: crownCenter.scale,
      delay: 1.48,
      rotation: 0,
      yaw: 0,
      flipX: false,
      alpha: 0.96,
      role: 'secret',
    },
    {
      id: 'secret-chrysanthemum-left',
      kind: 'chrysanthemum',
      palette: 'cyanIceHeart',
      x: crownLeftWing.x,
      y: crownLeftWing.y,
      scale: crownLeftWing.scale,
      delay: 1.72,
      rotation: -0.1,
      yaw: 0,
      flipX: false,
      alpha: 0.72,
      role: 'secret',
    },
    {
      id: 'secret-chrysanthemum-right',
      kind: 'chrysanthemum',
      palette: 'violetTealHeart',
      x: crownRightWing.x,
      y: crownRightWing.y,
      scale: crownRightWing.scale,
      delay: 1.78,
      rotation: 0.1,
      yaw: 0,
      flipX: true,
      alpha: 0.72,
      role: 'secret',
    },
  ];

  return { width, height, safeBounds: bounds, horizonY, placements, secretPlacements };
}

/**
 * Renders the full finale sequence (twin reference hearts, background blooms,
 * safe-area side fireworks, optional midnight-lake shimmer, and gated 100-point
 * hidden reveal). Leaves caller background & game state completely untouched.
 */
export function renderFinaleComposition(
  ctx                          ,
  options                          
)               {
  const {
    width,
    height,
    time,
    seed = 'ignite-2027',
    score,
    revealPerfectSecret = false,
    safeArea,
    quality = 'medium',
    showLakeReflection = false,
    lakeHorizonRatio = 0.78,
    alpha = 1,
  } = options;

  const layout = computeFinaleLayout(width, height, safeArea, lakeHorizonRatio);
  const isGoldenTier = typeof score === 'number' && score >= 90 && score <= 99;
  const isPerfectUnlocked = score === 100 && revealPerfectSecret === true;

  const reflectionSources         
              
                  
                               
                      
     = [];

  for (let i = 0; i < layout.placements.length; i++) {
    const p = layout.placements[i];
    const localTime = time - p.delay;
    const effectivePalette                    =
      isGoldenTier && p.id === 'hero-left-cyan-heart' ? 'goldenHeart' : p.palette;

    renderFireworkBurst(
      ctx,
      p.x,
      p.y,
      p.scale,
      localTime,
      `${seed}:${p.id}`,
      effectivePalette,
      p.kind,
      {
        quality: p.role === 'side' && quality === 'high' ? 'medium' : quality,
        alpha: p.alpha * alpha,
        rotation: p.rotation,
        yaw: p.yaw,
        flipX: p.flipX,
        launchLeadTime: p.role === 'hero' ? 0.34 : 0.22,
      }
    );

    if (showLakeReflection && localTime >= 0) {
      const dur = getFireworkDuration(p.kind);
      if (localTime < dur) {
        const env =
          smoothstep(0, 0.2, localTime) *
          (1 - smoothstep(dur * 0.55, dur, localTime));
        reflectionSources.push({
          x: p.x,
          scale: p.scale,
          palette: effectivePalette,
          intensity: env * p.alpha,
        });
      }
    }
  }

  // Strictly hidden until score === 100 AND revealPerfectSecret === true
  if (isPerfectUnlocked) {
    for (let i = 0; i < layout.secretPlacements.length; i++) {
      const s = layout.secretPlacements[i];
      const localTime = time - s.delay;
      renderFireworkBurst(
        ctx,
        s.x,
        s.y,
        s.scale,
        localTime,
        `${seed}:${s.id}`,
        s.palette,
        s.kind,
        {
          quality,
          alpha: s.alpha * alpha,
          rotation: s.rotation,
          yaw: s.yaw,
          flipX: s.flipX,
          launchLeadTime: 0.28,
        }
      );

      if (showLakeReflection && localTime >= 0) {
        const dur = getFireworkDuration(s.kind);
        if (localTime < dur) {
          const env =
            smoothstep(0, 0.22, localTime) *
            (1 - smoothstep(dur * 0.55, dur, localTime));
          reflectionSources.push({
            x: s.x,
            scale: s.scale,
            palette: s.palette,
            intensity: env * s.alpha * 0.9,
          });
        }
      }
    }
  }

  if (showLakeReflection && reflectionSources.length > 0) {
    renderMidnightLakeReflection(
      ctx,
      width,
      height,
      layout.horizonY,
      reflectionSources,
      time,
      0.62 * alpha
    );
  }

  return layout;
}