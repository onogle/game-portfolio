import { renderFireworkBurst,                                                                                       } from './digitalFireworksRenderer.js'
import { frogOutline, frogPoints, frogFace, frogHandOutline } from './frogPoints.js'

                                                          
                                                                                                              
                                                                                                               
                                                                                           

const minCycle = 1250
const maxCycle = 1450
const trackEdge = 0.03
const trackSpan = 1 - trackEdge * 2
const maxDeviation = trackSpan * 50
const perfectDeviation = 1.2
const hitDeviation = 3.6
const doubleTapWindow = 320
const fall = 350
const retryAfterMiss = 700
const heartTime = 2800
const frogTime = 4500
const tau = Math.PI * 2
const flareColors = ['#fff6cf', '#ffca72', '#ff9dc5', '#b6c5ff', '#ba8dfa', '#82d7fa']
const frogColors = ['#ffd75a', '#fff0c8', '#b4f98b', '#e96955', '#f8c477', '#d2a658', '#9a793c', '#171b1a', '#bade8c', '#6f5730']
const ice = ['#54ddff', '#c4faff', '#4099ff', '#8fe8ff', '#edfaff']
const violet = ['#d27dff', '#efd7ff', '#806bff', '#6ecfff', '#b78bff']
const GOLD = ['#ffe0a2', '#ffba5b', '#fcf8d7', '#ffd575', '#ffad7a']

const clamp = (value        , low = 0, high = 1) => Math.max(low, Math.min(high, value))
const easeOut = (value        ) => 1 - (1 - clamp(value)) ** 3
const smooth = (value        ) => { const t = clamp(value); return t * t * (3 - 2 * t) }
const mix = (a        , b        , t        ) => a + (b - a) * t

function deviationAt(position        ) {
  return Math.round(Math.abs(position - 0.5) * 1e8) / 1e6
}

export function scoreAt(position        ) {
  const deviation = deviationAt(position)
  if (deviation <= perfectDeviation) return 100
  if (deviation <= hitDeviation) {
    return 100 - Math.ceil((deviation - perfectDeviation) * 10 / (hitDeviation - perfectDeviation))
  }
  return Math.max(0, 90 - Math.ceil((deviation - hitDeviation) * 90 / (maxDeviation - hitDeviation)))
}

export function sparkPosition(elapsed        , offset        , cycle = minCycle) {
  const phase = (((elapsed + offset) % cycle) + cycle) % cycle / (cycle / 2)
  const t = phase < 1 ? phase : 2 - phase
  const edge = 0.1
  let sweep = (t - edge / 2) / (1 - edge)
  if (t < edge) sweep = t * t / (2 * edge * (1 - edge))
  if (t > 1 - edge) sweep = 1 - (1 - t) ** 2 / (2 * edge * (1 - edge))
  return trackEdge + sweep * trackSpan
}

const noise = (index        ) => {
  const value = Math.sin(index * 12.9898 + 1.37) * 43758.5453
  return value - Math.floor(value)
}

const shellSparks          = Array.from({ length: 126 }, (_, i) => ({
  angle: i * 2.39996,
  distance: 0.29 + noise(i + 19) * 0.71,
  tone: i % flareColors.length,
  size: 0.45 + noise(i + 229) * 0.95,
  phase: noise(i + 81),
}))

const heartPoints = Array.from({ length: 128 }, (_, i) => {
  const angle = i / 128 * tau
  const x = 16 * Math.sin(angle) ** 3
  const y = 13 * Math.cos(angle) - 5 * Math.cos(angle * 2) - 2 * Math.cos(angle * 3) - Math.cos(angle * 4)
  return { x: x / 34, y: -y / 34, tone: i % 9 === 0 ? 2 : i % 3 === 0 ? 0 : 1 }
})

export function igniteLayout(w        , h        ) {
  const compact = h < 460
  const buttonHeight = 44
  const buttonY = h - (compact ? 29 : 32)
  const recordY = buttonY - buttonHeight / 2 - 13
  const titleY = h * (compact ? 0.095 : 0.065)
  const subY = h * (compact ? 0.145 : 0.13)
  const track = h * (compact ? 0.37 : 0.38)
  const fuse = h * (compact ? 0.53 : 0.59)
  const r = Math.max(8, Math.min(w * 0.14, h * 0.095, (recordY - 13 - fuse) / 2.66))
  const shellY = fuse + r * 1.31
  const previewY = h * (compact ? 0.208 : 0.22)
  const previewSize = Math.min(w * 0.17, h * (compact ? 0.105 : 0.10))
  const rewardTitleY = Math.max(22, titleY)
  const blessingY = compact ? h * 0.72 : h * 0.79
  const rewardTextY = blessingY + Math.max(21, Math.min(30, h * 0.05))
  const settledCy = (rewardTitleY + 15 + blessingY - 15) / 2
  const settledRadius = Math.min(w * 0.47, Math.max(10, (blessingY - 15 - settledCy) / 1.05))
  return { compact, buttonHeight, buttonY, recordY, titleY, subY, track, fuse, r, shellY, previewY, previewSize, rewardTitleY, blessingY, rewardTextY, settledCy, settledRadius }
}

// Keep the source frog outline/details, and sample tiny dim interior sparks
// once. No per-frame random generation, image or additional real-world cue.
const frogFill = Array.from({ length: 280 }, (_, i) => {
  const x = noise(i + 1500) * 0.98 - 0.49
  const y = noise(i + 1900) * 0.98 - 0.49
  let inside = false
  for (let j = 0, k = frogOutline.length - 1; j < frogOutline.length; k = j++) {
    const [a, b] = frogOutline[j], [c, d] = frogOutline[k]
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside
  }
  return { x, y, inside, tone: i % 4, phase: noise(i + 2300) }
}).filter(p => p.inside)

