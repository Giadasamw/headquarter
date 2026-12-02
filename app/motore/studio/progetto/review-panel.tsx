'use client'

import { useActionState } from 'react'
import { approveAndContinue, requestChanges } from './actions'
import styles from '../studio.module.css'

type ReviewState = { error?: string; ok?: boolean; message?: string }

// Pannello di revisione sulla fase attuale: approva (feedback facoltativo) o richiedi
// modifiche (feedback obbligatorio). Dopo il successo l'azione fa revalidate e il server
// rirende la pagina (fase avanzata e/o nuova voce nello storico).
export function ReviewPanel({ projectId, isLast }: { projectId: string; isLast: boolean }) {
  const [approveState, approveAction, approving] = useActionState(approveAndContinue.bind(null, projectId), {} as ReviewState)
  const [changesState, changesAction, requesting] = useActionState(requestChanges.bind(null, projectId), {} as ReviewState)
  const busy = approving || requesting
  return <div className={styles.review}>
    <h3 className={styles.reviewTitle}>Revisione</h3>
    {isLast && <p className={styles.reviewNote}>Questa è l&apos;ultima fase: l&apos;approvazione viene registrata ma non c&apos;è una fase successiva.</p>}

    <form action={approveAction} className={styles.addForm}>
      <label>Commento (facoltativo)
        <textarea name="feedback" rows={2} maxLength={5000} disabled={busy} />
      </label>
      <div className={styles.addActions}>
        <button className={styles.addButton} disabled={busy}>{approving ? 'Salvataggio…' : 'Approva e continua'}</button>
        {approveState.error && <span className={styles.addError} role="alert">{approveState.error}</span>}
        {approveState.ok && <span className={styles.addOk} role="status">{approveState.message}</span>}
      </div>
    </form>

    <form action={changesAction} className={styles.addForm}>
      <label>Commento (obbligatorio)
        <textarea name="feedback" rows={2} maxLength={5000} disabled={busy} />
      </label>
      <div className={styles.addActions}>
        <button className={styles.changesButton} disabled={busy}>{requesting ? 'Salvataggio…' : 'Richiedi modifiche'}</button>
        {changesState.error && <span className={styles.addError} role="alert">{changesState.error}</span>}
        {changesState.ok && <span className={styles.addOk} role="status">{changesState.message}</span>}
      </div>
    </form>
  </div>
}
