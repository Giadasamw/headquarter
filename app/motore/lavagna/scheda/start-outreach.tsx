'use client'

import { useActionState } from 'react'
import { startDesignOutreach } from './actions'
import styles from './scheda.module.css'

// Bottone per avviare il Design Outreach. Dopo il successo l'azione fa revalidate
// e il server rirende la scheda: il bottone lascia il posto al pannellino.
export function StartOutreach({ id }: { id: string }) {
  const [state, action, pending] = useActionState(startDesignOutreach.bind(null, id), { message: '' })
  return <form action={action} className={styles.outreachStart}>
    <button className={styles.primary} disabled={pending}>{pending ? 'Avvio…' : 'Start Design Outreach'}</button>
    <small>Avvia il workflow di ricerca e progettazione.</small>
    {state.message && <p className={styles.feedback} role="status">{state.message}</p>}
  </form>
}