export function createGame(
  initialContext                          ,
  initialWidth        ,
  initialHeight        ,
  cue                     ,
  initialStats                = { attempts: 0, last: null, best: null },
  onStats                                 ,
) {
  let ctx = initialContext
  let w = initialWidth
  let h = initialHeight
  let roundStart                    
  let cycle = newCycle()
  let offset = newOffset()
  let playing                  
  let stats = initialStats
  let unlocked = stats.unlocked ?? (stats.best !== null && stats.best <= 1.6)

  function newCycle() {
    return minCycle + Math.random() * (maxCycle - minCycle)
  }

  function newOffset() {
    return (Math.random() < 0.5 ? 0 : cycle / 2) + Math.random() * (cycle * 0.114)
  }

  function bind(context                          , width        , height        ) {
    ctx = context
    w = width
    h = height
  }

  function updateStats(next               ) {
    stats = next
    unlocked = unlocked || (next.unlocked ?? (next.best !== null && next.best <= 1.6))
  }

  function tap(now        ) {
    if (playing) {
      const age = now - playing.at
      const success = playing.score >= 90
      const duration = playing.score === 100 ? frogTime : success ? heartTime : retryAfterMiss
      if (playing.skippedAt !== undefined) {
        if (now - playing.skippedAt <= doubleTapWindow) return
      } else {
        if (success && playing.skipTap !== undefined && now - playing.skipTap <= doubleTapWindow) {
          playing.skippedAt = now
          return true
        }
        if (age < duration) {
          if (success && age >= fall) playing.skipTap = now
          return
        }
      }
      playing = undefined
      roundStart = now
      cycle = newCycle()
      offset = newOffset()
      return
    }
    if (roundStart === undefined) roundStart = now
    const position = sparkPosition(now - roundStart, offset, cycle)
    const score = scoreAt(position)
    playing = { at: now, position, score, cues: 0 }
    const deviation = deviationAt(position)
    unlocked = unlocked || score === 100
    stats = { attempts: stats.attempts + 1, last: deviation, best: Math.min(stats.best ?? deviation, deviation), unlocked }
    onStats?.(stats)
    cue('drop')
  }

  function dot(x        , y        , r        , color                         , opacity = 1) {
    if (opacity <= 0) return
    ctx.globalAlpha = opacity
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  function glow(x        , y        , radius        , rgb        , opacity        ) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
    light.addColorStop(0, `rgba(${rgb},${opacity})`)
    light.addColorStop(0.37, `rgba(${rgb},${opacity * 0.36})`)
    light.addColorStop(1, `rgba(${rgb},0)`)
    dot(x, y, radius, light)
  }

  function oval(x        , y        , rx        , ry        , color                         ) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, tau)
    ctx.fill()
  }

  function label(value        , x        , y        , size        , color        , serif = false) {
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = (serif ? '400 ' : '500 ') + size + 'px ' + (serif ? 'serif' : 'sans-serif')
    ctx.fillText(value, x, y)
  }

  function line(x        , y        , endX        , endY        , color        , width = 1) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(endX, endY)
    ctx.stroke()
  }

  function dashed(x        , y        , endX        , endY        , color        ) {
    const length = Math.hypot(endX - x, endY - y)
    for (let d = 0; d < length; d += 7) {
      const from = d / length
      const to = Math.min(length, d + 4) / length
      line(x + (endX - x) * from, y + (endY - y) * from, x + (endX - x) * to, y + (endY - y) * to, color)
    }
  }

  function ring(x        , y        , r        , color        , width = 1) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.stroke()
  }

  function drawShell(x        , y        , r        , energy        ) {
    const deck = ctx.createLinearGradient(0, y + r * 0.9, 0, y + r * 1.33)
    deck.addColorStop(0, '#726251')
    deck.addColorStop(0.27, '#352c39')
    deck.addColorStop(1, '#161522')
    oval(x, y + r * 1.18, r * 1.77, r * 0.23, '#100c18')
    oval(x, y + r * 1.12, r * 1.77, r * 0.23, deck)
    oval(x, y + r * 0.96, r * 1.77, r * 0.18, '#9e714b')
    oval(x, y + r * 0.93, r * 1.73, r * 0.14, '#4d352e')
    glow(x, y + r * 0.77, r * 1.45, '255,177,92', 0.37 + energy * 0.25)
    const ball = ctx.createRadialGradient(x - r * 0.34, y - r * 0.65, r * 0.02, x, y, r * 1.18)
    ball.addColorStop(0, '#c67a75')
    ball.addColorStop(0.29, '#883237')
    ball.addColorStop(0.66, '#4e1721')
    ball.addColorStop(0.9, '#260e21')
    ball.addColorStop(1, '#110a14')
    dot(x, y, r, ball)
    ring(x, y, r - 0.3, '#dba76c', 0.8)
    ctx.strokeStyle = '#c59860'
    ctx.lineWidth = Math.max(1, r * 0.04)
    ctx.beginPath()
    ctx.ellipse(x, y - r * 0.36, r * 0.94, r * 0.53, 0, Math.PI * 0.17, Math.PI * 0.83)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(x, y + r * 0.08, r * 0.97, r * 0.7, 0, Math.PI * 0.12, Math.PI * 0.88)
    ctx.stroke()
    for (let i = 0; i < 13; i++) {
      const ray = i / 13 * tau
      const endX = x + Math.cos(ray) * r * 0.48
      const endY = y - r * 0.26 + Math.sin(ray) * r * 0.35
      ctx.strokeStyle = i % 3 === 0 ? '#fff0c4' : '#c2915e'
      ctx.lineWidth = Math.max(0.6, r * 0.024)
      ctx.beginPath()
      ctx.moveTo(x, y - r * 0.26)
      ctx.quadraticCurveTo(x + Math.cos(ray + 0.36) * r * 0.42, endY - r * 0.15, endX, endY)
      ctx.stroke()
    }
    oval(x, y - r * 0.93, r * 0.38, r * 0.105, '#e1a863')
    oval(x, y - r * 0.98, r * 0.29, r * 0.076, '#431c24')
  }

  function drawFuse(x        , y        , neck        , energy        ) {
    ctx.strokeStyle = '#ffd493'
    ctx.lineWidth = 2.1
    ctx.beginPath()
    ctx.moveTo(x, neck)
    ctx.bezierCurveTo(x - 10, neck - 8, x + 8, y + 8, x, y)
    ctx.stroke()
    glow(x, y, 13 + energy * 12, '255,178,86', 0.45 + energy * 0.4)
    ring(x, y, 5.3, '#ffe5ab', 1.25)
    dot(x, y, 2.2, '#fff4c4')
  }

  function drawPreview(x        , y        , size        ) {
    const fontSize = Math.min(16, Math.max(13, w * .037))
    label('· 100 分解锁神秘烟花 ·', w / 2, y, fontSize, '#ffe3b3')
  }

  function button(value        , y        ) {
    const width = Math.min(w * 0.64, 236)
    const center = w / 2
    const left = center - width / 2
    const ht = igniteLayout(w, h).buttonHeight
    const top = y - ht / 2
    ctx.beginPath()
    ctx.moveTo(left + ht / 2, top)
    ctx.arcTo(left + width, top, left + width, top + ht, ht / 2)
    ctx.arcTo(left + width, top + ht, left, top + ht, ht / 2)
    ctx.arcTo(left, top + ht, left, top, ht / 2)
    ctx.arcTo(left, top, left + width, top, ht / 2)
    ctx.closePath()
    ctx.fillStyle = '#16131fcc'
    ctx.strokeStyle = '#cfa778'
    ctx.lineWidth = 1.2
    ctx.fill()
    ctx.stroke()
    label(value, center, y + 1, igniteLayout(w, h).compact ? 16 : 17, '#ffe9c0')
  }

  function scatter(x        , y        , extent        , elapsed        , count        , fancy         , res = 1) {
    const age = clamp(elapsed)
    const travel = easeOut(age)
    const fade = (1 - age) ** 0.72
    if (fade < 0.01) return
    ctx.lineCap = 'round'
    const stride = w < 370 && count > 65 ? 2 : 1
    for (let i = 0; i < count; i += stride) {
      const spark = shellSparks[i]
      const start = extent * 0.12
      const v = (start + extent * travel * spark.distance) * res
      const dx = Math.cos(spark.angle)
      const dy = Math.sin(spark.angle)
      const sy = y + dy * v + extent * age * age * 0.35
      const sx = x + dx * v
      const tail = extent * (0.012 + spark.phase * 0.13) * (1 - age * 0.57)
      const shade = flareColors[fancy ? spark.tone : (spark.tone % 3)]
      ctx.globalAlpha = fade * (0.48 + 0.47 * Math.sin(spark.phase + age * 12 + i) ** 2)
      line(sx, sy, sx - dx * tail, sy - dy * tail - 2, shade, spark.size * 0.9)
      dot(sx, sy, spark.size * 2.9, shade, fade * 0.16)
      dot(sx, sy, spark.size, '#fff4d6', fade * 0.89)
      if (i % 9 === 0) {
        const glint = fade * (0.38 + 0.17 * Math.sin(i + age * 29) ** 2)
        dot(sx - dx * tail * 0.45, sy - dy * tail * 0.4, 0.8, shade, glint)
        dot(sx - dx * tail * 1.4, sy - dy * tail * 1.2, 0.65, shade, glint)
      }
    }
    ctx.globalAlpha = 1
  }

  // Batch the similar tiny spray strokes instead of issuing fourteen
  // independent strokes for every sparkle. Bounded alpha buckets maintain a
  // dense visual even on small canvases and reduce Canvas draw-call pressure.
  function filledHeart(x        , y        , size        , time        , dissolve        ,
    count        , palette                   , settle = 0, hold = false) {
    if (time < 0 || (!hold && dissolve >= 1)) return
    const gather = easeOut(time / 0.51)
    const drift = dissolve * (1 - settle)
    const fade = hold ? mix(1 - dissolve, 0.94, settle) : 1 - dissolve
    glow(x, y, size * 0.61, palette === violet ? '152,78,255' : '55,175,255', fade * gather * 0.42)
                                                  
    const groups             = Array.from({ length: palette.length * 4 }, () => [])
    for (let i = 0; i < count; i++) {
      const rim = heartPoints[(i * 43) % heartPoints.length]
      const fill = 0.18 + Math.sqrt(noise(i + 140)) * 0.80
      const age = clamp((time - 0.05 - noise(i + 98) * 0.19) / 0.58)
      if (age === 0) continue
      const open = easeOut(age)
      const spread = 1 + drift * (0.15 + noise(i + 802) * 0.32)
      const px = x + rim.x * fill * size * gather * spread
      const py = y + (rim.y * fill - 0.05 * (1 - fill)) * size * gather * spread + size * drift ** 2 * 0.25
      const sparkle = mix(0.61 + 0.39 * Math.sin(i + time * 16) ** 2, 0.91, settle)
      const opacity = fade * Math.min(age * 4, 1) * sparkle
      const tint = palette[i % palette.length]
      const extent = size * (0.024 + noise(i + 327) * 0.043) * (1.47 - fill) * open
      const index = (i % palette.length) * 4 + Math.min(3, Math.floor(opacity * 4))
      for (let ray = 0; ray < 6; ray++) {
        const a = ray * tau / 6 + i * 2.4
        const rr = extent * (0.48 + noise(i * 7 + ray + 840) * 0.58)
        groups[index].push([px, py, px + Math.cos(a) * rr, py + Math.sin(a) * rr])
      }
      dot(px, py, 1.3, '#ecfaff', opacity)
      if (i % 3 === 0) dot(px, py, 2.7, tint, opacity * 0.22)
    }
    for (let j = 0; j < groups.length; j++) {
      const segments = groups[j]
      if (!segments.length) continue
      ctx.beginPath()
      for (const seg of segments) { ctx.moveTo(seg[0], seg[1]); ctx.lineTo(seg[2], seg[3]) }
      ctx.globalAlpha = ((j % 4 + 0.5) / 4) * 0.32
      ctx.lineWidth = 1.85
      ctx.strokeStyle = palette[Math.floor(j / 4)]
      ctx.stroke()
      ctx.globalAlpha = ((j % 4 + 0.5) / 4) * 0.95
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < heartPoints.length; i++) {
      const point = heartPoints[i]
      const spread = gather + drift * (0.04 + noise(i + 170) * 0.25)
      const px = x + point.x * spread * size
      const py = y + (point.y * spread + drift ** 2 * 0.21) * size
      const flicker = fade * gather * mix(0.69 + 0.31 * Math.sin(i * 2.4 + time * 14) ** 2, 0.94, settle)
      const shade = palette[point.tone]
      dot(px, py, 3.0, shade, flicker * 0.30)
      dot(px, py, i % 5 === 0 ? 1.43 : 1.01, i % 5 === 0 ? '#f6fbff' : shade, flicker)
    }
  }

  function riverFan(time        , settled         , compact         ) {
    const base = h * 0.73
    const extent = Math.min(w * 0.2, h * 0.13)
    for (let i = 0; i < 3; i++) {
      const age = clamp((time - 1.44 - Math.abs(i - 1) * 0.16) / 1.43)
      if (!settled && (age <= 0 || age >= 1)) continue
      const x = w * (0.16 + 0.34 * i)
      const strength = settled ? 0.43 : Math.min(age * 5, 1) * (1 - age)
      const reach = settled ? 0.67 : easeOut(age)
      glow(x, base, extent * 0.42, '255,176,94', strength * 0.3)
      const rays = compact ? 6 : 10
      for (let j = 0; j < rays; j++) {
        const spread = (j / (rays - 1) - 0.5) * 1.95
        const dx = Math.sin(spread) * extent * reach
        const dy = -Math.cos(spread) * extent * reach * (0.62 + 0.36 * noise(i * 20 + j + 97))
        ctx.globalAlpha = strength * 0.29
        line(x, base, x + dx, base + dy, '#ffb85d', 2.2)
        ctx.globalAlpha = strength * 0.82
        line(x + dx * 0.34, base + dy * 0.36, x + dx, base + dy, '#ffd496', 0.77)
        dot(x + dx, base + dy, 0.95, '#fff4c7', strength)
        ctx.globalAlpha = strength * 0.19
        line(x, base + 2, x + dx * 0.45, base - dy * 0.32, '#e8a971', 0.9)
      }
    }
    ctx.globalAlpha = 1
  }

  function pulse(x        , y        , radius        , age        , color        ) {
    if (age < 0 || age >= 1) return
    const fade = (1 - age) ** 1.6
    glow(x, y, radius * (0.68 + age * 0.55), color, fade * 0.84)
    ctx.globalAlpha = fade * 0.86
    ring(x, y, radius * (0.12 + 0.81 * easeOut(age)), '#ffe3ac', 1.7)
    ctx.globalAlpha = 1
    dot(x, y, radius * 0.093 * (1 - age * 0.6), '#fff6e8', fade)
  }

  function cracklingSky(x        , y        , radius        , time        , perfect         , compact         ) {
    const count = perfect ? (compact ? 75 : 104) : (compact ? 36 : 74)
    for (let i = 0; i < count; i++) {
      const phase = noise(i + 180)
      const age = (time - 0.12 - phase * (perfect ? 1.76 : 0.72)) / (0.42 + noise(i + 350) * 0.83)
      if (age < 0 || age > 1) continue
      const angle = i * 2.39996
      const distance = radius * (0.47 + noise(i + 414) * 0.71) * (0.69 + easeOut(age) * 0.31)
      const px = x + Math.cos(angle) * distance
      const py = y + Math.sin(angle) * distance + age * age * radius * 0.41
      const shimmer = (1 - age) * (0.35 + 0.65 * Math.abs(Math.sin(age * 22 + phase * 9)))
      const tint = perfect ? flareColors[i % flareColors.length] : flareColors[i % 3]
      dot(px, py, 2.45, tint, shimmer * 0.24)
      dot(px, py, 0.92, '#fff5d8', shimmer)
      if (i % 5 === 0) {
        ctx.globalAlpha = shimmer * 0.48
        line(px, py - 1.7, px, py + 1.7, tint, 0.72)
        line(px - 1.7, py, px + 1.7, py, tint, 0.72)
        ctx.globalAlpha = 1
      }
    }
  }

  // Each small digital firework has a recognisable silhouette, not merely a
  // different colour. Keep them in narrow lateral lanes, with a single batched
  // stroke and fill for each of two colours to avoid many independent paths.
                                                                                   
                                                                                                                          
  const allSideShells             = [
    { kind: 'ring', x: .137, y: .235, size: .100, delay: .08, colors: ['#73eaff','#c8fbff'] },
    { kind: 'chrysanthemum', x: .735, y: .255, size: .095, delay: .20, colors: ['#ffbd63','#fff3c0'] },
    { kind: 'willow', x: .145, y: .421, size: .099, delay: .51, colors: ['#e3ae67','#fff0ad'] },
    { kind: 'star', x: .735, y: .438, size: .091, delay: .65, colors: ['#db9fff','#f6d3ff'] },
    { kind: 'heart', x: .730, y: .604, size: .096, delay: 1.10, colors: ['#ff8cb6','#ffe1ef'] },
    { kind: 'flower', x: .145, y: .615, size: .098, delay: 1.24, colors: ['#8ce6a4','#e6ffae'] },
  ]
  const heartSideKinds             = [
    { ...allSideShells[0], delay: .04 },
    { ...allSideShells[1], delay: .20 },
    { ...allSideShells[2], y: .51, delay: .52 },
    { ...allSideShells[3], y: .56, delay: .68 },
    { ...allSideShells[5], y: .57, delay: .82 },
  ]

  function sideShell(spec          , time        , settle        , perfect         ) {
    const age = time - spec.delay
    if (age < 0) return
    const size = Math.min(w * spec.size, h * .12, w * (spec.x > .5 ? .82 - spec.x : spec.x - .025))
    const x = w * spec.x, y = h * mix(spec.y, spec.y * .80 + .025, settle)
    const open = easeOut(age / .53)
    const life = clamp((age - .62) / .77)
    // A deliberate quieter still shape remains at the end; no fade-to-zero
    // followed by resurrection. Settling is the very same time axis.
    const brightness = smooth(age / .11) * mix(1, perfect ? .98 : .94, life)
    const a = brightness * mix(1, .97, settle)
    if (a <= .001) return
    const wobble = mix(1 + .025*Math.sin(age*7), 1, settle)
    const r = size * mix(open, .96, settle) * wobble
    if(age<.45)glow(x,y,size*(.42+open*.72),'255,218,160',smooth(age/.065)*(1-age/.45)*.64)
    const trail               = [[], []], points               = [[], []]
    const point = (px        , py        , group        , dotSize = 1.04) => points[group].push([px,py,dotSize])
    const segment = (x0        , y0        , x1        , y1        , group        ) => trail[group].push([x0,y0,x1,y1])
    if (spec.kind === 'ring') {
      for (let j=0;j<23;j++) {
        const t=j*tau/23 + .12
        const px=x+Math.cos(t)*r*.88,py=y+Math.sin(t)*r*.79
        point(px,py,j%3===0?1:0,1.33)
        if(j%2===0)point(x+Math.cos(t+.1)*r*.63,y+Math.sin(t+.1)*r*.57,1,.8)
      }
    } else if (spec.kind === 'willow') {
      for(let j=0;j<12;j++) {
        const t=(j/11-.5)*2.8, px=x+Math.sin(t)*r*.88
        const py=y-r*.48+Math.abs(t)*r*.15 + r*.63*open
        const endY=py+r*(.34+.18*noise(j+123))
        segment(x+(px-x)*.34,y-r*.28*open,px,py,0)
        segment(px,py,px+(px-x)*.09,endY,1)
        point(px+(px-x)*.09,endY,1,.92)
      }
    } else if (spec.kind === 'chrysanthemum') {
      for(let j=0;j<20;j++) {
        const t=j*tau/20+.19, len=r*(j%2===0?1:.76)
        const dx=Math.cos(t),dy=Math.sin(t)
        segment(x+dx*len*.43,y+dy*len*.43,x+dx*len,y+dy*len,0)
        segment(x+dx*len*.75,y+dy*len*.75,x+dx*len,y+dy*len,1)
        point(x+dx*len,y+dy*len,1,1.05)
      }
    } else if (spec.kind === 'star') {
      for(let j=0;j<10;j++) {
        const t=-Math.PI/2+j*tau/10, n=-Math.PI/2+(j+1)*tau/10
        const d=r*(j%2===0?1:.43),e=r*(j%2===0?.43:1)
        const px=x+Math.cos(t)*d, py=y+Math.sin(t)*d
        segment(px,py,x+Math.cos(n)*e,y+Math.sin(n)*e,0)
        point(px,py,j%2,1.35)
        point(x+Math.cos(t)*d*.73,y+Math.sin(t)*d*.73,1,.72)
      }
    } else if (spec.kind === 'heart') {
      for(let j=0;j<32;j++) {
        const p=heartPoints[j*4]
        point(x+p.x*r*1.92,y+p.y*r*1.84,j%3===0?1:0,1.25)
        if(j%2===0)point(x+p.x*r*1.28,y+p.y*r*1.28,1,.84)
      }
    } else {
      for(let j=0;j<36;j++) {
        const t=j*tau/36, d=r*(.56+.39*Math.cos(t*5))
        const dx=Math.cos(t),dy=Math.sin(t)
        point(x+dx*d,y+dy*d,j%2,1.12)
        if(j%3===0)segment(x+dx*d*.53,y+dy*d*.53,x+dx*d,y+dy*d,0)
      }
      point(x,y,1,2.1)
    }
    // A short visible bloom and larger colored heads make the side shapes read at feed scale.
    if(age<.55) {
      const burst=clamp(age/.55)
      for(let j=0;j<9;j++) {
        const q=j*tau/9+.13, rr=r*(.52+.47*easeOut(burst))
        segment(x+Math.cos(q)*rr*.46,y+Math.sin(q)*rr*.46,x+Math.cos(q)*rr,y+Math.sin(q)*rr,0)
        point(x+Math.cos(q)*rr,y+Math.sin(q)*rr,1,1.1)
      }
    }
    ctx.save()
    ctx.lineCap='round'
    for(let g=0;g<2;g++) {
      if(trail[g].length) {
        ctx.beginPath()
        for(const s of trail[g]) {ctx.moveTo(s[0],s[1]);ctx.lineTo(s[2],s[3])}
        ctx.strokeStyle=spec.colors[g]
        ctx.globalAlpha=a*.34
        ctx.lineWidth=4.2
        ctx.stroke()
        ctx.globalAlpha=a*(g===0?.91:1)
        ctx.lineWidth=g===0?2.05:1.5
        ctx.stroke()
      }
      if(points[g].length) {
        ctx.beginPath()
        for(const p of points[g]) {const s=p[2]*2.5;ctx.moveTo(p[0]+s,p[1]);ctx.arc(p[0],p[1],s,0,tau)}
        ctx.fillStyle=spec.colors[g]
        ctx.globalAlpha=a*.36
        ctx.fill()
        ctx.beginPath()
        for(const p of points[g]) {const s=p[2]*1.55;ctx.moveTo(p[0]+s,p[1]);ctx.arc(p[0],p[1],s,0,tau)}
        ctx.fillStyle=spec.colors[g]
        ctx.globalAlpha=a*(g===0?.84:1)
        ctx.fill()
      }
    }
    ctx.restore()
    ctx.globalAlpha=1
  }

  function sideShow(time        , score        , settle        ) {
    if(score===100){
      for(const spec of allSideShells)sideShell(spec,time,settle,true)
    }else{
      // Three forms at 90–94, four at 95–99; 99 gets a different floral
      // fourth burst without exposing either the exclusive frog or mini heart.
      const forms = score >= 99 ? [0,1,2,4] : score >= 95 ? [0,1,2,3] : [0,1,2]
      for(const i of forms)sideShell(heartSideKinds[i],time,settle,false)
    }
  }

  // The bright fronts, delayed inner flower and cooling embers each have their
  // own trajectories and clocks. Keep the outer fireworks on the simpler path.
  function drawBurstLayers(x        , y        , size        , seconds        , perfect         , compact         , settled         ) {
    const time = settled ? 0.61 : seconds
    if (time < 0) return
    const palette = perfect ? violet : ice
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'

    const flash = settled ? 0 : Math.max(0, 1 - time / 0.19)
    if (flash > 0) {
      glow(x, y, size * (0.52 + time * 2.4), perfect ? '194,141,255' : '83,200,255', flash * 0.92)
      glow(x, y, size * 0.2, '255,250,237', flash * 0.94)
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10
        const length = size * (i % 3 === 0 ? 0.29 : 0.14) * (0.75 + time * 2.1)
        ctx.globalAlpha = flash * 0.65
        line(x, y, x + Math.cos(a) * length, y + Math.sin(a) * length, '#fff4d9', 1.24)
      }
      dot(x, y, size * 0.033, '#fffbed', flash)
    }

    const outerCount = compact ? 50 : perfect ? 68 : 88
    for (let i = 0; i < outerCount; i++) {
      const seed = shellSparks[i]
      const t = time - seed.phase * 0.075
      const lifetime = 0.73 + seed.phase * 0.55
      if (t < 0 || t >= lifetime) continue
      const age = t / lifetime
      const tailT = Math.max(0, t - (0.15 + seed.phase * 0.18))
      const midT = (t + tailT) * 0.5
      const distance = size * (0.65 + 0.57 * seed.distance)
      const a = i * tau / outerCount + seed.phase * 0.13
      const dx = Math.cos(a)
      const dy = Math.sin(a)
      const head = distance * (1 - Math.exp(-5.4 * t))
      const middle = distance * (1 - Math.exp(-5.4 * midT))
      const tail = distance * (1 - Math.exp(-5.4 * tailT))
      const gravity = size * (0.22 + seed.phase * 0.27)
      const px = x + dx * head
      const py = y + dy * head + gravity * t * t
      const color = palette[i % palette.length]
      const alpha = Math.min(t * 14, 1) * (1 - age) ** 0.73
      ctx.strokeStyle = color
      ctx.globalAlpha = alpha * 0.28
      ctx.lineWidth = 3.8 * seed.size
      ctx.beginPath()
      ctx.moveTo(x + dx * tail, y + dy * tail + gravity * tailT * tailT)
      ctx.quadraticCurveTo(x + dx * middle, y + dy * middle + gravity * midT * midT, px, py)
      ctx.stroke()
      ctx.strokeStyle = age < 0.55 ? '#e9faff' : color
      ctx.globalAlpha = alpha * 0.75
      ctx.lineWidth = 0.85 * seed.size
      ctx.stroke()
      dot(px, py, 1.25 * seed.size, '#f9f9ec', alpha)
    }

    const innerCount = compact ? 29 : perfect ? 38 : 49
    const innerTime = time - (perfect ? 0.48 : 0.36)
    if (innerTime > 0 && innerTime < 0.78) {
      glow(x, y, size * 0.53, '136,80,248', Math.max(0, 0.43 - innerTime * 0.6))
      for (let i = 0; i < innerCount; i++) {
        const seed = shellSparks[i + 40]
        const t = innerTime - seed.phase * 0.11
        if (t <= 0 || t >= 0.66) continue
        const a = i * tau / innerCount + seed.phase * 0.19
        const d = size * (0.26 + 0.35 * seed.distance) * (1 - Math.exp(-11 * t))
        const dx = Math.cos(a)
        const dy = Math.sin(a)
        const px = x + dx * d
        const py = y + dy * d + size * t * t * 0.33
        const alpha = (1 - t / 0.66) ** 1.32 * Math.min(t * 15, 1)
        const c = i % 4 === 0 ? '#a2f2ff' : '#bf7cff'
        ctx.globalAlpha = alpha * 0.72
        line(px - dx * size * 0.061, py - dy * size * 0.061, px, py, c, 1.12)
        dot(px, py, 2.3, c, alpha * 0.27)
        dot(px, py, 0.89, '#f3dcff', alpha)
      }
    }

    const emberCount = compact ? 44 : perfect ? 72 : 96
    for (let i = 0; i < emberCount; i++) {
      const seed = shellSparks[i]
      const t = time - 0.57 - seed.phase * 0.55
      const life = 0.54 + seed.distance * (perfect ? 2 : 1.13)
      if (t < 0 || t >= life) continue
      const age = t / life
      const a = seed.angle
      const origin = size * (0.31 + seed.distance * 0.68)
      const px = x + Math.cos(a) * (origin + size * t * 0.093)
      const py = y + Math.sin(a) * origin + size * (0.12 * t + 0.37 * t * t)
      const alpha = Math.min(t * 7, 1) * (1 - age) ** 0.9 * (0.38 + 0.62 * Math.sin(t * 22 + i * 9) ** 2)
      const tint = i % 3 === 0 ? '#d2eaff' : '#ffc582'
      ctx.globalAlpha = alpha * 0.57
      line(px, py - (1.6 + age * 5), px, py, tint, 0.79)
      dot(px, py, 2.35, tint, alpha * 0.21)
      dot(px, py, 0.96, '#fff3d9', alpha)
    }
    ctx.restore()
    ctx.globalAlpha = 1
  }

  function finaleFrame(x        , y        , radius        , quality        , perfect         , blend        , compact         ) {
    if (blend <= 0) return
    const count = compact ? 24 : 42
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996
      const d = radius * (0.73 + 0.54 * noise(i + 781))
      const px = x + Math.cos(a) * d
      const py = y + Math.sin(a) * d * 0.78
      const col = perfect || quality > 0.48 ? GOLD[i % GOLD.length] : ice[i % ice.length]
      dot(px, py, 2.2, col, blend * 0.2)
      dot(px, py, i % 6 === 0 ? 1.3 : 0.85, col, blend * (0.48 + quality * 0.24))
      if (i % 6 === 0) {
        ctx.globalAlpha = blend * 0.63
        line(px - 3, py, px + 3, py, col, 0.8)
        line(px, py - 3, px, py + 3, col, 0.8)
      }
    }
    ctx.globalAlpha = 1
  }
  function drawRewardLegacy(elapsed        , score        , settled         ) {
    const perfect = score === 100
    const quality = perfect ? 1 : clamp((score - 90) / 9)
    const launchAt = perfect ? 990 : 900
    const finalTime = ((perfect ? frogTime : heartTime) - launchAt) / 1000
    // Time always freezes at the same actual final instant. The settled frame
    // cannot restart a burst by jumping to an earlier animation timestamp.
    const time = settled ? finalTime : Math.min(finalTime, elapsed / 1000 - launchAt / 1000)
    if (time < 0) return
    const settle = settled ? 1 : smooth((time - (finalTime - 0.68)) / 0.68)
    const cueAge = elapsed - launchAt
    const kick = settled ? 0 : Math.max(0, 1 - cueAge / 220) ** 2
    const cx = w * 0.445 + Math.sin(cueAge * 0.076) * kick * (perfect ? 6.8 : 3.4 + quality * 1.8)
    const rewardLayout = igniteLayout(w, h)
    const cy = mix(h * 0.42, rewardLayout.settledCy, settle)
    const compact = rewardLayout.compact
    const radius = mix(Math.min(w * 0.36, h * (compact ? 0.33 : 0.46)), rewardLayout.settledRadius, settle)
    const light = (0.34 + 0.43 * Math.exp(-time * 3.4)) * (0.88 + quality * 0.18)
    glow(cx, cy, radius * 1.55, perfect ? '100,82,248' : '46,155,248', light)
    glow(cx, cy, radius * 0.85, '255,181,90', light * (0.35 + quality * 0.25))
    glow(cx, h * 0.77, radius * 0.64, perfect ? '118,131,243' : '80,195,255', light * 0.18)
    if (time < 0.35) {
      const flash = 1 - time / 0.35
      pulse(cx, cy, radius * 1.47, time / 0.35, perfect ? '228,213,255' : '255,208,157')
      glow(cx, cy, radius * 0.31, '255,254,239', flash * 0.79)
      ctx.globalAlpha = flash * 0.68
      ring(cx, cy, radius * (0.22 + easeOut(time / 0.35) * 1.03), '#c6f6ff', 2.05)
      ctx.globalAlpha = 1
    }

    cracklingSky(cx, cy, radius, time, perfect, compact)
    drawBurstLayers(cx, cy, radius, time, perfect, compact, false)
    finaleFrame(cx, cy, radius, quality, perfect, settle, compact)

    if (!perfect) {
      const peakSize = Math.min(radius * (1.78 + quality * 0.12), h * 0.52, w * 0.57)
      const finalSize = Math.min(radius * (1.58 + quality * 0.13), h * 0.48, w * 0.55)
      const size = mix(peakSize, finalSize, settle)
      // Main shape is a reward, not an expired particle cloud. The last
      // 680ms smoothly finish to a luminous still silhouette, no blank gap.
      filledHeart(cx, cy, size, time, 0, Math.round((compact ? 68 : 93) + quality * (compact ? 19 : 27)), GOLD, settle, true)
      if (score === 99) {
        // Near-perfect special halo, never the double-heart/frog exclusive.
        const shimmer = mix(0.66 + 0.34 * Math.sin(time * 8) ** 2, 0.9, settle)
        for (let i = 0; i < 22; i++) {
          const p = heartPoints[i * 5 % heartPoints.length]
          dot(cx + p.x * size * 1.12, cy + p.y * size * 1.12, 1.2, '#ffe7a2', shimmer * easeOut(time / 0.48))
        }
        const u = (time - 0.41) / 0.48
        if (u >= 0 && u < 1) pulse(cx, cy, radius * 1.22, u, '255,213,119')
      }
      sideShow(time, score, settle)
      return
    }

    riverFan(time, false, compact)
    const heartSize = Math.min(w * 0.45, h * 0.53)
    const blueAge = time
    const purpleAge = time - 0.24
    const count = compact ? 39 : 50
    filledHeart(w * 0.31, h * 0.39, heartSize, blueAge, smooth((blueAge - 0.82) / 0.69), count, ice)
    filledHeart(w * 0.59, h * 0.43, heartSize, purpleAge, smooth((purpleAge - 0.77) / 0.69), count, violet)

    const frogAge = time - 1.24
    if (frogAge < 0) { sideShow(time, score, settle); return }
    const reveal = Math.min(frogAge / 0.38, 1)
    drawBurstLayers(cx, cy + radius * 0.13, radius * 0.71, frogAge, true, compact, false)
    if (frogAge < 0.39) pulse(cx, cy, radius * 1.28, frogAge / 0.39, '255,225,126')
    const gather = easeOut(frogAge / 0.52)
    const peakSize = Math.min(radius * 1.90, h * 0.52, w * .48)
    const finalSize = Math.min(radius * 1.63, h * 0.44, w * .46)
    const size = mix(peakSize, finalSize, settle)
    glow(cx, cy, radius * 0.84, '255,196,90', reveal * (0.28 + 0.19 * (1 - settle)))
    // Original yellow frog silhouette and eyes/belly details remain the hero.
    const fillCount = compact ? 66 : 86
    for (let i = 0; i < Math.min(fillCount, frogFill.length); i++) {
      const p = frogFill[i]
      const px = cx + p.x * size * gather
      const py = cy + p.y * size * gather
      const alpha = reveal * gather * mix(0.24 + 0.30 * Math.sin(frogAge * 12 + p.phase * 19) ** 2, 0.36, settle)
      dot(px, py, 1.2, GOLD[p.tone], alpha)
    }
    for (let i = 0; i < frogPoints.length; i++) {
      const point = frogPoints[i]
      const flicker = mix(0.76 + Math.sin(time * 12 + i * 3.2) * 0.24, 0.96, settle)
      const x = cx + point.x * gather * size
      const y = cy + point.y * gather * size
      const shade = frogColors[point.tone]
      const alpha = clamp(frogAge * 4) * flicker
      const r = Math.max(0.78, w / 370 * (0.72 + noise(i + 47) * 0.73))
      if (i % 6 === 0 && gather < 0.995) {
        const tail = (1 - gather) * 0.50
        ctx.globalAlpha = alpha * 0.61
        line(x, y, x - (x - cx) * tail, y - (y - cy) * tail, shade, 0.95)
        ctx.globalAlpha = 1
      }
      dot(x, y, r * 3.15, shade, alpha * 0.24)
      dot(x, y, r * 1.42, shade, alpha)
      if (i % 3 === 0) dot(x, y, r * 0.57, '#fff9ec', alpha * 0.95)
    }
    sideShow(time, score, settle)
  }

  // Adapt the independent Gemini Helium renderer to the existing game's clock.
  // The renderer's nominal radius is 112px; all positions remain in game CSS pixels.
  function drawReward(elapsed        , score        , settled         ) {
    const perfect = score === 100
    const launchAt = perfect ? 990 : 900
    const finalTime = ((perfect ? frogTime : heartTime) - launchAt) / 1000
    const time = settled ? finalTime : Math.min(finalTime, elapsed / 1000 - launchAt / 1000)
    if (time < 0) return
    const blend = settled ? 1 : smooth((time - (finalTime - .68)) / .68)
    const layout = igniteLayout(w, h)
    const cx = w * .445
    const cy = mix(h * .42, layout.settledCy, blend)
    const radius = mix(Math.min(w * .36, h * (layout.compact ? .33 : .46)), layout.settledRadius, blend)
    const render = (x        , y        , r        , age        , seed        , palette                                              , kind              , alpha = 1, tier                  = 'low') => {
      if (age < 0 || alpha < .01) return
      renderFireworkBurst(ctx, x, y, r / 112, age, seed, palette, kind, {
        quality: tier, alpha: alpha * .90, duration: 3.3, windX: 0,
        depthTint: false, spriteCacheEnabled: false, heroGradientCount: tier === 'high' ? 6 : 0,
      })
    }
    // No unsupported canvas primitive should prevent a player reaching their reward.
    if (typeof ctx.translate !== 'function' || typeof ctx.createLinearGradient !== 'function') {
      drawRewardLegacy(elapsed, score, settled)
      return
    }
    const held = (age        , end = .77) => Math.min(end, age)
    const soft = (age        ) => smooth(age / .14)
    const champagne                           = {
      halo: '#8b5836', outer: '#e7a26d', primary: '#ffd396', mid: '#ffe7bd',
      core: '#f2dfc2', glint: '#ffe1c5', inner: '#e6a77f'
    }
    ctx.save()
    try {
      if (!perfect) {
        const r = Math.min(w * .305, radius * 1.04, h * .27)
        const floralAge = time - .26
        render(cx, cy + r*.035, r*.42, held(floralAge*1.2,.70), 'gold-core-champagne', champagne, 'peony', soft(floralAge)*.52,'low')
        render(cx, cy, r, held(time * 1.12, .77), 'gold-main', 'goldenHeart', 'heart', 1, 'high')
      } else {
        // The paired silk hearts echo the user's reference and precede the true mystery.
        // Their fade overlaps the frog reveal rather than abruptly swapping frames.
        const fade = 1 - smooth((time - 1.12) / .69)
        const r = Math.min(w * .235, h * .25)
        // A champagne peony beneath the cleft joins the two giant silk hearts.
        // Smaller overlapping light clusters supply depth, not solid white glare.
        const roseAge = time - .26
        render(cx, h*.48, r*.70, held(roseAge*1.3,.68), 'bridge-champagne', champagne, 'peony', fade*soft(roseAge)*.92,'medium')
        render(cx-r*.25, h*.49, r*.23, held((roseAge-.12)*1.65,.57), 'bridge-small-l', 'peonyRoseAqua', 'peony', fade*soft(roseAge-.12)*.64)
        render(cx+r*.24, h*.475, r*.20, held((roseAge-.22)*1.6,.57), 'bridge-small-r', champagne, 'chrysanthemum', fade*soft(roseAge-.22)*.72)
        render(w * .274, h * .405, r, held(time * 1.18, .78), 'cyan-feature', 'cyanIceHeart', 'heart', fade, 'medium')
        render(w * .618, h * .405, r, held((time - .13) * 1.18, .79), 'violet-feature', 'violetTealHeart', 'heartCluster', fade, 'medium')
        const frogAge = time - 1.24
        if (frogAge >= 0) {
          const reveal = smooth(frogAge / .38)
          const gather = easeOut(frogAge / .52)
          const size = mix(Math.min(radius * 1.90,h * .52,w * .48),Math.min(radius * 1.63,h * .44,w * .46),blend)
          glow(cx, cy, radius * .93, '255,180,74', reveal * .28)
          // Leave the actual frog face/body readable; place small, soft
          // silk bouquets just outside the silhouette and below the title.
          const fl = frogAge-.12
          const fr = frogAge-.32
          const upperY = mix(h*.23,h*.165,blend)
          const small = Math.min(w*.052,h*.065)
          render(w*.285, upperY, small, held(fl*1.6,.62), 'frog-shoulder-l', champagne, 'peony', soft(fl)*.58)
          render(w*.605, upperY+h*.015, small*.92, held(fr*1.6,.62), 'frog-shoulder-r', 'violetTealHeart', 'peony', soft(fr)*.50)
          const belowY = Math.min(layout.blessingY-h*.085, cy+size*.48)
          render(w*.244, belowY, small*.70, held((frogAge-.45)*1.6,.62), 'frog-foot-l', 'sideTealMint', 'chrysanthemum', soft(frogAge-.45)*.24)
          render(w*.650, belowY-h*.012, small*.70, held((frogAge-.54)*1.6,.62), 'frog-foot-r', champagne, 'peony', soft(frogAge-.54)*.24)
          for (let i = 0; i < frogFill.length; i++) {
            const p = frogFill[i], px = cx + p.x * size * gather, py = cy + p.y * size * gather
            const alpha = reveal * (.24 + noise(i+55)*.48)
            const ang = Math.atan2(p.y,p.x) + (noise(i+77)-.5)*.9
            const filament = 2.1 + noise(i+51)*3.4
            ctx.globalAlpha = alpha
            line(px-Math.cos(ang)*filament,py-Math.sin(ang)*filament,px,py,GOLD[p.tone],.75)
            dot(px, py, .78, '#ffe6a1', alpha)
          }
          let handGrounded = false
          for (let i = 0; i < frogPoints.length; i++) {
            const p = frogPoints[i], x = cx + p.x*gather*size, y = cy + p.y*gather*size
            if(p.layer==='hand' && !handGrounded) {
              handGrounded=true
              ctx.beginPath()
              frogHandOutline.forEach(([hx,hy],index)=>{
                const px=cx+hx*gather*size,py=cy+hy*gather*size
                if(index===0)ctx.moveTo(px,py)
                else ctx.lineTo(px,py)
              })
              ctx.closePath()
              ctx.globalAlpha=reveal*.66
              ctx.fillStyle='#493f29'
              ctx.fill()
              ctx.globalAlpha=1
            }
            const tint = frogColors[p.tone], radiusPx = .72 + noise(i+47)*.65
            const alpha = reveal * mix(.74+.26*Math.sin(time*12+i*3.2)**2,.95,blend)
            const angle = Math.atan2(p.y,p.x)+(noise(i+80)-.5)*.6
            ctx.globalAlpha = alpha*.67
            line(x-Math.cos(angle)*(p.edge?3.0:1.7),y-Math.sin(angle)*(p.edge?3.0:1.7),x+Math.cos(angle)*(p.edge?1.8:1.0),y+Math.sin(angle)*(p.edge?1.8:1.0),tint,p.edge?.9:.75)
            dot(x,y,radiusPx*2.7,tint,alpha*.22)
            dot(x,y,radiusPx,tint,alpha)
            if(i%3===0 && p.tone!==6 && p.tone!==9)dot(x,y,.5,p.tone===3||p.tone===4?'#f5b083':p.tone===8?'#d3e7a7':'#f0dfae',alpha*.76)
          }
          // Preserve the reference's large separated green eye rings and dark
          // pupils. The short, straight mouth deliberately does not smile.
          if(gather > .60) {
            for(const eye of frogFace.eyes) {
              const ex=cx+eye.x*size*gather, ey=cy+eye.y*size*gather, er=eye.r*size*gather
              dot(ex,ey,er*1.02,'#a6b97c',reveal*.85)
              dot(ex+er*.10,ey-er*.035,er*.78,'#19201b',reveal*.99)
              dot(ex-er*.08,ey-er*.23,Math.max(.50,er*.10),'#d9e8cd',reveal*.44)
            }
            const m=frogFace.mouth
            ctx.globalAlpha=reveal*.94
            const mx1=cx+m.x1*size*gather, mx2=cx+m.x2*size*gather
            const my1=cy+m.y1*size*gather, my2=cy+m.y2*size*gather
            ctx.beginPath()
            ctx.moveTo(mx1,my1)
            ctx.quadraticCurveTo((mx1+mx2)/2,(my1+my2)/2+size*.025*gather,mx2,my2)
            ctx.lineCap='round'
            ctx.strokeStyle='#e8c77c'
            ctx.lineWidth=Math.max(1.8,size*.018)
            ctx.stroke()
            ctx.strokeStyle='#614a2d'
            ctx.lineWidth=Math.max(1.1,size*.009)
            ctx.stroke()
          }
          ctx.globalAlpha = 1
        }
      }
      // Real filament bursts instead of the previous dotted geometry diagrams.
      // Keep actual rightmost content inside the verified host safe area.
      // Near/middle/far shells use different apparent scales, height, exposure,
      // and staggered onset, so the sky reads as space rather than identical stickers.
      const sideSpecs                                                                                 = [
        [.150,.205,.095,.071,.66,'chrysanthemumSapphire','chrysanthemum'],
        [.735,.255,.19,.093,.81,'goldenHeart','peony'],
        [.135,.417,.43,.109,.89,'willowChampagne','willow'],
        [.720,.438,.59,.086,.76,'violetTealHeart','peony'],
        [.711,.64,1.02,.124,.92,'peonyRoseAqua','heartCluster'],
        [.139,.655,1.17,.121,.94,'sideTealMint','chrysanthemum'],
      ]
      // Fill the outer right sky with decorative depth, not an empty gutter.
      // Only these nonessential filaments may reach the host's overlay; the
      // identifiable feature blooms and controls remain inside the playable area.
      const edgeDecor                                                                                 = [
        [.912,.185,.09,.057,.48,'sideLilacRose','peony'],
        [.925,.362,.43,.095,.45,'chrysanthemumSapphire','chrysanthemum'],
        [.982,.548,.76,.105,.46,'willowChampagne','willow'],
      ]
      for (let i=0;i<edgeDecor.length;i++) {
        const [xf,yf,delay,scale,opacity,palette,kind]=edgeDecor[i]
        const age=time-(perfect?delay:delay*.6)
        if(age<0)continue
        const r=Math.min(w*scale,h*.105)
        const y=Math.min(h*mix(yf,yf*.85+.015,blend),layout.blessingY-r*1.34)
        render(w*xf,y,r,held(age*1.65,.62),'edge-right-'+i,palette,kind,soft(age)*opacity,'low')
      }
      const selection = perfect ? [0,1,2,3,4,5] : score >= 95 ? [0,1,4,5] : [0,1,5]
      for (const i of selection) {
        const [xf,yf,delay,depth,opacity,palette,kind] = sideSpecs[i]
        const age = time - (perfect ? delay : delay * .56)
        if (age < 0) continue
        const r = Math.min(w * depth, h * .13, w * (xf > .5 ? (.82-xf)/1.13 : (xf-.025)/1.10))
        const y = Math.min(h * mix(yf,yf*.80+.025,blend),layout.blessingY-r*1.34)
        if(i>=4) {
          ctx.save()
          ctx.translate(w*xf,y)
          ctx.scale(1,1.14)
          render(0,0,r,held(age*1.40,.64),'side-'+i,palette,kind,soft(age)*opacity,'medium')
          ctx.restore()
        } else {
          render(w*xf,y,r,held(age*1.8,.64),'side-'+i,palette,kind,soft(age)*opacity,'low')
        }
      }
    } catch {
      // The legacy renderer is a compatibility fallback only, never a score change.
      ctx.restore()
      drawRewardLegacy(elapsed, score, settled)
      return
    }
    ctx.restore()
  }

  function practiceBar(y        , compact         , settled = false) {
    if (stats.best === null || stats.attempts === 0 || (settled && stats.best === stats.last)) return
    const value = '最佳 ' + String(scoreAt(0.5 + stats.best / 100)) + ' 分'
    ctx.save()
    ctx.shadowColor = '#070d1b'
    ctx.shadowBlur = 4
    label(value, w / 2, y, compact ? 13 : 14, '#f4dcb6')
    ctx.restore()
  }

  function drawTarget(x        , y        ) {
    const hitWidth = w * hitDeviation / 100
    const perfectWidth = w * perfectDeviation / 100
    const shine = ctx.createLinearGradient(x - hitWidth, y, x + hitWidth, y)
    shine.addColorStop(0, 'rgba(255,183,99,0)')
    shine.addColorStop(0.32, 'rgba(255,191,105,0.63)')
    shine.addColorStop(0.5, '#ffe7a6')
    shine.addColorStop(0.68, 'rgba(255,191,105,0.63)')
    shine.addColorStop(1, 'rgba(255,183,99,0)')
    glow(x, y, Math.max(10, hitWidth * 1.3), '255,195,106', 0.25)
    ctx.fillStyle = shine
    ctx.fillRect(x - hitWidth, y - 1.4, hitWidth * 2, 2.8)
    for (const edge of [-1, 1]) {
      dot(x + hitWidth * edge, y, 1.32, '#f8bf76', 0.76)
      line(x + perfectWidth * edge, y - 3, x + perfectWidth * edge, y + 3, '#f2cf8f', 0.75)
    }
    ctx.fillStyle = '#fff0cb'
    ctx.beginPath()
    ctx.moveTo(x, y - 4)
    ctx.lineTo(x + 2.4, y)
    ctx.lineTo(x, y + 4)
    ctx.lineTo(x - 2.4, y)
    ctx.closePath()
    ctx.fill()
  }

  function draw(now        ) {
    if (roundStart === undefined) roundStart = now
    ctx.clearRect(0, 0, w, h)
    const layout = igniteLayout(w, h)
    const { compact, track, fuse, r, shellY, buttonY, recordY } = layout
    const center = w / 2
    const t = now - roundStart
    const shot = playing
    const elapsed = shot ? now - shot.at : 0
    const score = shot?.score ?? 0
    const success = !!shot && score >= 90
    const perfect = score === 100
    const duration = perfect ? frogTime : heartTime
    const settled = success && (shot.skippedAt !== undefined || elapsed >= duration)

    if (shot && shot.skippedAt === undefined) {
      if (elapsed >= fall && shot.cues === 0) {
        shot.cues++
        cue(success ? (perfect ? 'perfect' : 'launch') : 'miss')
      }
      if (perfect && elapsed >= 520 && shot.cues === 1) {
        shot.cues++
        cue('launch')
      }
      if (success && elapsed >= (perfect ? 990 : 900) && shot.cues === (perfect ? 2 : 1)) {
        shot.cues++
        cue('boom')
      }
    }

    if (success && (settled || elapsed >= (perfect ? 520 : 420))) {
      ctx.fillStyle = '#06091b4d'
      ctx.fillRect(0, 0, w, h)
      if (!settled && elapsed < (perfect ? 990 : 900)) {
        const start = perfect ? 520 : 420
        const rise = smooth((elapsed - start) / ((perfect ? 990 : 900) - start))
        const y = fuse - (fuse - h * 0.42) * rise
        glow(center, y, perfect ? 34 : 26, '255,189,103', 0.89 * (1 - rise * 0.36))
        if (rise > 0) {
          ctx.globalAlpha = (1 - rise * 0.68) * 0.6
          line(center, y, center, Math.min(fuse, y + h * 0.23), '#ffa54f', 6.6)
          line(center, y, center, Math.min(fuse, y + h * 0.14), '#ffdf98', 1.45)
          ctx.globalAlpha = 1
        }
        for (let i = 0; i < 26; i++) {
          const dy = i * Math.min(1.8, h * 0.005)
          dot(center + (noise(i + 147) - 0.5) * (1 + i * 0.55), y + dy, 0.95 - i / 78, '#ffce82', (1 - i / 27) * rise)
        }
        dot(center, y, 2.55, '#fff6d6')
      }
      drawReward(elapsed, score, settled)
      const burstAge = elapsed - (perfect ? 990 : 900)
      const sizeBoost = settled || burstAge < 0 ? 0 : Math.max(0, 1 - burstAge / 280) * 4
      label(score + ' 分', center, layout.rewardTitleY, Math.min(w * .115, compact ? 35 : 43) + sizeBoost, '#fff0d6', true)
      if (settled) {
        label('2027，新年快乐', center, layout.blessingY, Math.min(w * 0.08, 34), '#ffedc9', true)
        const reward = perfect ? '限定奶蛙烟花已解锁' : '金色爱心烟花已解锁'
        label(score === 99 ? '再差1分，解锁神秘烟花！' : reward, center, layout.rewardTextY, compact ? 13 : 15, '#ffe0a9')
        practiceBar(recordY, compact, true)
        button(perfect ? '再放一次' : '再挑战 100 分', buttonY)
      } else {
        label('连点两下跳过烟花', center, h * 0.94, compact ? 10 : 12, '#ecd6ad')
      }
      return
    }

    const successEnergy = success && elapsed >= fall ? clamp((elapsed - fall + 30) / 96) : 0
    const shake = perfect && successEnergy > 0 ? Math.sin(elapsed * 0.16) * (1 - clamp((elapsed - fall) / 180)) * 1.5 : 0
    drawShell(center + shake, shellY, r, successEnergy)
    drawFuse(center, fuse, shellY - r, successEnergy)
    if (!compact) label('点燃你的 2027', center, layout.titleY, Math.min(w * 0.081, h * 0.078), '#ffebc9', true)
    label('火星对准亮线时，立即点下', center, compact ? layout.titleY : layout.subY, Math.min(w * 0.048, 18), '#ffdfac', true)
    if (!shot || elapsed < fall || success) drawPreview(center, layout.previewY, layout.previewSize)
    dashed(w * trackEdge, track, w * (1 - trackEdge), track, '#f4cd8d80')
    drawTarget(center, track)
    practiceBar(recordY, compact)

    const current = shot?.position ?? sparkPosition(t, offset, cycle)
    const x = current * w
    const y = shot ? track + (fuse - track) * clamp(elapsed / fall) ** 1.62 : track
    if (!shot || elapsed < fall) {
      if (y + 9 < fuse - 5) dashed(x, y + 9, x, fuse - 5, '#ffe0a66b')
      if (!shot) {
        for (let i = 11; i >= 1; i--) {
          const px = sparkPosition(t - i * 13, offset, cycle) * w
          dot(px, track - noise(i + 465) * i * 0.48, 1.65 - i * 0.088, '#ffd096', (12 - i) * 0.052)
        }
      }
      if (shot) pulse(x, track, 29, elapsed / 170, '255,196,119')
      glow(x, y, shot ? 24 : 15, '255,165,79', 0.87)
      dot(x, y, compact ? 3.35 : 4.25, '#fff3cf')
    }

    if (shot && elapsed >= fall && !success) {
      const age = clamp((elapsed - fall) / 550)
      pulse(x, fuse, score >= 80 ? 34 : 24, age * 1.7, score >= 60 ? '255,137,91' : '186,157,180')
      if (score >= 60) scatter(x, fuse, 33, age * 1.24, score < 80 ? 20 : 34, false)
      glow(x - age * 5, fuse - age * 12, 7 + age * 9, '195,183,180', (1 - age) * (score < 60 ? 0.46 : 0.33))
      line(x, fuse + 7, center, fuse + 7, '#ffb77b', 2.25)
      ring(x, fuse + 7, 4.2, '#ffd3a2')
      dot(x, fuse + 7, 2, '#ffc28a')
      const direction = x < center ? '偏左' : '偏右'
      label(score + ' 分 · ' + direction, center, h * (compact ? 0.27 : 0.28), Math.min(w * 0.069, 27), '#fff0d6')
      label(score >= 80 ? '差一点，好运马上就到' : score >= 60 ? '火花擦过引线' : '火星落空了', center, h * (compact ? 0.32 : 0.33), compact ? 12 : 14, '#f1c998')
    } else if (successEnergy > 0) {
      pulse(center, fuse, perfect ? 79 : 54, (elapsed - fall) / 205, '255,203,121')
      scatter(center, fuse, perfect ? 56 : 37, successEnergy * 0.69, perfect ? 37 : 24, perfect)
      glow(center, fuse, perfect ? 58 : 33, '255,242,189', 0.77 * (1 - successEnergy * 0.38))
      label(perfect ? '完美点火' : '点燃！', center, fuse - Math.min(42, h * 0.1), compact ? 14 : 22, '#fff1bf', true)
    }

    const buttonText = !shot ? '点击落下' : elapsed < fall ? '火星下落中' : success ? '引线已点燃' : '点击重试'
    button(buttonText, buttonY)
  }

  // A completed successful finale is a stable screenshot. The clock still
  // advances independently; the next unchanged tap can immediately start again.
  function needsAnimation(now        ) {
    const shot = playing
    return !shot || shot.score < 90 || (shot.skippedAt === undefined && now - shot.at < (shot.score === 100 ? frogTime : heartTime))
  }

  return { bind, draw, tap, updateStats, needsAnimation }
}





















