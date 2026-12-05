'use client'

import { useActionState, useState } from 'react'
import { approveAndContinue, requestChanges } from './actions'
import styles from './progetto.module.css'

type ReviewState = { error?: string; ok?: boolean; message?: string }

// Revisione della fase attuale: UN SOLO campo commento e due azioni come coppia.
// - "Approva e continua" (primaria): invia il commento come feedback FACOLTATIVO.
// - "Richiedi modifiche" (secondaria): il commento è OBBLIGATORIO; il bottone resta
//   disabilitato finché il campo è vuoto.
// Le due server action restano separate e con le stesse firme: ogni bottone invia
// lo stesso campo `feedback` all'azione giusta via formAction. Nessun cambiamento
// di contratto lato dati.
export function ReviewPanel({ projectId, isLast }: { projectId: string; isLast: boolean }) {
  const [comment, setComment] = useState('')
  const [approveState, approveAction, approving] = useActionState(approveAndContinue.bind(null, projectId), {} as ReviewState)
  const [changesState, changesAction, requesting] = useActionState(requestChanges.bind(null, projectId), {} as ReviewState)
  const busy = approving || requesting
  const emptyComment = comment.trim() === ''
  return <div className={styles.review}>
    <h3 className={styles.sectionTitle}>Revisione</h3>
    {isLast && <p className={styles.sectionNote}>Questa è l&apos;ultima fase: l&apos;approvazione viene registrata ma non c&apos;è una fase successiva.</p>}
    <p className={styles.reviewHint}>Il commento è facoltativo per approvare, obbligatorio per richiedere modifiche.</p>

    <form action={approveAction} className={styles.reviewForm}>
      <label className={styles.reviewField}>Commento
        <textarea name="feedback" rows={3} maxLength={5000} value={comment} onChange={event => setComment(event.target.value)} disabled={busy} />
      </label>
      <div className={styles.reviewActions}>
        <button type="submit" className={styles.btnPrimary} disabled={busy}>{approving ? 'Salvataggio…' : 'Approva e continua'}</button>
        <button type="submit" formAction={changesAction} className={styles.btnSecondary} disabled={busy || emptyComment} aria-disabled={emptyComment}>{requesting ? 'Salvataggio…' : 'Richiedi modifiche'}</button>
      </div>
      <div className={styles.reviewStatus} aria-live="polite">
        {approveState.error && <span className={styles.error} role="alert">{approveState.error}</span>}
        {approveState.ok && <span className={styles.ok} role="status">{approveState.message}</span>}
        {changesState.error && <span className={styles.error} role="alert">{changesState.error}</span>}
        {changesState.ok && <span className={styles.ok} role="status">{changesState.message}</span>}
      </div>
    </form>
  </div>
}
