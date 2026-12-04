import { Link } from '@tanstack/react-router'
import { NAV_GROUPS, pageByKey, pagesInGroup } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { usePageIcon } from '@/design-system/theme/decor'
import { Divider } from '@/design-system/icons/ornaments'
import { PageHeader } from '../common/PageHeader'
import { GENERAL_TOPICS } from './content'

export function GuidePage() {
  const iconOf = usePageIcon()
  return (
    <>
      <PageHeader page={pageByKey('guia')!} />
      <div className="mx-auto grid max-w-[1240px] gap-6 px-4 pt-8 pb-48 tablet:px-8 tablet:pb-36 desktop:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          {GENERAL_TOPICS.map((t) => (
            <Card key={t.id}>
              <h2 id={t.id} className="mb-2 mt-0 text-2xl font-semibold">
                {t.title}
              </h2>
              {t.body.map((p, i) => (
                <p key={i} className="mb-2 max-w-[68ch] text-[0.9375rem]">
                  {p}
                </p>
              ))}
            </Card>
          ))}
        </div>
        <aside>
          <Card title="Páginas do VIDARI">
            {NAV_GROUPS.map((g) => (
              <div key={g.key} className="mb-3">
                <div className="mb-1 text-xs font-semibold text-ornament">{g.label}</div>
                <ul className="m-0 list-none p-0 text-sm">
                  {pagesInGroup(g.key).map((p) => (
                    <li key={p.key} className="flex items-center gap-2 py-1">
                      <Icon name={iconOf(p)} className="h-3.5 w-3.5 text-muted" />
                      <Link to={p.path} className="text-ink no-underline hover:underline">
                        {p.label}
                      </Link>
                      <span className="ml-auto text-xs text-muted">{p.stage === 'ready' ? 'pronta' : 'em construção'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <Divider className="mt-2" />
          </Card>
        </aside>
      </div>
    </>
  )
}
