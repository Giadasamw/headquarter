'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { addArtifactVersion, getProject, PROJECT_PHASES, type ProjectPhase } from '@/lib/design-outreach'
import { isSessionAuthorized, SESSION_COOKIE } from '@/lib/hq-auth'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Accetta solo link http/https (stesso spirito di safeUrl nella scheda).
function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

type ArtifactState = { error?: string; ok?: boolean }

// Aggiunge un artefatto (testo o link) a una fase del progetto, come nuova versione.
// Stesso pattern di auth centralizzato delle altre azioni (isSessionAuthorized).
export async function addArtifact(projectId: string, _previous: ArtifactState, form: FormData): Promise<ArtifactState> {
  if (!await isSessionAuthorized((await cookies()).get(SESSION_COOKIE)?.value)) return { error: 'Accedi al quartier generale per salvare.' }
  if (!UUID.test(projectId)) return { error: 'Progetto non valido.' }

  const phase = String(form.get('phase') ?? '')
  if (!(PROJECT_PHASES as readonly string[]).includes(phase)) return { error: 'Fase non valida.' }

  const type = String(form.get('type') ?? '')
  const kind = String(form.get('kind') ?? '').trim().slice(0, 80) || 'nota'
  const titleRaw = String(form.get('title') ?? '').trim()
  const title = titleRaw ? titleRaw.slice(0, 200) : null

  let body: string | null = null
  let url: string | null = null
  if (type === 'link') {
    const raw = String(form.get('url') ?? '').trim()
    const safe = raw ? safeHttpUrl(raw) : null
    if (!safe) return { error: 'Inserisci un link valido (http/https).' }
    url = safe.slice(0, 2000)
  } else if (type === 'testo') {
    const raw = String(form.get('body') ?? '').trim()
    if (!raw) return { error: "Scrivi il contenuto dell'artefatto." }
    body = raw.slice(0, 20000)
  } else {
    return { error: 'Scegli se aggiungere testo o link.' }
  }

  try {
    const project = await getProject(projectId)
    if (!project) return { error: 'Progetto non trovato.' }
    await addArtifactVersion({ projectId, phase: phase as ProjectPhase, kind, title, body, url })
  } catch {
    return { error: "Non è stato possibile salvare l'artefatto. Riprova tra poco." }
  }
  revalidatePath('/motore/studio/progetto')
  revalidatePath('/ufficio/motore')
  return { ok: true }
}
