/** As cores das folhas, dos bilhetes, dos livros e dos temas: cada coisa fica sempre com a mesma. */
export const TONES = ['#6b4c9a', '#3f6fa8', '#2f6b57', '#a8446c', '#8a5140']
export const toneAt = (i: number) => TONES[i % TONES.length]!
export const toneOf = (id: string) => toneAt([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7))
