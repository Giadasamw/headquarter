'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import {
  addArtifactVersion, getProject, PROJECT_PHASES, type ProjectPhase,
  approveAndAdvance, requestChanges as submitRequestChanges,
  pauseProject, resumeProject, archiveProject, reopenProject,
  addMockArtifact as insertMockArtifact,
} from '@/lib/design-outreach'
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

// Inserisce l'artefatto di esempio ("SIMULATO") della fase indicata, come nuova versione.
// Il contenuto viene dalla mappa MOCK_ARTIFACT nella lib: qui validiamo solo auth, id e fase.
// Stesso pattern di addArtifact (nessun contratto di action esistente cambia).
export async function addMockArtifact(projectId: string, _previous: ArtifactState, form: FormData): Promise<ArtifactState> {
  if (!await isSessionAuthorized((await cookies()).get(SESSION_COOKIE)?.value)) return { error: 'Accedi al quartier generale per salvare.' }
  if (!UUID.test(projectId)) return { error: 'Progetto non valido.' }

  const phase = String(form.get('phase') ?? '')
  if (!(PROJECT_PHASES as readonly string[]).includes(phase)) return { error: 'Fase non valida.' }

  try {
    const project = await getProject(projectId)
    if (!project) return { error: 'Progetto non trovato.' }
    await insertMockArtifact(projectId, phase as ProjectPhase)
  } catch {
    return { error: "Non è stato possibile inserire l'esempio. Riprova tra poco." }
  }
  revalidatePath('/motore/studio/progetto')
  revalidatePath('/ufficio/motore')
  return { ok: true }
}

type ReviewState = { error?: string; ok?: boolean; message?: string }

// Approva la fase corrente e avanza alla successiva (sull'ultima fase registra senza avanzare).
// Il feedback è facoltativo. L'avanzamento è guardato lato DB (update where phase = corrente).
export async function approveAndContinue(projectId: string, _previous: ReviewState, form: FormData): Promise<ReviewState> {
  if (!await isSessionAuthorized((await cookies()).get(SESSION_COOKIE)?.value)) return { error: 'Accedi al quartier generale per salvare.' }
  if (!UUID.test(projectId)) return { error: 'Progetto non valido.' }
  const raw = String(form.get('feedback') ?? '').trim()
  const feedback = raw ? raw.slice(0, 5000) : null
  try {
    const result = await approveAndAdvance(projectId, feedback)
    if (!result) return { error: 'Progetto non trovato.' }
    revalidatePath('/motore/studio/progetto')
    revalidatePath('/ufficio/motore')
    return { ok: true, message: result.toPhase ? 'Fase approvata: progetto avanzato alla fase successiva.' : "Approvazione registrata. Questa è l'ultima fase, nessun avanzamento." }
  } catch {
    return { error: "Non è stato possibile registrare l'approvazione. Riprova tra poco." }
  }
}

// Richiede modifiche sulla fase corrente: il commento è obbligatorio, la fase non cambia.
export async function requestChanges(projectId: string, _previous: ReviewState, form: FormData): Promise<ReviewState> {
  if (!await isSessionAuthorized((await cookies()).get(SESSION_COOKIE)?.value)) return { error: 'Accedi al quartier generale per salvare.' }
  if (!UUID.test(projectId)) return { error: 'Progetto non valido.' }
  const raw = String(form.get('feedback') ?? '').trim()
  if (!raw) return { error: 'Scrivi un commento per le modifiche richieste.' }
  const feedback = raw.slice(0, 5000)
  try {
    const phase = await submitRequestChanges(projectId, feedback)
    if (!phase) return { error: 'Progetto non trovato.' }
    revalidatePath('/motore/studio/progetto')
    revalidatePath('/ufficio/motore')
    return { ok: true, message: 'Modifiche richieste registrate.' }
  } catch {
    return { error: 'Non è stato possibile salvare. Riprova tra poco.' }
  }
}

type StateState = { error?: string; ok?: boolean }

// Cambia lo stato del progetto (pausa / riprendi / archivia / riapri). La transizione
// arriva dal bottone premuto (name="transition"). Ogni transizione è guardata lato DB,
// quindi un doppio click è innocuo. Non tocca la fase né altri campi.
export async function changeProjectState(projectId: string, _previous: StateState, form: FormData): Promise<StateState> {
  if (!await isSessionAuthorized((await cookies()).get(SESSION_COOKIE)?.value)) return { error: 'Accedi al quartier generale per salvare.' }
  if (!UUID.test(projectId)) return { error: 'Progetto non valido.' }
  const transition = String(form.get('transition') ?? '')
  try {
    const project = await getProject(projectId)
    if (!project) return { error: 'Progetto non trovato.' }
    switch (transition) {
      case 'pause': await pauseProject(projectId); break
      case 'resume': await resumeProject(projectId); break
      case 'archive': await archiveProject(projectId); break
      case 'reopen': await reopenProject(projectId); break
      default: return { error: 'Transizione non valida.' }
    }
  } catch {
    return { error: 'Non è stato possibile cambiare lo stato. Riprova tra poco.' }
  }
  revalidatePath('/motore/studio/progetto')
  revalidatePath('/motore/studio')
  revalidatePath('/ufficio/motore')
  return { ok: true }
}
