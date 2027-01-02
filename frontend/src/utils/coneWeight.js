export function netConeWeight(gross, cones, type) {
  const weight = Number(gross)
  const count = Number(cones)
  if (!Number.isFinite(weight) || !Number.isInteger(count) || count < 0) return 0
  return Math.max(0, weight - count * (type === 'small' ? 0.030 : 0.050))
}
