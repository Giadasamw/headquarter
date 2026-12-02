'use client'

import { useActionState, useState } from 'react'
import { addArtifact } from './actions'
import styles from '../studio.module.css'

// Form per aggiungere un artefatto (testo o link) a una fase. Dopo il successo
// l'azione fa revalidate e il server rirende la pagina con la nuova versione.
export function AddArtifact({ projectId, phase }: { projectId: string; phase: string }) {
  const [type, setType] = useState<'testo' | 'link'>('testo')
  const [state, action, pending] = useActionState(addArtifact.bind(null, projectId), {} as { error?: string; ok?: boolean })
  return <form action={action} className={styles.addForm}>
    <input type="hidden" name="phase" value={phase} />
    <div className={styles.addRow}>
      <label>Tipo
        <select name="type" value={type} onChange={event => setType(event.target.value === 'link' ? 'link' : 'testo')} disabled={pending}>
          <option value="testo">Testo</option>
          <option value="link">Link</option>
        </select>
      </label>
      <label>Tipo di artefatto
        <input name="kind" placeholder="es. diagnosi, moodboard, nota" maxLength={80} disabled={pending} />
      </label>
    </div>
    <label>Titolo (facoltativo)
      <input name="title" maxLength={200} disabled={pending} />
    </label>
    {type === 'testo'
      ? <label>Contenuto<textarea name="body" rows={3} maxLength={20000} disabled={pending} /></label>
      : <label>Link<input name="url" type="url" placeholder="https://…" maxLength={2000} disabled={pending} /></label>}
    <div className={styles.addActions}>
      <button className={styles.addButton} disabled={pending}>{pending ? 'Salvataggio…' : 'Aggiungi artefatto'}</button>
      {state.error && <span className={styles.addError} role="alert">{state.error}</span>}
      {state.ok && <span className={styles.addOk} role="status">Artefatto aggiunto.</span>}
    </div>
  </form>
}
