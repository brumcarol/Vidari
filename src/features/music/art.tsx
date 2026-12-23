import type { Mix } from './mixes'

/** O símbolo de cada som de ambiente (23/12). Os dela usam o símbolo que ela escolheu. */
export const SOUND_ICONS: Record<string, string> = {
  chuva: 'umbrella', telhado: 'house', barraca: 'tent', chuva_janela: 'droplets', chuva_carro: 'car', tempestade: 'cloud-lightning', trovoes: 'zap', rio: 'waves', cachoeira: 'droplet',
  mar: 'waves', mar_calmo: 'sailboat', ondas_pedras: 'anchor', gaivotas: 'bird', praia_tropical: 'tree-palm', baleias: 'fish',
  floresta: 'trees', amanhecer: 'sunrise', mata_chuva: 'cloud-rain', vento: 'wind', vento_inverno: 'snowflake', cigarras: 'bug', abelhas: 'flower', patos: 'egg', fazenda: 'wheat', caverna: 'mountain', sapos: 'leaf', sinos: 'bell',
  noite: 'moon-star', mata_noite: 'tree-pine', sombria: 'ghost', coruja: 'eye', lobo: 'moon',
  fogueira: 'flame', caldeirao: 'cauldron', fosforo: 'flame', corvos: 'bird', vento_uivante: 'tornado', folhas: 'leaf', passos_folhas: 'footprints',
  tambores: 'drum', atabaque: 'drum', palmas: 'hand', maracas: 'music-4', berimbau: 'music-2', maracatu: 'party-popper',
  guizos: 'sparkles', pulseiras: 'circle-dot', isqueiro: 'flame', tacas: 'wine',
  tigela: 'soup', tigela_cristal: 'crystal', drone: 'audio-waveform', gongo: 'disc-3', sinos_templo: 'bell', sineta: 'bell', om: 'infinity', monges: 'mic-vocal', didgeridoo: 'audio-lines', kalimba: 'piano',
  lareira: 'flame', relogio: 'clock', gato: 'cat', chaleira: 'coffee', panela: 'cooking-pot', lavadora: 'washing-machine', ventilador: 'fan',
  cafe: 'coffee', restaurante: 'utensils', cantina: 'pizza', cozinha: 'chef-hat', fritura: 'egg-fried', bar: 'beer', feira: 'shopping-basket', hotel: 'bed-double',
  cidade: 'landmark', chuva_cidade: 'cloud-rain', transito: 'car', passos: 'footprints', fonte: 'droplets', parque: 'ferris-wheel', sinos_igreja: 'church', trem: 'train-front', metro: 'train-front', onibus: 'bus', aeroporto: 'plane',
  sala_aula: 'school', recreio: 'smile', corredor: 'door-open', sinal_escola: 'bell', giz: 'pen', biblioteca: 'library', escrita: 'pencil', teclado: 'keyboard', paginas: 'book-open', livros: 'library-big',
  branco: 'audio-waveform', rosa: 'audio-waveform', marrom: 'audio-waveform',
}

/* ---------- As cenas dos ambientes ---------- */

