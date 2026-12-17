function parse(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #rrggbb colors. */
export function contrastRatio(fgHex: string, bgHex: string): number {
  const a = luminance(fgHex)
  const b = luminance(bgHex)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** The opaque color you see when `fgHex` at `alpha` is laid over `bgHex`. */
export function compositeOver(fgHex: string, alpha: number, bgHex: string): string {
  const f = parse(fgHex)
  const b = parse(bgHex)
  const out = f.map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)))
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('')
}
