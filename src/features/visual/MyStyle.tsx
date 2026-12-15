import { useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { TraitSide, VisualTrait } from '@/domain/entities'
import { fold } from '@/domain/visual'
import { Photo } from '../explore/PhotoField'
import { TOPICS, topicLabel, type Topic } from './content/traits'
import { Empty, HypothesisCard, RefPicker, SubTabs, useVisualNav, VHead } from './parts'
import { styleItems, useHypotheses, useVisualActions, type Visual } from './useVisual'

type Tab = 'perfil' | 'atual' | 'desejado' | 'comparar'
const SIDE_TOPICS: Topic[] = ['cores', 'pecas', 'silhueta', 'formas', 'texturas', 'estampas', 'acessorios', 'maquiagem', 'cabelo', 'ambientes', 'sensacoes', 'palavras']

export function MyStylePart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const tab: Tab = (['perfil', 'atual', 'desejado', 'comparar'] as const).find((t) => t === nav.aba) ?? 'perfil'
  const hyps = useHypotheses(v)
  const count = (side: TraitSide) => v.traits.filter((t) => t.side === side && t.status === 'aceita').length
  return (
    <div className="flex flex-col gap-4">
      <VHead title="Meu estilo" text="O perfil reúne o que você aceitou e escreveu. Atual e desejado são independentes: comparar não quer dizer que o atual é pior." />
      <SubTabs
        label="Partes de Meu estilo"
        value={tab}
        onChange={(t) => nav.setSub({ aba: t })}
        options={[
          { value: 'perfil', label: 'Perfil', n: count('perfil') + hyps.length },
          { value: 'atual', label: 'Estilo atual', n: count('atual') },
          { value: 'desejado', label: 'Estilo desejado', n: count('desejado') },
          { value: 'comparar', label: 'Atual × desejado' },
        ]}
      />
      {tab === 'perfil' && <Profile v={v} />}
      {(tab === 'atual' || tab === 'desejado') && <SideEditor key={tab} side={tab} v={v} />}
      {tab === 'comparar' && <CompareSides v={v} />}
    </div>
  )
}

