import type { Limb, Pose, Pt } from './figure'

/** As peças com que as poses são escritas e as poses que se repetem. */
export const P = (h: Pt, t: number, c: number, n: number, R: Limb, L?: Limb): Pose => ({ h, t, c, n, R, L })
export const s = (m: Pt, p: Pt, o: Omit<Limb, 'm' | 'p'> = {}): Limb => ({ m, p, ...o })

export const bench = (x: number, y: number, w: number) => `<rect class="eq" x="${x}" y="${y}" width="${w}" height="8" rx="4"/><path class="eql" d="M${x + 12} ${y + 8}V201M${x + w - 12} ${y + 8}V201"/>`
export const mont = P([150, 109], 0, -2, 0, s([152, 109], [150, 194]))
export const alto = P([150, 109], -3, -3, -4, s([160, -8], [150, 194]))
export const dobra = P([143, 111], 152, 8, 6, s([170, 192], [150, 194]))
export const prancha = P([152, 160], 72, -1, 2, s([213, 196], [70, 184], { f: 75 }))
export const mesa = P([118, 152], 84, 0, -10, s([176, 196], [78, 193], { f: 170 }))
export const costasChao = P([160, 187], -90, 0, 0, s([150, 193], [218, 194], { e: 1 }))
export const cao = P([152, 116], 126, -3, -2, s([231, 193], [92, 178], { f: 62 }))
export const cobra = P([146, 186], 52, -9, -34, s([196, 195], [62, 193], { f: 170 }))
export const ajoelhada = P([86, 169], 4, -1, 0, s([116, 160], [82, 193], { f: 170 }))
export const cintura = (x: number, y: number): Pt => [x - 1, y - 10]
