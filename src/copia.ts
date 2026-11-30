import { entries, markBackup, settings } from './db'
import { buildBackup } from './lib/backup'
import { todayKey } from './lib/calc'
import { downloadText, shareTextFile } from './lib/download'
import { toast } from './lib/toast'

/** Manda la copia por el menú de compartir (Drive, correo…); si no se puede, la descarga. */
export async function shareBackup(): Promise<void> {
  const b = buildBackup(entries.value, settings.value)
  const text = JSON.stringify(b, null, 1)
  const name = `diario-peso-${todayKey()}.json`
  try {
    const res = await shareTextFile(name, text)
    if (res === 'cancelled') return
    if (res === 'unsupported') {
      downloadText(name, text, 'application/json')
      toast('Este navegador no deja compartir archivos: copia descargada')
    } else {
      toast(`Copia enviada (${b.entries.length} pesos)`)
    }
    await markBackup(b.exportedAt)
  } catch (e) {
    toast(`No se ha podido compartir: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export const BACKUP_EVERY_DAYS = 14

/** Días desde la última copia; null si nunca se ha hecho. */
export function daysSinceBackup(iso: string | null, now = new Date()): number | null {
  if (!iso) return null
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000)
}
