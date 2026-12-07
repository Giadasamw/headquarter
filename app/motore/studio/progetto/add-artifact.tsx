'use client'

import { useActionState, useState } from 'react'
import { addArtifact, addMockArtifact } from './actions'
import styles from './progetto.module.css'

// Form per aggiungere un artefatto (testo o link) a una fase. Vive dentro un
// disclosure CHIUSO di default: il modulo appare solo al click, così la fase
// attuale resta pulita. Dopo il successo l'azione fa revalidate e il server
// rirende la pagina con la nuova versione.
// Nota dati: i nomi dei campi (type, kind) e i contratti restano invariati;
// cambiano solo le etichette visibili ("Formato", "Etichetta").
export function AddArtifact({ projectId, phase }: { projectId: string; phase: string }) {
  const [type, setType] = useState<'testo' | 'link'>('testo')
  const [state, action, pending] = useActionState(addArtifact.bind(null, projectId), {} as { error?: string; ok?: boolean })
  const [mockState, mockAction, mockPending] = useActionState(addMockArtifact.bind(null, projectId), {} as { error?: string; ok?: boolean })
  return <details className={styles.disclosure}>
    <summary className={styles.disclosureSummary}>+ Aggiungi artefatto</summary>
    <form action={action} className={styles.form}>
      <input type="hidden" name="phase" value={phase} />
      <div className={styles.formRow}>
        <label className={styles.field}>Formato
          <select name="type" value={type} onChange={event => setType(event.target.value === 'link' ? 'link' : 'testo')} disabled={pending}>
            <option value="testo">Testo</option>
            <option value="link">Link</option>
          </select>
        </label>
        <label className={styles.field}>Etichetta
          <input name="kind" placeholder="es. diagnosi, moodboard, nota" maxLength={80} disabled={pending} />
        </label>
      </div>
      <label className={styles.field}>Titolo (facoltativo)
        <input name="title" maxLength={200} disabled={pending} />
      </label>
      {type === 'testo'
        ? <label className={styles.field}>Contenuto<textarea name="body" rows={3} maxLength={20000} disabled={pending} /></label>
        : <label className={styles.field}>Link<input name="url" type="url" placeholder="https://…" maxLength={2000} disabled={pending} /></label>}
      <div className={styles.actions}>
        <button className={styles.btnPrimary} disabled={pending}>{pending ? 'Salvataggio…' : 'Aggiungi artefatto'}</button>
        {state.error && <span className={styles.error} role="alert">{state.error}</span>}
        {state.ok && <span className={styles.ok} role="status">Artefatto aggiunto.</span>}
      </div>
    </form>
    <form action={mockAction} className={styles.mockForm}>
      <input type="hidden" name="phase" value={phase} />
      <p className={styles.mockHint}>Oppure inserisci un artefatto di esempio, già etichettato SIMULATO, per provare il ciclo.</p>
      <div className={styles.actions}>
        <button className={styles.btnSecondary} disabled={mockPending}>{mockPending ? 'Inserimento…' : 'Inserisci esempio (SIMULATO)'}</button>
        {mockState.error && <span className={styles.error} role="alert">{mockState.error}</span>}
        {mockState.ok && <span className={styles.ok} role="status">Esempio inserito.</span>}
      </div>
    </form>
  </details>
}
