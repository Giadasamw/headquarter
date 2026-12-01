'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { CONTACT_STATUSES, updateContact, type ContactStatus } from '@/lib/contacts'
import { startProjectForContact } from '@/lib/design-outreach'
import { isValidSessionToken, SESSION_COOKIE } from '@/lib/hq-auth'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function saveContactAction(id: string, _previous: { message: string }, form: FormData) {
  const development = process.env.NODE_ENV === 'development' && !process.env.VERCEL_ENV
  if (!development && !await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value)) return { message: 'Accedi al quartier generale per salvare.' }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return { message: 'Contatto non valido.' }
  const operation = form.get('operation')
  try {
    if (operation === 'status') {
      const status = form.get('status')
      if (typeof status !== 'string' || !CONTACT_STATUSES.includes(status as ContactStatus)) return { message: 'Scegli uno stato valido.' }
      const updated = await updateContact(id, { status: status as ContactStatus })
      if (!updated) return { message: 'Contatto non trovato.' }
    } else if (operation === 'in' || operation === 'out') {
      const updated = await updateContact(id, { last_direction: operation, last_update: new Date().toISOString() })
      if (!updated) return { message: 'Contatto non trovato.' }
    } else return { message: 'Operazione non valida.' }
  } catch {
    return { message: 'Non è stato possibile salvare. Riprova tra poco.' }
  }
  revalidatePath('/motore/lavagna')
  revalidatePath('/motore/lavagna/scheda')
  return { message: 'Aggiornamento salvato.' }
}

type OutreachState = { message: string; projectId?: string }

// Avvia il Design Outreach per un contatto dalla sua scheda.
// Stesso pattern di auth di saveContactAction. Idempotente: doppio click, reload o
// ritentativo riusano lo stesso progetto (unique(contact_id) + ignoreDuplicates lato DB).
// Non tocca lo status del contatto né altri suoi campi.
export async function startDesignOutreach(contactId: string, _previous: OutreachState, _form: FormData): Promise<OutreachState> {
  const development = process.env.NODE_ENV === 'development' && !process.env.VERCEL_ENV
  if (!development && !await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value)) return { message: 'Accedi al quartier generale per avviare il progetto.' }
  if (!UUID.test(contactId)) return { message: 'Contatto non valido.' }
  try {
    const projectId = await startProjectForContact(contactId)
    if (!projectId) return { message: 'Contatto non trovato.' }
    revalidatePath('/motore/lavagna/scheda')
    revalidatePath('/motore/studio')
    revalidatePath('/ufficio/motore')
    return { message: 'Design Outreach avviato.', projectId }
  } catch {
    return { message: 'Non è stato possibile avviare il progetto. Riprova tra poco.' }
  }
}
