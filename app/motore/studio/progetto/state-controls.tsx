'use client'

import { useActionState } from 'react'
import { changeProjectState } from './actions'
import styles from './progetto.module.css'

// Controlli di stato del progetto. I bottoni mostrati dipendono dallo stato corrente.
// Un progetto attivo (non in pausa né archiviato) può essere messo in pausa o archiviato.
// Logica invariata; solo restyle coerente ai pattern bottone del rulebook.
export function StateControls({ projectId, state }: { projectId: string; state: string }) {
  const [result, action, pending] = useActionState(changeProjectState.bind(null, projectId), {} as { error?: string; ok?: boolean })
  const active = state !== 'paused' && state !== 'archived'
  return <form action={action} className={styles.stateControls}>
    {active && <>
      <button name="transition" value="pause" className={styles.btnSecondary} disabled={pending}>Metti in pausa</button>
      <button name="transition" value="archive" className={styles.btnSecondary} disabled={pending}>Archivia</button>
    </>}
    {state === 'paused' && <>
      <button name="transition" value="resume" className={styles.btnPrimary} disabled={pending}>Riprendi</button>
      <button name="transition" value="archive" className={styles.btnSecondary} disabled={pending}>Archivia</button>
    </>}
    {state === 'archived' && <button name="transition" value="reopen" className={styles.btnPrimary} disabled={pending}>Riapri</button>}
    {result.error && <span className={styles.error} role="alert">{result.error}</span>}
  </form>
}
