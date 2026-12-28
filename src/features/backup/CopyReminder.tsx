import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getAdapter } from '@/data'
import { supabase } from '@/data/supabase-client'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { COPY_PREFS, copyDue, reminderId, type CopyPrefs } from './state'

/** Uma vez por mês, “Baixar a cópia de segurança” aparece nas Pendências (28/12). */
export default function CopyReminder() {
  const { value, loading } = usePreference<CopyPrefs>('copia', COPY_PREFS)
  const qc = useQueryClient()
  const today = todayISO()
  const due = !loading && !!supabase && copyDue({ ...COPY_PREFS, ...value }, today)
  useEffect(() => {
    if (!due) return
    void (async () => {
      const user = (await supabase!.auth.getSession()).data.session?.user.id
      if (!user) return
      const id = await reminderId(user, today.slice(0, 7))
      await getAdapter().insertMissing('tasks', [{ id, title: 'Baixar a cópia de segurança', notes: 'Em Configurações, no cartão “Cópia de segurança”. Leva um minuto.', area: 'pendencias', status: 'pendente', dueDate: today, position: Date.now() }])
      void qc.invalidateQueries({ queryKey: ['tasks'] })
    })().catch(() => {})
  }, [due, today, qc])
  return null
}