function Profile({ v }: { v: Visual }) {
  const hyps = useHypotheses(v)
  const act = useVisualActions()
  const nav = useVisualNav()
  const accepted = v.traits.filter((t) => t.side === 'perfil' && t.status === 'aceita')
  const refused = v.traits.filter((t) => t.side === 'perfil' && t.status === 'recusada')
  const liked = styleItems(v.library).filter((s) => s.entry?.mark === 'gostei')
  const exploring = styleItems(v.library).filter((s) => s.entry?.mark === 'explorar')
  return (
    <div className="vi-grid-2">
      <div className="flex flex-col gap-4">
        <section className="vi-card">
          <VHead title="Perfil da minha identidade visual" text="Edite qualquer frase. Nada aqui define você numa caixa só." level={3} />
          {accepted.length ? <TraitGroups traits={accepted} /> : <Empty>Ainda vazio. Aceite hipóteses ao lado ou escreva do seu jeito aqui embaixo.</Empty>}
          <AddTrait side="perfil" />
        </section>
        <section className="vi-card">
          <h3 className="vi-h3">Estilos que me atraem</h3>
          {liked.length || exploring.length ? (
            <div className="flex flex-wrap gap-1.5">
              {liked.map((s) => (
                <button key={s.key} type="button" className="chip vi-chip-like" onClick={() => nav.go('biblioteca', { aba: 'estilos', id: s.key })}>
                  ♥ {s.name}
                </button>
              ))}
              {exploring.map((s) => (
                <button key={s.key} type="button" className="chip" onClick={() => nav.go('biblioteca', { aba: 'estilos', id: s.key })}>
                  ✦ {s.name}
                </button>
              ))}
            </div>
          ) : (
            <Empty>Marque “Gostei” ou “Quero explorar” nos estilos da Biblioteca. Pode ser mais de um.</Empty>
          )}
        </section>
      </div>
      <div className="flex flex-col gap-4">
        <section className="vi-card">
          <VHead title="Sugestões para você decidir" text="Vêm das suas respostas na Jornada, nos testes e nas marcações da Biblioteca." level={3} />
          {hyps.length ? (
            hyps.map((h) => <HypothesisCard key={h.key} text={h.text} why={`${topicLabel(h.topic)} · apareceu em ${h.sources} respostas`} onAccept={(t) => act.answerHypothesis(h, 'aceita', t)} onReject={() => act.answerHypothesis(h, 'recusada')} />)
          ) : (
            <Empty>Sem sugestões novas agora. Elas aparecem conforme você responde a Jornada e os testes do Laboratório.</Empty>
          )}
        </section>
        {refused.length > 0 && (
          <details className="vi-card">
            <summary className="font-semibold">Recusadas ({refused.length})</summary>
            <ul className="vi-list">
              {refused.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <span className="flex-1">{t.text}</span>
                  <Button size="sm" variant="ghost" onClick={() => act.removeTrait(t)}>
                    Voltar a considerar
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  )
}

function TraitGroups({ traits, compact }: { traits: VisualTrait[]; compact?: boolean }) {
  const topics = [...new Set(traits.map((t) => t.topic))].sort((a, b) => TOPICS.indexOf(a as Topic) - TOPICS.indexOf(b as Topic))
  return (
    <div className="vi-traits">
      {topics.map((topic) => (
        <section key={topic}>
          <h4 className="vi-h4">{topicLabel(topic)}</h4>
          <ul>
            {traits
              .filter((t) => t.topic === topic)
              .map((t) => (
                <TraitRow key={t.id} t={t} compact={compact} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function TraitRow({ t, compact }: { t: VisualTrait; compact?: boolean }) {
  const act = useVisualActions()
  return (
    <li className="vi-trait">
      {t.image && <Photo src={t.image} alt="" className="vi-trait-img" />}
      {compact ? (
        <span className="flex-1">{t.text}</span>
      ) : (
        <textarea className="vi-trait-text" aria-label="Editar" defaultValue={t.text} rows={1} maxLength={2000} onBlur={(e) => e.target.value.trim() && e.target.value !== t.text && act.updateTrait(t.id, { text: e.target.value.trim() })} />
      )}
      {!compact && (
        <button type="button" className="icon-btn" aria-label={`Excluir: ${t.text}`} onClick={() => act.removeTrait(t)}>
          <Trash2 aria-hidden />
        </button>
      )}
    </li>
  )
}

function AddTrait({ side, topic: fixed, v }: { side: TraitSide; topic?: string; v?: Visual }) {
  const act = useVisualActions()
  const [topic, setTopic] = useState<string>(fixed ?? 'palavras')
  const [text, setText] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const add = () => {
    if (!text.trim()) return
    act.addTrait({ side, topic, text: text.trim(), image })
    setText('')
    setImage(null)
  }
  return (
    <div className="vi-add-trait">
      {!fixed && (
        <select className="input input-sm" aria-label="Tema" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {topicLabel(t)}
            </option>
          ))}
        </select>
      )}
      <input className="input input-sm flex-1" aria-label={fixed ? `Adicionar em ${topicLabel(fixed)}` : 'Escreva uma frase'} placeholder={fixed ? '+ escreva e Enter' : 'Escreva com as suas palavras'} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      {v && (
        <>
          <button type="button" className="icon-btn" aria-label="Ligar uma imagem do Arquivo" onClick={() => setPicking(true)}>
            {image ? <Photo src={image} alt="" className="vi-trait-img" /> : <ImagePlus aria-hidden />}
          </button>
          <RefPicker open={picking} onOpenChange={setPicking} refs={v.refs} onPick={(ids) => setImage(v.refs.find((r) => r.id === ids[0])?.image ?? null)} />
        </>
      )}
      <Button size="sm" variant="secondary" disabled={!text.trim()} onClick={add}>
        Adicionar
      </Button>
    </div>
  )
}

function SideEditor({ side, v }: { side: 'atual' | 'desejado'; v: Visual }) {
  const traits = v.traits.filter((t) => t.side === side && t.status === 'aceita')
  return (
    <div className="flex flex-col gap-3">
      <p className="vi-lead">{side === 'atual' ? 'Como você se veste e vive hoje, sem julgamento: o que usa de verdade, o que tem no armário, como é a sua casa.' : 'Para onde você quer ir: o que deseja experimentar, sentir e mostrar. Pode ser perto ou longe do atual.'}</p>
      <div className="vi-side-grid">
        {SIDE_TOPICS.map((topic) => {
          const list = traits.filter((t) => t.topic === topic)
          return (
            <section key={topic} className="vi-card vi-side-card">
              <h3 className="vi-h4">{topicLabel(topic)}</h3>
              {list.length > 0 && (
                <ul className="vi-traits-flat">
                  {list.map((t) => (
                    <TraitRow key={t.id} t={t} />
                  ))}
                </ul>
              )}
              <AddTrait side={side} topic={topic} v={v} />
            </section>
          )
        })}
      </div>
    </div>
  )
}

function CompareSides({ v }: { v: Visual }) {
  const a = v.traits.filter((t) => t.side === 'atual' && t.status === 'aceita')
  const d = v.traits.filter((t) => t.side === 'desejado' && t.status === 'aceita')
  if (!a.length && !d.length) return <Empty>Preencha o estilo atual e o desejado para ver os dois lado a lado.</Empty>
  const same = (t: VisualTrait, other: VisualTrait[]) => other.some((o) => o.topic === t.topic && fold(o.text) === fold(t.text))
  const topics = SIDE_TOPICS.filter((tp) => a.some((t) => t.topic === tp) || d.some((t) => t.topic === tp))
  const common = a.filter((t) => same(t, d)).length
  return (
    <div className="flex flex-col gap-3">
      <p className="vi-note">O atual é de onde você parte e tem valor. As diferenças mostram o caminho que você quer explorar, não um defeito. {common ? `${common} ${common === 1 ? 'item aparece' : 'itens aparecem'} nos dois.` : ''}</p>
      <div className="vi-compare">
        <div className="vi-compare-head">
          <span />
          <b>Atual</b>
          <b>Desejado</b>
        </div>
        {topics.map((tp) => (
          <div key={tp} className="vi-compare-row">
            <span className="vi-h4">{topicLabel(tp)}</span>
            {[a, d].map((list, i) => (
              <ul key={i}>
                {list
                  .filter((t) => t.topic === tp)
                  .map((t) => (
                    <li key={t.id} className={same(t, i === 0 ? d : a) ? 'is-common' : undefined}>
                      {t.text}
                    </li>
                  ))}
              </ul>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
