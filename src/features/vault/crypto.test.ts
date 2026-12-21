import { describe, expect, it } from 'vitest'
import { createVault, formatRecovery, openJSON, parseRecovery, recover, sealJSON, strongPassword, unlock, unlockSecrets } from './crypto'

describe('Cofre: criptografia', () => {
  it('cria, abre com a senha certa, recusa a errada e não guarda nada legível', async () => {
    const { record, recovery, keys } = await createVault('minha senha boa')
    expect(JSON.stringify(record)).not.toContain('minha senha boa')
    expect(await unlock(record, 'senha errada')).toBeNull()
    const k = await unlock(record, 'minha senha boa')
    expect(k).not.toBeNull()
    const s = await sealJSON(keys.data, { login: 'eu@exemplo.com' }, 'item:1:meta')
    expect(s.ct).not.toContain('exemplo')
    expect(await openJSON(k!.data, s, 'item:1:meta')).toEqual({ login: 'eu@exemplo.com' })
    // amarrado ao lugar: não abre em outra linha
    await expect(openJSON(k!.data, s, 'item:2:meta')).rejects.toBeTruthy()
    // a chave de senhas é outra: a de dados não abre uma senha
    const sk = await unlockSecrets(record, 'minha senha boa')
    const pw = await sealJSON(sk!, 'S3nh4!', 'item:1:secret')
    await expect(openJSON(k!.data, pw, 'item:1:secret')).rejects.toBeTruthy()
    expect(await openJSON(sk!, pw, 'item:1:secret')).toBe('S3nh4!')
    // recuperação: troca a senha e continua abrindo os mesmos dados
    expect(await recover(record, 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG-HHHH', 'nova')).toBeNull()
    const r = await recover(record, recovery.toLowerCase(), 'senha nova')
    expect(r).not.toBeNull()
    expect(await unlock(r!.record, 'minha senha boa')).toBeNull()
    const k2 = await unlock(r!.record, 'senha nova')
    expect(await openJSON(k2!.data, s, 'item:1:meta')).toEqual({ login: 'eu@exemplo.com' })
    const sk2 = await unlockSecrets(r!.record, 'senha nova')
    expect(await openJSON(sk2!, pw, 'item:1:secret')).toBe('S3nh4!')
  }, 30000)

  it('chave de recuperação vai e volta e a senha gerada é forte', () => {
    const b = crypto.getRandomValues(new Uint8Array(20))
    const code = formatRecovery(b)
    expect(code).toMatch(/^([A-Z2-9]{4}-){7}[A-Z2-9]{4}$/)
    expect(parseRecovery(code)).toEqual(b)
    const p = strongPassword()
    expect(p).toHaveLength(20)
    expect(strongPassword()).not.toBe(p)
  })
})
