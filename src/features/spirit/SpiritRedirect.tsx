import { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { nodeRoute, recordRoute } from '@/domain/spirit'
import { useSpirit } from './data'
import { Loading } from './ui'

/** De qualquer lugar do app (calendário, ligações, Lixeira) para o registro original. */
export function SpiritRedirect({ id }: { id: string }) {
  const data = useSpirit()
  const navigate = useNavigate()
  const node = data.byId.get(id)
  const rec = data.records.find((r) => r.id === id)
  useEffect(() => {
    const to = node ? nodeRoute(node) : rec ? recordRoute(rec, data.byId) : null
    if (to) void navigate({ ...to, replace: true } as never)
  }, [node, rec, data.byId, navigate])
  if (data.loading || node || rec) return <Loading data={data} />
  return <p className="item-empty">Este registro foi excluído. Se foi há menos de 30 dias, ele está na Lixeira.</p>
}
