/** Ein Text, in dem gesucht wird: einmal in Wörtern, einmal ohne Lücken. */
export type Suchziel = { woerter: string; dicht: string }

/** "Größe" und "grosse", "i5-12400F" und "i5 12400F", "23,8" und "23.8" sollen dasselbe finden. */
const einfach = (text: string) =>
  text.toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/\p{M}/gu, '').replace(/(\d),(?=\d)/g, '$1.').replace(/(?<!\d)\.|\.(?!\d)|[^\p{L}\p{N}.]+/gu, ' ').trim()

export const suchwoerter = (anfrage: string) => einfach(anfrage).split(' ').filter(Boolean)

export function suchziel(text: string): Suchziel {
  const woerter = ` ${einfach(text)} `
  return { woerter, dicht: woerter.replaceAll(' ', '') }
}

/** `null`, wenn ein Wort fehlt. Sonst, wie viele Wörter genau so dastehen: "12400" steht in "i5 12400", in "i5 12400F" nur als Teil. */
export function treffer(woerter: string[], ziel: Suchziel): number | null {
  if (!woerter.every((w) => ziel.dicht.includes(w))) return null
  return woerter.filter((w) => ziel.woerter.includes(` ${w} `)).length
}
