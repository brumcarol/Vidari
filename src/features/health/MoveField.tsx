import { isComposed, movementById, MOVEMENTS, movementOf, similarMovements } from '@/domain/movement/library'
import { BASE_IDS, groupModality } from '@/domain/modalities'
import { MoveStage, MoveStill, MuscleLine } from './MoveStage'

/** No cadastro do exercício: o movimento reconhecido pelo nome já aparece; se não reconhecer, os parecidos para tocar. '' = automático, 'nenhum' = sem animação. */
export function MoveField({ name, region, modality, value, onChange }: { name: string; region: string; modality: string; value: string; onChange: (v: string) => void }) {
  const m = movementOf({ name, movement: value || null, region, modality })
  if (!name.trim() && !value) return null
  return (
    <section className="mv-field" aria-label="Movimento">
      <span className="field-label">Movimento</span>
      {m ? (
        <>
          <MoveStage m={m} />
          <MuscleLine m={m} />
          <small>{isComposed(m) ? `Animação criada para este exercício, com o gesto de “${movementById(m.id.slice(5))?.name}”. Se não for assim, escolha outro gesto aqui embaixo.` : value ? `Usando “${m.name}”.` : `Reconhecido pelo nome: “${m.name}”.`}{isComposed(m) ? '' : ' O passo a passo já vem junto; escreva o seu só se quiser trocar.'}</small>
        </>
      ) : value === 'nenhum' ? (
        <small>Sem animação.</small>
      ) : (
        <>
          <small>Não reconheci esse nome. Algum destes é parecido?</small>
          <span className="mv-like">
            {similarMovements(region, modality)
              .slice(0, 6)
              .map((x) => (
                <button key={x.id} type="button" onClick={() => onChange(x.id)}>
                  <MoveStill m={x} />
                  {x.name}
                </button>
              ))}
          </span>
        </>
      )}
      <select className="input" aria-label="Escolher o movimento" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Reconhecer pelo nome</option>
        <option value="nenhum">Sem animação</option>
        {BASE_IDS.map((g) => (
          <optgroup key={g} label={g}>
            {MOVEMENTS.filter((x) => groupModality(x) === g).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </section>
  )
}