const rain = Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${i * 13} ${(i * 29) % 70}l-4 13`} stroke="#b9d0ec" strokeWidth="1.3" opacity=".6" />)
const stars = [24, 70, 118, 160, 300, 214, 180].map((x, i) => <circle key={x} cx={x} cy={14 + ((i * 17) % 38)} r="1.4" fill="#f3e9f6" opacity=".85" />)
const pines = (fill: string) => [30, 70, 120, 176, 226, 276].map((x, i) => <path key={x} d={`M${x} ${30 + (i % 3) * 9}l24 46h-14l18 34H${x - 28}l18-34h-14z`} fill={fill} opacity={0.65 + (i % 2) * 0.3} />)
const waves = (ys: number[], fill: string) => ys.map((y, i) => <path key={y} d={`M-10 ${y}q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0v80H-10z`} fill={fill} opacity={0.35 + i * 0.12} />)
const fire = (x: number, y: number) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0-44q22 22 13 40-6 11-13 13-8-2-13-13-8-18 13-40z" fill="#f3a07a" />
    <path d="M0-24q9 11 5 20-5 8-9 0-3-9 4-20z" fill="#fbe3d6" />
    <path d="M-24 12l48-9M-24 3l48 9" stroke="#2b1512" strokeWidth="6" strokeLinecap="round" />
  </g>
)
const drum = (x: number, y: number, s = 1) => (
  <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-20 0l6 48h28l6-48z" fill="#8a4a35" />
    <path d="M-20 2l12 44M20 2L8 46M-6 4l12 40" stroke="#e9cbb8" strokeWidth="1.6" />
    <ellipse rx="20" ry="7" fill="#f2e2d6" />
  </g>
)

/** Cada cena: as duas cores do fundo (de cima para baixo) e o desenho, com o assunto do lado direito. */
const SCENES: Record<string, [string, string, React.ReactNode]> = {
  cabana: ['#22344f', '#4a6a94', <><path d="M0 80Q60 50 110 74T220 64T320 78V120H0z" fill="#1a2a3f" /><path d="M196 62l32-24 32 24v34h-64z" fill="#2b2230" /><rect x="220" y="70" width="16" height="16" fill="#f3b48c" />{rain}</>],
  gato: ['#33285c', '#6a5596', <><circle cx="262" cy="30" r="17" fill="#efe6f4" /><path d="M0 92h320v28H0z" fill="#251c45" /><path d="M180 92q4-26 32-26 34 0 34 26zM178 74l-4-13 12 6 11-6-2 14q-9 9-17-1z" fill="#1a1333" /></>],
  fundo: ['#1d5564', '#3c94a0', <>{waves([52, 68, 84, 100], '#0f3d4b')}<path d="M214 58q28-22 58-4l14-10v24l-14-8q-30 18-58-2z" fill="#0c303b" /><circle cx="228" cy="56" r="2" fill="#d5eef0" /></>],
  lareira: ['#6d3026', '#b2583e', <><path d="M190 34h100v86H190z" fill="#3f1a16" /><path d="M206 52h68v68h-68z" fill="#1f0c0b" />{fire(240, 104)}</>],
  bosque: ['#234c3b', '#5a9474', <>{pines('#163528')}<g fill="#dff0e2"><circle cx="150" cy="40" r="2" /><circle cx="204" cy="26" r="2" /><circle cx="258" cy="48" r="2" /></g></>],
  trem: ['#33405c', '#7787a8', <><path d="M0 72h320v48H0z" fill="#212b40" /><path d="M120 46h200v42H128q-14-14-8-42z" fill="#8a3b4b" />{[146, 182, 218, 254, 290].map((x) => <rect key={x} x={x} y="54" width="22" height="15" rx="3" fill="#f6dfcd" />)}<path d="M0 94h320" stroke="#93a0bd" strokeWidth="3" /></>],
  vela: ['#3d2450', '#7f5298', <>{[206, 236, 264].map((x, i) => <g key={x}><rect x={x} y={66 - (i % 2) * 14} width="17" height="60" rx="3" fill="#eadff0" /><path d={`M${x + 8.5} ${42 - (i % 2) * 14}q8 10 0 19-8-9 0-19`} fill="#f4a98c" /></g>)}</>],
  cafe: ['#5b3b30', '#a47059', <><path d="M208 62h56v24q0 22-28 22t-28-22z" fill="#f2e4dc" /><path d="M264 68q20 0 16 14-4 12-18 10" stroke="#f2e4dc" strokeWidth="6" fill="none" /><path d="M224 52q-7-9 0-17t0-15M244 52q-7-9 0-17t0-15" stroke="#f2e4dc" strokeWidth="3" fill="none" opacity=".7" /></>],
  fogueira: ['#1f2440', '#4d4a78', <>{stars}{pines('#14182e')}{fire(238, 98)}</>],
  lua: ['#1c1f45', '#5b4d8a', <>{stars}<circle cx="250" cy="42" r="26" fill="#efe8f6" /><circle cx="242" cy="36" r="4" fill="#d6cbe6" /><circle cx="258" cy="50" r="6" fill="#d6cbe6" /><path d="M0 92Q70 66 150 88T320 80V120H0z" fill="#121430" /></>],
  praia: ['#5b9fb8', '#f0c4b0', <><circle cx="236" cy="46" r="18" fill="#fbe9e0" />{waves([72, 84], '#2f7d92')}<path d="M0 104Q90 92 180 102T320 98V120H0z" fill="#e3bfa8" /><path d="M286 104q-6-34 4-58M290 46q-24-12-34 6 18-8 34-6zM290 46q8-20 26-12-16 2-26 12zM290 46q20 2 22 20-8-14-22-20zM290 46q-20 6-18 22 6-14 18-22z" stroke="#2c5a4c" strokeWidth="2.5" fill="#2c5a4c" /></>],
  cachoeira: ['#2c5e5a', '#79b5a6', <><path d="M170 0h40v84h-40zM250 0h70v90h-70z" fill="#1c403c" /><path d="M206 0h48v92h-48z" fill="#e4f3f1" /><path d="M214 0v90M224 0v90M236 0v90M246 0v90" stroke="#a9d3cd" strokeWidth="2.5" />{waves([88, 100], '#2f7a76')}</>],
  cidade: ['#262b4d', '#6a5f92', <>{[[120, 58, 28], [152, 40, 30], [186, 64, 24], [214, 30, 34], [252, 52, 28], [284, 38, 36]].map(([x, y, w]) => <g key={x}><rect x={x} y={y} width={w} height="90" fill="#171a33" />{[0, 1, 2, 3].map((r) => <rect key={r} x={x! + 6 + (r % 2) * 9} y={y! + 8 + r * 12} width="6" height="6" fill="#f3c5a8" opacity=".9" />)}</g>)}</>],
  chuvacidade: ['#2c3552', '#66789c', <>{[[150, 40, 30], [186, 64, 24], [214, 30, 34], [252, 52, 28], [284, 38, 36]].map(([x, y, w]) => <rect key={x} x={x} y={y} width={w} height="90" fill="#1b2238" />)}<path d="M206 92a26 26 0 0 1 52 0z" fill="#b0506a" /><path d="M232 92v18q0 6-6 6" stroke="#f0dfe6" strokeWidth="3" fill="none" />{rain}</>],
  carro: ['#2a3a55', '#6884a8', <><path d="M0 96h320v24H0z" fill="#1b2538" /><path d="M176 92v-16l22-4 16-20h48l18 20 18 6v14z" fill="#a04a58" /><path d="M208 70l12-13h16v13zM242 57h16l12 13h-28z" fill="#dbe6f3" /><circle cx="204" cy="94" r="9" fill="#10141f" /><circle cx="274" cy="94" r="9" fill="#10141f" />{rain}</>],
  templo: ['#4a3a6b', '#a07fae', <><path d="M206 92q0 22 34 22t34-22z" fill="#d9a48a" /><ellipse cx="240" cy="92" rx="34" ry="7" fill="#f0cdb8" /><path d="M278 60l-22 28" stroke="#5a2f3a" strokeWidth="6" strokeLinecap="round" />{[46, 60, 74].map((r) => <path key={r} d={`M${240 - r} 76a${r} ${r * 0.8} 0 0 1 ${r * 2} 0`} stroke="#f3e6f3" strokeWidth="1.6" fill="none" opacity=".45" />)}</>],
  tambor: ['#6b2a26', '#c0664a', <>{drum(200, 64)}{drum(246, 46, 1.4)}{drum(294, 66, 0.95)}</>],
  rosa: ['#5a1530', '#b23a5c', <><path d="M214 40h36q2 30-18 32-20-2-18-32z" fill="#f4dbe2" /><path d="M217 50h30q-1 20-15 20t-15-20z" fill="#8f1f3f" /><path d="M232 72v32M218 106h28" stroke="#f4dbe2" strokeWidth="4" strokeLinecap="round" /><g fill="#e0526f"><circle cx="284" cy="58" r="13" /><circle cx="278" cy="52" r="8" fill="#c23253" /><circle cx="290" cy="60" r="7" fill="#f07d94" /></g><path d="M284 70q-4 24 4 46" stroke="#2f5a48" strokeWidth="4" fill="none" /></>],
  caldeirao: ['#2b2347', '#6b4c9a', <>{stars}<path d="M206 64q-10 44 34 46 44-2 34-46z" fill="#120e20" /><ellipse cx="240" cy="64" rx="36" ry="9" fill="#7cc79b" /><circle cx="226" cy="50" r="6" fill="#7cc79b" opacity=".8" /><circle cx="246" cy="38" r="8" fill="#7cc79b" opacity=".6" /><circle cx="262" cy="52" r="4" fill="#7cc79b" opacity=".8" /></>],
  mesa: ['#5a2a34', '#b0645a', <><path d="M0 98h320v22H0z" fill="#3a1820" /><ellipse cx="236" cy="92" rx="46" ry="10" fill="#f6ece6" /><ellipse cx="236" cy="90" rx="28" ry="6" fill="#d98a70" /><path d="M176 60v38M170 60v12q0 6 6 6t6-6V60M296 58q8 10 0 22v18" stroke="#f0dcd2" strokeWidth="3" fill="none" /><path d="M226 74q-6-8 0-15M244 74q-6-8 0-15" stroke="#f6ece6" strokeWidth="2.5" fill="none" opacity=".7" /></>],
  feira: ['#4f7f8c', '#dcb3a4', <><path d="M180 62h120v58H180z" fill="#7a4a3c" /><path d="M172 38h136l8 26H164z" fill="#f5ebe6" />{[172, 206, 240, 274].map((x) => <path key={x} d={`M${x} 38h17l1 26h-20z`} fill="#c2506a" />)}{[196, 218, 240, 262, 284].map((x, i) => <circle key={x} cx={x} cy="86" r="9" fill={['#c2506a', '#5a9474', '#e08a6a'][i % 3]} />)}</>],
  escola: ['#2f4f5e', '#7da0ac', <><rect x="180" y="24" width="118" height="66" rx="4" fill="#214236" stroke="#c59a80" strokeWidth="5" /><path d="M196 44h50M196 58h70M196 72h36" stroke="#e6efe9" strokeWidth="3" strokeLinecap="round" opacity=".85" /><path d="M0 104h320v16H0z" fill="#263f4b" /></>],
  aviao: ['#4a6fa0', '#c7d3e6', <><g fill="#fff" opacity=".55"><ellipse cx="180" cy="92" rx="50" ry="12" /><ellipse cx="280" cy="100" rx="56" ry="14" /></g><path d="M186 66l92-30q14-2 14 6-2 6-14 10l-26 8-30 34-10 2 14-30-26 8-8 12-7 1 1-21z" fill="#f4f6fb" /></>],
  fazenda: ['#6f9fb4', '#e9bfae', <><circle cx="176" cy="60" r="20" fill="#fbe6da" /><path d="M0 88Q90 66 180 84T320 76V120H0z" fill="#4d7d5c" /><path d="M228 60l28-22 28 22v36h-56z" fill="#a8473f" /><path d="M246 70h20v26h-20zM246 70l20 26M266 70l-20 26" stroke="#f3e2da" strokeWidth="2.5" fill="none" /></>],
  caverna: ['#2a3040', '#5f7488', <><path d="M150 0h170v120H150z" fill="#1a1f2c" /><path d="M176 120Q170 34 236 30t66 90z" fill="#6f9ab0" /><path d="M200 0l8 34 8-34M240 0l7 26 7-26M276 0l9 40 9-40" fill="#1a1f2c" /><ellipse cx="238" cy="110" rx="48" ry="7" fill="#cfe4ec" opacity=".6" /></>],
  leitura: ['#2c2150', '#6b4c9a', <>{stars}<path d="M262 22a17 17 0 1 0 18 23a14 14 0 0 1-18-23z" fill="#efe6f8" /><path d="M224 100Q196 82 160 90V60Q196 54 224 72Q252 54 288 60V90Q252 82 224 100Z" fill="#fffdfd" /><path d="M224 72V100" stroke="#6b4c9a" strokeWidth="2.4" /><path d="M174 70q22-2 38 6M174 79q22-2 38 6M274 70q-22-2-38 6M274 79q-22-2-38 6" stroke="#b9a6d6" strokeWidth="2" fill="none" /></>],
  livros: ['#38304f', '#7a6a9c', <><path d="M170 96h140v6H170z" fill="#1f1930" />{[['#c2506a', 14, 48], ['#5a9474', 18, 56], ['#d98a70', 12, 42], ['#8fb3c7', 20, 52], ['#a58ad0', 14, 60], ['#e7dcef', 16, 46]].map(([c, w, h], i) => <rect key={i} x={182 + i * 18} y={96 - Number(h)} width={Number(w)} height={Number(h)} rx="2" fill={String(c)} />)}<circle cx="300" cy="30" r="12" fill="#efe6f4" /></>],
}

const BY_ID: Record<string, string> = {
  acampamento: 'fogueira', estudo: 'livros', 'ler-noite': 'leitura', cabana: 'cabana', 'floresta-encantada': 'bosque', 'floresta-mistica': 'lua', bruxas: 'fogueira', 'lua-cheia': 'lua', pombagira: 'rosa', 'ritual-noite': 'vela', 'cidade-noite': 'cidade',
  trem: 'trem', gatinho: 'gato', cachoeira: 'cachoeira', meditar: 'templo', 'praia-manha': 'praia', 'praia-tropical': 'praia', 'fundo-mar': 'fundo', 'gira-umbanda': 'tambor', 'roda-capoeira': 'tambor', maracatu: 'tambor', 'pombagira-noite': 'rosa',
  caldeirao: 'caldeirao', samhain: 'fogueira', 'cabana-bruxa': 'lareira', templo: 'templo', 'banho-som': 'templo', 'escola-aula': 'escola', recreio: 'escola', restaurante: 'mesa', cantina: 'mesa', 'cozinha-casa': 'cafe', feira: 'feira',
  'cidade-chuva': 'chuvacidade', aeroporto: 'aviao', 'carro-chuva': 'carro', fazenda: 'fazenda', verao: 'praia', caverna: 'caverna',
}
/** Os ambientes dela: a cena vem do som que mais combina. */
const BY_SOUND: [string, RegExp][] = [
  ['gato', /^gato$/], ['trem', /^(trem|metro|onibus)$/], ['aviao', /^aeroporto$/], ['caldeirao', /^caldeirao$/], ['rosa', /^(guizos|pulseiras|tacas)$/], ['tambor', /^(tambores|atabaque|berimbau|maraca|maracatu|palmas)/], ['lareira', /^lareira$/], ['fogueira', /^fogueira$/],
  ['templo', /^(tigela|tigela_cristal|gongo|om|monges|drone|sinos_templo|sineta|didgeridoo|kalimba)$/], ['fundo', /^baleias$/], ['praia', /^(mar|gaivotas|ondas|praia)/], ['cachoeira', /^(cachoeira|rio)$/], ['caverna', /^caverna$/], ['cafe', /^(cafe|chaleira|hotel)$/],
  ['mesa', /^(restaurante|cantina|cozinha|bar|fritura|panela)$/], ['feira', /^(feira|parque)$/], ['livros', /^(biblioteca|livros|paginas|escrita|teclado)$/], ['escola', /^(sala_aula|recreio|corredor|sinal_escola|giz)$/], ['carro', /^chuva_carro$/], ['chuvacidade', /^chuva_cidade$/],
  ['cidade', /^(cidade|transito|passos|fonte|sinos_igreja)$/], ['cabana', /^(chuva|telhado|barraca|tempestade|trovoes)/], ['fazenda', /^(fazenda|amanhecer|patos|abelhas)$/], ['lua', /^(noite|mata_noite|sombria|coruja|lobo)$/], ['bosque', /./],
]

export function sceneOf(m: Pick<Mix, 'id' | 'sounds'>): string {
  if (BY_ID[m.id]) return BY_ID[m.id]!
  const keys = Object.keys(m.sounds)
  return BY_SOUND.find(([, re]) => keys.some((k) => re.test(k)))?.[0] ?? 'vela'
}

export function Scene({ name }: { name: string }) {
  const [a, b, art] = SCENES[name] ?? SCENES.vela!
  return (
    <span className="scene" style={{ background: `linear-gradient(180deg, ${a}, ${b})` }} aria-hidden>
      <svg viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid slice">
        {art}
      </svg>
    </span>
  )
}

/** A onda de uma frequência: mais apertada quanto mais aguda. */
export function Wave({ hz, beat }: { hz: number; beat?: number | null }) {
  const f = beat ? 1.5 + Math.log2(1 + beat) * 1.7 : 4 + Math.log2(Math.max(1, hz / 40)) * 2.6
  const pts = Array.from({ length: 161 }, (_, i) => `${i * 2} ${(30 + Math.sin(((i * 2) / 320) * Math.PI * 2 * f) * 21).toFixed(1)}`).join('L')
  return (
    <svg className="fq-wave" viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden>
      <path d={`M${pts}`} />
    </svg>
  )
}

/** As barrinhas de som do cartão que está tocando. */
export function Bars({ seed }: { seed: string }) {
  const s = [...seed].reduce((n, c) => n + c.charCodeAt(0), 0) % 7
  return (
    <svg className="so-eq" viewBox="0 0 72 30" preserveAspectRatio="none" aria-hidden>
      {Array.from({ length: 18 }, (_, i) => {
        const h = 5 + Math.abs(Math.sin(i * 1.7 * (s + 2)) * Math.cos(i * 0.6 + s)) * 24
        return <rect key={i} x={i * 4} y={15 - h / 2} width="2.2" height={h} rx="1.1" />
      })}
    </svg>
  )
}
