export function riskLevel(level, label) {
  const value = String(level || label || '').toLowerCase()
  for (const risk of ['high', 'medium', 'low']) if (value.includes(risk)) return risk
  return ['ok', 'looks ok', 'looks okay', 'no scored issues'].includes(value) ? 'ok' : 'unknown'
}
export function riskColors(level, label) {
  const risk = riskLevel(level, label)
  return {
    text: `var(--risk-${risk}-ink)`,
    bg: `var(--risk-${risk}-soft)`,
    border: `var(--risk-${risk}-edge)`,
    left: `var(--risk-${risk}-ink)`,
  }
}
