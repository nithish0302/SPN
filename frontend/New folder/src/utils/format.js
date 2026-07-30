export const formatWeight = (kg) => {
  if (kg === null || kg === undefined) return '0g'
  const num = Number(kg)
  if (num < 1) {
    return `${Math.round(num * 1000)}g`
  }
  return `${num.toFixed(3)} KG`
}
