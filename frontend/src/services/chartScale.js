// Axis helpers for small count charts: clean whole-number ticks and spaced date labels.

/** A top value and 4-5 evenly spaced whole-number ticks (0, 1, 2… or 0, 5, 10… or 0, 20, 40…). */
export function niceScale(maximum, target = 4) {
  const max = Math.max(1, Math.ceil(maximum))
  const rough = max / target
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(1, [1, 2, 5, 10].map(n => n * power).find(n => n >= rough))
  const top = Math.ceil(max / step) * step
  const ticks = []
  for (let tick = 0; tick <= top; tick += step) ticks.push(tick)
  return { top, step, ticks }
}

/** Label every n-th day so that at most `maxLabels` date labels show. */
export function tickEvery(count, maxLabels = 8) {
  return Math.max(1, Math.ceil(count / maxLabels))
}
