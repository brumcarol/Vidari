import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { LayoutDashboard, Image, Palette, ExternalLink, Pencil } from 'lucide-react'
import { Button } from '@/design-system/components'
import { enqueue } from '@/data/write-queue'
import { PALETTE_ROLE_LABELS, PANEL_STATUS_LABELS } from '@/domain/entities'
import { colorName } from '@/domain/visual'
import { dateShort, localDayOf } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { FavStar } from '../common/FavStar'
import { Photo } from '../explore/PhotoField'
import { ItemBadge, ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from '../item/ItemShell'
import { useInPeek } from '../item/peek'
import { LinksPanel } from '../links/LinksPanel'
import { styleByKey } from './content/styles'
import { PaletteStrip } from './parts'
import { PanelView } from './PanelView'
import { VISUAL_PATH } from './search'
import { useVisual } from './useVisual'

const COLOR = 'var(--v-pillar-beleza, #c0577e)'
type Back = () => void

function Missing({ kind, loading, back }: { kind: string; loading: boolean; back: Back }) {
  return (
    <ItemPage color={COLOR} label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Sistema.'} />
    </ItemPage>
  )
}

/** A paleta (22/12): tocar abre para ver; “Editar” abre o editor de paletas na Identidade Visual. */
export function PaletaPage({ id }: { id: string }) {
  const v = useVisual()
  const navigate = useNavigate()
  const peek = useInPeek()
  const back = useGoBack(() => navigate({ to: VISUAL_PATH, search: { parte: 'biblioteca', aba: 'paletas' } } as never))
  const p = v.palettes.find((x) => x.id === id && !x.deletedAt)
  if (!p) return <Missing kind="Paleta" loading={v.loading} back={back} />
  const edit = () => navigate({ to: VISUAL_PATH, search: { parte: 'biblioteca', aba: 'paletas', id: p.id } } as never)
  const main = p.colors.find((c) => c.role === 'principal') ?? p.colors[0]
  return (
    <ItemPage color={main?.hex ?? COLOR} label={`Paleta: ${p.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Identidade Visual · Paleta"
        title={p.name}
        subtitle={p.tags.join(', ') || undefined}
        media={<ItemBadge><Palette /></ItemBadge>}
        facts={[
          { k: 'Cores', v: String(p.colors.length) },
          { k: 'Principal', v: main ? (main.name ?? colorName(main.hex)) : '—' },
        ]}
        peekInfo={{
          extra: <PaletteStrip colors={p.colors.map((c) => c.hex)} className="vi-pal-strip vi-item-strip" />,
          facts: [
            { k: 'Cores', v: String(p.colors.length) },
            { k: 'Principal', v: main ? (main.name ?? colorName(main.hex)) : null },
            { k: 'Etiquetas', v: p.tags.join(', ') || null },
          ],
          text: p.notes,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={edit} data-edit>
              <Pencil /> Editar
            </Button>
            <FavStar on={p.favorite} label={p.name} onChange={(on) => enqueue('visual_palettes', 'update', p.id, { favorite: on, updatedAt: nowISO() })} />
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <Panel title="Cores" count={p.colors.length}>
              <ul className="vi-item-colors">
                {p.colors.map((c) => (
                  <li key={c.id}>
                    <i style={{ background: c.hex }} aria-hidden />
                    <span>
                      <b>{c.name ?? colorName(c.hex)}</b>
                      <small className="text-muted">
                        {c.hex.toUpperCase()} · {PALETTE_ROLE_LABELS[c.role]}
                        {c.note ? ` · ${c.note}` : ''}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          }
          side={
            <>
              <Panel title="Resumo">
                <Props
                  rows={[
                    { k: 'Etiquetas', v: p.tags.join(', ') || null },
                    { k: 'Observações', v: p.notes },
                  ]}
                />
              </Panel>
              <LinksPanel me={{ type: 'paleta', id: p.id }} name={`a paleta ${p.name}`} />
            </>
          }
        />
      )}
    </ItemPage>
  )
}

/** A referência do Arquivo (22/12): a imagem grande, as cores e de onde veio. “Editar” abre a ficha de sempre. */
export function RefPage({ id }: { id: string }) {
  const v = useVisual()
  const navigate = useNavigate()
  const peek = useInPeek()
  const back = useGoBack(() => navigate({ to: VISUAL_PATH, search: { parte: 'arquivo' } } as never))
  const r = v.refs.find((x) => x.id === id && !x.deletedAt)
  if (!r) return <Missing kind="Referência" loading={v.loading} back={back} />
  const edit = () => navigate({ to: VISUAL_PATH, search: { parte: 'arquivo', id: r.id } } as never)
  const cats = r.categoryIds.map((c) => v.categories.find((x) => x.id === c)?.name).filter(Boolean).join(', ')
  const styles = r.styleKeys.map((k) => styleByKey(k)?.name ?? k).join(', ')
  return (
    <ItemPage color={r.colors[0] ?? COLOR} label={`Referência: ${r.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Identidade Visual · Referência"
        title={r.title}
        subtitle={cats || undefined}
        media={r.image ? <Photo src={r.image} alt="" className="vi-item-img" /> : <ItemBadge><Image /></ItemBadge>}
        facts={[
          { k: 'Data', v: r.date ? dateShort(r.date) : '—' },
          { k: 'Estilos', v: styles || '—' },
        ]}
        peekInfo={{
          caps: r.colors.length ? <PaletteStrip colors={r.colors} className="vi-item-strip is-small" /> : undefined,
          facts: [
            { k: 'Categorias', v: cats || null },
            { k: 'Estilos', v: styles || null },
            { k: 'Etiquetas', v: r.tags.join(', ') || null },
            { k: 'Data', v: r.date ? dateShort(r.date) : null },
          ],
          text: r.description,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={edit} data-edit>
              <Pencil /> Editar
            </Button>
            {r.sourceUrl && (
              <a className="btn btn-secondary btn-sm" href={r.sourceUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink /> Fonte
              </a>
            )}
            <FavStar on={r.favorite} label={r.title} onChange={(on) => enqueue('visual_refs', 'update', r.id, { favorite: on, updatedAt: nowISO() })} />
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <>
              {r.image && (
                <Panel title="Imagem">
                  <Photo src={r.image} alt={r.title} className="vi-item-bigimg" />
                </Panel>
              )}
              {r.description && (
                <Panel title="Descrição">
                  <p className="m-0 whitespace-pre-wrap text-sm">{r.description}</p>
                </Panel>
              )}
            </>
          }
          side={
            <>
              <Panel title="Resumo">
                <Props
                  rows={[
                    { k: 'Categorias', v: cats || null },
                    { k: 'Estilos', v: styles || null },
                    { k: 'Etiquetas', v: r.tags.join(', ') || null },
                    { k: 'Cores', v: r.colors.length ? <PaletteStrip colors={r.colors} className="vi-item-strip is-small" /> : null },
                    { k: 'Data', v: r.date ? dateShort(r.date) : null },
                  ]}
                />
              </Panel>
              <LinksPanel me={{ type: 'referencia', id: r.id }} name={`a referência ${r.title}`} />
            </>
          }
        />
      )}
    </ItemPage>
  )
}

/** O painel de inspiração (22/12): o painel montado, o status e as ligações. “Editar” abre o editor de painéis. */
export function PainelPage({ id }: { id: string }) {
  const v = useVisual()
  const navigate = useNavigate()
  const peek = useInPeek()
  const back = useGoBack(() => navigate({ to: VISUAL_PATH, search: { parte: 'paineis' } } as never))
  const refMap = useMemo(() => new Map(v.refs.map((r) => [r.id, r])), [v.refs])
  const lookMap = useMemo(() => new Map(v.looks.map((l) => [l.id, l])), [v.looks])
  const p = v.panels.find((x) => x.id === id && !x.deletedAt)
  if (!p) return <Missing kind="Painel" loading={v.loading} back={back} />
  const edit = () => navigate({ to: VISUAL_PATH, search: { parte: 'paineis', id: p.id } } as never)
  return (
    <ItemPage color={COLOR} label={`Painel: ${p.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind="Identidade Visual · Painel"
        title={p.name}
        subtitle={PANEL_STATUS_LABELS[p.status]}
        media={<ItemBadge><LayoutDashboard /></ItemBadge>}
        facts={[
          { k: 'Status', v: PANEL_STATUS_LABELS[p.status] },
          { k: 'Elementos', v: String(p.elements.length) },
          { k: 'Editado', v: dateShort(localDayOf(p.updatedAt)) },
        ]}
        peekInfo={{
          extra: <PanelView panel={p} refs={refMap} looks={lookMap} className="vi-item-panel" />,
          facts: [
            { k: 'Status', v: PANEL_STATUS_LABELS[p.status] },
            { k: 'Elementos', v: String(p.elements.length) },
            { k: 'Etiquetas', v: p.tags.join(', ') || null },
          ],
          text: p.description,
        }}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={edit} data-edit>
              <Pencil /> Editar
            </Button>
            <FavStar on={p.favorite} label={p.name} onChange={(on) => enqueue('visual_panels', 'update', p.id, { favorite: on, updatedAt: nowISO() })} />
          </>
        }
      />
      {!peek && (
        <ItemBody
          main={
            <Panel title="O painel">
              <PanelView panel={p} refs={refMap} looks={lookMap} className="vi-item-panel" />
            </Panel>
          }
          side={
            <>
              <Panel title="Resumo">
                <Props
                  rows={[
                    { k: 'Status', v: PANEL_STATUS_LABELS[p.status] },
                    { k: 'Etiquetas', v: p.tags.join(', ') || null },
                    { k: 'Descrição', v: p.description },
                  ]}
                />
              </Panel>
              <LinksPanel me={{ type: 'painel', id: p.id }} name={`o painel ${p.name}`} />
            </>
          }
        />
      )}
    </ItemPage>
  )
}
