// Read and write the `design_outreach_projects` table from the app's server code.
// Uses the service role client (agent/lib/db.ts), the same one as lib/contacts.ts,
// so call these only from Server Components, Route Handlers or Server Actions.
import { db } from '@/agent/lib/db'

// The only values the database accepts (see the table's check constraints).
export const PROJECT_PHASES = ['ricerca', 'strategia', 'prototipo', 'proposta'] as const
export const PROJECT_STATES = ['not_started', 'in_progress', 'awaiting_review', 'awaiting_input', 'paused', 'archived'] as const

export type ProjectPhase = (typeof PROJECT_PHASES)[number]
export type ProjectState = (typeof PROJECT_STATES)[number]

export type Project = {
  id: string
  contact_id: string
  phase: ProjectPhase
  state: ProjectState
  next_action: string | null
  latest_update: string | null
  created_at: string | null
  updated_at: string | null
}

// A project plus the company name of its contact, for the Studio overview.
export type ProjectWithContact = Project & { contact_name: string | null }

// Italian labels for the UI (phase / state come from the check constraints).
export const PHASE_LABELS: Record<ProjectPhase, string> = {
  ricerca: 'Ricerca e diagnosi',
  strategia: 'Strategia',
  prototipo: 'Direzione visiva e prototipo',
  proposta: 'Proposta e outreach',
}

export const STATE_LABELS: Record<ProjectState, string> = {
  not_started: 'Non ancora avviato',
  in_progress: 'In lavorazione',
  awaiting_review: 'In attesa di revisione',
  awaiting_input: 'In attesa di informazioni',
  paused: 'In pausa',
  archived: 'Archiviato',
}

const PROJECT_COLUMNS = 'id, contact_id, phase, state, next_action, latest_update, created_at, updated_at'

/** The design-outreach project of a contact, or null if there isn't one yet. */
export async function getProjectForContact(contactId: string): Promise<Project | null> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .select(PROJECT_COLUMNS)
    .eq('contact_id', contactId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as unknown as Project) ?? null
}

/** A single project by id, or null if it doesn't exist. */
export async function getProject(id: string): Promise<Project | null> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .select(PROJECT_COLUMNS)
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as unknown as Project) ?? null
}

// In the contacts table the company is `company` (Sophie writes it), so we alias it to `name`,
// like CONTACT_COLUMNS does in lib/contacts.ts.
type ProjectRow = Project & { contacts: { name: string | null } | null }

/** Every project, newest first, each with the company name of its contact. For the Studio. */
export async function listProjects(): Promise<ProjectWithContact[]> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .select(`${PROJECT_COLUMNS}, contacts(name:company)`)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as unknown as ProjectRow[]
  return rows.map(({ contacts, ...project }) => ({ ...project, contact_name: contacts?.name ?? null }))
}

// Un progetto della panoramica più il flag "richiede attenzione".
export type ProjectOverviewItem = ProjectWithContact & { needsAttention: boolean }

/**
 * I progetti per la panoramica, ciascuno con needsAttention.
 * Regola (M2.4, senza nuovi stati): lo stato è lavorabile (non paused/archived)
 * E la fase attuale ha almeno un artefatto E non esiste un checkpoint 'approvato'
 * per quella fase — cioè c'è lavoro nella fase corrente ancora da revisionare.
 *
 * Approccio query: 3 letture in tutto, niente N+1. (1) listProjects() per fase/stato;
 * poi in parallelo (2) le coppie (project_id, phase) che hanno artefatti e (3) le coppie
 * (project_id, phase) con un checkpoint 'approvato', entrambe ristrette ai progetti in
 * elenco. Il confronto fase-per-progetto avviene in memoria su due Set. Solo lettura.
 */
export async function listProjectsForOverview(): Promise<ProjectOverviewItem[]> {
  const projects = await listProjects()
  if (projects.length === 0) return []

  const ids = projects.map(project => project.id)
  const client = db()
  const [artifactRes, approvedRes] = await Promise.all([
    client.from('design_outreach_artifacts').select('project_id, phase').in('project_id', ids),
    client.from('design_outreach_checkpoints').select('project_id, phase').eq('decision', 'approvato').in('project_id', ids),
  ])
  if (artifactRes.error) throw new Error(artifactRes.error.message)
  if (approvedRes.error) throw new Error(approvedRes.error.message)

  type Pair = { project_id: string; phase: string }
  const key = (projectId: string, phase: string) => `${projectId}\u0000${phase}`
  const hasArtifact = new Set(((artifactRes.data ?? []) as unknown as Pair[]).map(row => key(row.project_id, row.phase)))
  const approved = new Set(((approvedRes.data ?? []) as unknown as Pair[]).map(row => key(row.project_id, row.phase)))

  return projects.map(project => {
    const workable = project.state !== 'paused' && project.state !== 'archived'
    const needsAttention = workable
      && hasArtifact.has(key(project.id, project.phase))
      && !approved.has(key(project.id, project.phase))
    return { ...project, needsAttention }
  })
}

/**
 * Ensures a design-outreach project exists for the contact and returns its id.
 * Returns null if the contact doesn't exist.
 * Idempotent: unique(contact_id) + ignoreDuplicates means a second call (double click,
 * reload, retry) reuses the same row instead of creating a duplicate. Doesn't touch the contact.
 */
export async function startProjectForContact(contactId: string): Promise<string | null> {
  // The contact must exist first (the FK is `on delete restrict`); check it null-safely.
  const { data: contact, error: contactError } = await db()
    .from('contacts')
    .select('id')
    .eq('id', contactId)
    .maybeSingle()
  if (contactError) throw new Error(contactError.message)
  if (!contact) return null

  // Idempotent create: on a duplicate contact_id do nothing instead of erroring.
  const { error: upsertError } = await db()
    .from('design_outreach_projects')
    .upsert({ contact_id: contactId }, { onConflict: 'contact_id', ignoreDuplicates: true })
  if (upsertError) throw new Error(upsertError.message)

  // Re-read the row for this contact (with ignoreDuplicates the upsert may return nothing).
  const { data: project, error: readError } = await db()
    .from('design_outreach_projects')
    .select('id')
    .eq('contact_id', contactId)
    .maybeSingle()
  if (readError) throw new Error(readError.message)
  if (!project) throw new Error('Project row not found after upsert.')
  return (project as { id: string }).id
}

// ----------------------------------------------------------------------------
// Artefatti (design_outreach_artifacts): testo o link, versionati.
// Le righe sono immutabili: una modifica = una nuova riga con version+1 per il
// gruppo (project_id, phase, kind). La "corrente" e' la version piu' alta; lo
// storico sono tutte le righe. unique(project_id, phase, kind, version) e' la
// guardia anti-doppioni/concorrenza.
// ----------------------------------------------------------------------------

export type Artifact = {
  id: string
  project_id: string
  phase: ProjectPhase
  kind: string
  title: string | null
  body: string | null
  url: string | null
  version: number
  created_at: string | null
}

export type NewArtifact = {
  projectId: string
  phase: ProjectPhase
  kind: string
  title?: string | null
  body?: string | null
  url?: string | null
}

const ARTIFACT_COLUMNS = 'id, project_id, phase, kind, title, body, url, version, created_at'

/** Tutte le righe-artefatto di un progetto, ordinate per fase, kind e versione decrescente. */
export async function listArtifacts(projectId: string): Promise<Artifact[]> {
  const { data, error } = await db()
    .from('design_outreach_artifacts')
    .select(ARTIFACT_COLUMNS)
    .eq('project_id', projectId)
    .order('phase', { ascending: true })
    .order('kind', { ascending: true })
    .order('version', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as Artifact[]
}

/** La prossima versione per il gruppo (project_id, phase, kind): max corrente + 1 (1 se non esiste). */
async function nextArtifactVersion(projectId: string, phase: string, kind: string): Promise<number> {
  const { data, error } = await db()
    .from('design_outreach_artifacts')
    .select('version')
    .eq('project_id', projectId)
    .eq('phase', phase)
    .eq('kind', kind)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return ((data as { version: number } | null)?.version ?? 0) + 1
}

/**
 * Inserisce una nuova versione dell'artefatto per (project_id, phase, kind) e la ritorna.
 * Se due invii collidono sulla stessa version (unique), uno fallisce con 23505: ricalcola
 * la version e ritenta una volta. Non scrive su altre tabelle.
 */
export async function addArtifactVersion(input: NewArtifact): Promise<Artifact> {
  const { projectId, phase, kind, title = null, body = null, url = null } = input
  for (let attempt = 0; attempt < 2; attempt++) {
    const version = await nextArtifactVersion(projectId, phase, kind)
    const { data, error } = await db()
      .from('design_outreach_artifacts')
      .insert({ project_id: projectId, phase, kind, title, body, url, version })
      .select(ARTIFACT_COLUMNS)
      .maybeSingle()
    if (!error) {
      if (!data) throw new Error('Artifact row not returned after insert.')
      return data as unknown as Artifact
    }
    // 23505 = unique violation su (project_id, phase, kind, version): un altro inserimento
    // ha vinto la corsa. Ricalcola e ritenta una sola volta.
    if (error.code !== '23505') throw new Error(error.message)
  }
  throw new Error('Could not allocate a new artifact version after a retry.')
}

// ----------------------------------------------------------------------------
// Artefatti di esempio ("SIMULATO"): permettono a Giada di provare l'intero
// ciclo dello Studio senza scrivere ogni contenuto a mano. Il marcatore vive
// SOLO dentro i campi esistenti: il title inizia con MOCK_TITLE_PREFIX. Nessuna
// colonna nuova, nessuna modifica allo schema.
// ----------------------------------------------------------------------------

// Il marcatore sta all'inizio del title. Confronto robusto in isMockArtifact.
export const MOCK_TITLE_PREFIX = 'SIMULATO · '

type MockArtifactSpec = { kind: string; title: string; body?: string; url?: string }

// Un esempio realistico in italiano per ciascuna fase (caso PlantSea), breve e plausibile.
// Niente dati personali reali, niente link a siti di prospect reali (example.com è riservato).
export const MOCK_ARTIFACT: Record<ProjectPhase, MockArtifactSpec> = {
  ricerca: {
    kind: 'diagnosi',
    title: `${MOCK_TITLE_PREFIX}Diagnosi iniziale PlantSea`,
    body: [
      'Il sito comunica bene la sostenibilità ma disperde il messaggio su troppe pagine.',
      'La home non dice in una frase cosa vendono e perché.',
      'Le foto di prodotto sono incoerenti (luci e sfondi diversi).',
      "Il percorso d'acquisto richiede quattro click prima del carrello.",
      'Priorità: chiarire la proposta di valore above the fold e uniformare la galleria prodotti.',
    ].join('\n'),
  },
  strategia: {
    kind: 'strategia',
    title: `${MOCK_TITLE_PREFIX}Strategia di posizionamento PlantSea`,
    body: [
      'Posizionamento: alghe marine coltivate in modo rigenerativo, per la cucina di tutti i giorni.',
      "Tono: concreto e caldo, senza green-washing.",
      'Tre pilastri della nuova home: 1) una promessa chiara in una frase, 2) la prova (filiera e certificazioni), 3) un unico invito all\'azione ("Scopri la box").',
      "KPI: aumentare le aggiunte al carrello che partono dalla home.",
    ].join('\n'),
  },
  prototipo: {
    kind: 'prototipo',
    title: `${MOCK_TITLE_PREFIX}Prototipo home — prima bozza`,
    url: 'https://example.com/prototipo/plantsea-home',
  },
  proposta: {
    kind: 'bozza email',
    title: `${MOCK_TITLE_PREFIX}Bozza email di proposta`,
    body: [
      'Oggetto: Una home che racconta PlantSea in cinque secondi',
      '',
      "Ciao, ho dato un'occhiata al vostro sito e al modo in cui presentate le alghe coltivate: c'è un potenziale enorme che oggi si perde nella home.",
      "Ho preparato una direzione visiva che rende chiara la promessa e accorcia il percorso d'acquisto.",
      'Vi va una call di venti minuti la prossima settimana per mostrarvela?',
      '',
      'A presto',
    ].join('\n'),
  },
}

/** True se l'artefatto è un esempio "SIMULATO" (robusto al separatore del prefisso). */
export function isMockArtifact(artifact: Artifact): boolean {
  return (artifact.title ?? '').startsWith('SIMULATO')
}

/**
 * Inserisce l'artefatto di esempio della fase come NUOVA VERSIONE, riusando
 * addArtifactVersion (quindi versioning e retry anti-collisione sono condivisi).
 * Un secondo inserimento sulla stessa fase crea la versione successiva.
 */
export async function addMockArtifact(projectId: string, phase: ProjectPhase): Promise<Artifact> {
  const spec = MOCK_ARTIFACT[phase]
  return addArtifactVersion({
    projectId,
    phase,
    kind: spec.kind,
    title: spec.title,
    body: spec.body ?? null,
    url: spec.url ?? null,
  })
}

// ----------------------------------------------------------------------------
// Revisioni di fase (design_outreach_checkpoints): "Approva e continua" o
// "Richiedi modifiche", con commento. Righe immutabili: sono lo storico.
// ----------------------------------------------------------------------------

export const CHECKPOINT_DECISIONS = ['approvato', 'modifiche_richieste'] as const
export type CheckpointDecision = (typeof CHECKPOINT_DECISIONS)[number]

// Una versione "fotografata" al momento dell'approvazione: il gruppo (phase, kind)
// e la versione massima che aveva allora. Serve a capire se l'approvazione è scaduta.
export type ApprovedVersion = { phase: ProjectPhase; kind: string; version: number }

export type Checkpoint = {
  id: string
  project_id: string
  phase: ProjectPhase
  decision: CheckpointDecision
  feedback: string | null
  created_at: string | null
  // Snapshot delle versioni correnti (fase + fasi a monte) al momento di 'approvato'.
  // NULL per 'modifiche_richieste' e per i checkpoint anteriori a questa feature.
  approved_versions: ApprovedVersion[] | null
}

export const DECISION_LABELS: Record<CheckpointDecision, string> = {
  approvato: 'Approvato',
  modifiche_richieste: 'Modifiche richieste',
}

const CHECKPOINT_COLUMNS = 'id, project_id, phase, decision, feedback, created_at, approved_versions'

/**
 * Snapshot "a monte e inclusa" di una fase: per ogni gruppo (phase, kind) con indice di
 * fase <= indice della fase approvata, la versione massima corrente. Funzione PURA: riceve
 * già tutte le righe-artefatto del progetto, nessuna lettura DB. (Ordine: PROJECT_PHASES.)
 */
export function approvedVersionsSnapshot(artifacts: Artifact[], approvedPhase: ProjectPhase): ApprovedVersion[] {
  const approvedIndex = PROJECT_PHASES.indexOf(approvedPhase)
  const maxByGroup = new Map<string, ApprovedVersion>()
  for (const artifact of artifacts) {
    const phaseIndex = PROJECT_PHASES.indexOf(artifact.phase)
    if (phaseIndex < 0 || phaseIndex > approvedIndex) continue
    const key = `${artifact.phase}\u0000${artifact.kind}`
    const existing = maxByGroup.get(key)
    if (!existing || artifact.version > existing.version) {
      maxByGroup.set(key, { phase: artifact.phase, kind: artifact.kind, version: artifact.version })
    }
  }
  return [...maxByGroup.values()]
}

/**
 * Un'approvazione è "non più valida" (stale) se, rispetto allo snapshot salvato, un gruppo
 * (phase, kind) a monte o incluso ha ORA una versione massima più alta, OPPURE esiste ora
 * un gruppo (phase, kind) che allo snapshot non c'era. Funzione PURA.
 * Snapshot NULL (checkpoint anteriori alla feature) o decisione diversa da 'approvato' => mai stale.
 * Gli artefatti aggiunti a una fase a VALLE non contano (restano fuori dallo snapshot inclusivo).
 */
export function isApprovalStale(checkpoint: Checkpoint, artifacts: Artifact[]): boolean {
  if (checkpoint.decision !== 'approvato' || checkpoint.approved_versions == null) return false
  const snapshotByKey = new Map(checkpoint.approved_versions.map(entry => [`${entry.phase}\u0000${entry.kind}`, entry.version]))
  for (const group of approvedVersionsSnapshot(artifacts, checkpoint.phase)) {
    const snapVersion = snapshotByKey.get(`${group.phase}\u0000${group.kind}`)
    if (snapVersion === undefined) return true      // gruppo nuovo, non c'era all'approvazione
    if (group.version > snapVersion) return true     // versione nuova dopo l'approvazione
  }
  return false
}

/** L'ultima (più recente) approvazione tra i checkpoint dati (di solito quelli di una fase), o null. */
export function latestApproval(checkpoints: Checkpoint[]): Checkpoint | null {
  let latest: Checkpoint | null = null
  for (const checkpoint of checkpoints) {
    if (checkpoint.decision !== 'approvato') continue
    const current = checkpoint.created_at ? Date.parse(checkpoint.created_at) : 0
    const best = latest?.created_at ? Date.parse(latest.created_at) : 0
    if (!latest || current >= best) latest = checkpoint
  }
  return latest
}

/** Tutte le revisioni del progetto, per fase e data (più recente prima), per lo storico. */
export async function listCheckpoints(projectId: string): Promise<Checkpoint[]> {
  const { data, error } = await db()
    .from('design_outreach_checkpoints')
    .select(CHECKPOINT_COLUMNS)
    .eq('project_id', projectId)
    .order('phase', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as Checkpoint[]
}

/** Registra una revisione (riga immutabile) e la ritorna. */
export async function recordCheckpoint(input: {
  projectId: string
  phase: ProjectPhase
  decision: CheckpointDecision
  feedback?: string | null
}): Promise<Checkpoint> {
  const { projectId, phase, decision, feedback = null } = input
  // Solo in approvazione fotografiamo le versioni correnti (fase + fasi a monte).
  // Per 'modifiche_richieste' resta NULL. Lettura degli artefatti qui, calcolo puro a parte.
  let approved_versions: ApprovedVersion[] | null = null
  if (decision === 'approvato') {
    approved_versions = approvedVersionsSnapshot(await listArtifacts(projectId), phase)
  }
  const { data, error } = await db()
    .from('design_outreach_checkpoints')
    .insert({ project_id: projectId, phase, decision, feedback, approved_versions })
    .select(CHECKPOINT_COLUMNS)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('Checkpoint row not returned after insert.')
  return data as unknown as Checkpoint
}

export type AdvanceResult = { fromPhase: ProjectPhase; toPhase: ProjectPhase | null; advanced: boolean }

/**
 * Approva la fase corrente: registra un checkpoint 'approvato' e, se esiste una fase
 * successiva, avanza con UPDATE CONDIZIONALE (where phase = corrente) così un doppio
 * click non salta due fasi. Sull'ultima fase ('proposta') registra ma non avanza.
 * Ritorna null se il progetto non esiste. Non tocca la colonna `state`.
 */
export async function approveAndAdvance(projectId: string, feedback: string | null = null): Promise<AdvanceResult | null> {
  const project = await getProject(projectId)
  if (!project) return null
  const fromPhase = project.phase
  await recordCheckpoint({ projectId, phase: fromPhase, decision: 'approvato', feedback })

  const index = PROJECT_PHASES.indexOf(fromPhase)
  const toPhase = index >= 0 && index < PROJECT_PHASES.length - 1 ? PROJECT_PHASES[index + 1] : null
  if (!toPhase) return { fromPhase, toPhase: null, advanced: false }

  // Guardia: avanza solo se il progetto è ancora sulla fase corrente (anti doppio avanzamento/race).
  const { data, error } = await db()
    .from('design_outreach_projects')
    .update({ phase: toPhase, updated_at: new Date().toISOString() })
    .eq('id', projectId)
    .eq('phase', fromPhase)
    .select('id')
  if (error) throw new Error(error.message)
  const advanced = Array.isArray(data) && data.length > 0
  return { fromPhase, toPhase, advanced }
}

/** Richiede modifiche sulla fase corrente: registra il checkpoint col feedback, senza cambiare fase. */
export async function requestChanges(projectId: string, feedback: string): Promise<ProjectPhase | null> {
  const project = await getProject(projectId)
  if (!project) return null
  await recordCheckpoint({ projectId, phase: project.phase, decision: 'modifiche_richieste', feedback })
  return project.phase
}

// ----------------------------------------------------------------------------
// Stato del progetto: pausa / ripresa / archiviazione / riapertura.
// Tutte con UPDATE CONDIZIONALE (guardia sullo stato di partenza): un doppio click
// è innocuo (0 righe aggiornate). Non toccano la fase né altri campi.
// ----------------------------------------------------------------------------

/** In pausa, da qualsiasi stato tranne già in pausa o archiviato. */
export async function pauseProject(id: string): Promise<boolean> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .update({ state: 'paused', updated_at: new Date().toISOString() })
    .eq('id', id)
    .not('state', 'in', '(paused,archived)')
    .select('id')
  if (error) throw new Error(error.message)
  return Array.isArray(data) && data.length > 0
}

/** Riprende un progetto in pausa: torna a 'in_progress'. */
export async function resumeProject(id: string): Promise<boolean> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .update({ state: 'in_progress', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('state', 'paused')
    .select('id')
  if (error) throw new Error(error.message)
  return Array.isArray(data) && data.length > 0
}

/** Archivia un progetto, da qualsiasi stato tranne già archiviato. */
export async function archiveProject(id: string): Promise<boolean> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .update({ state: 'archived', updated_at: new Date().toISOString() })
    .eq('id', id)
    .neq('state', 'archived')
    .select('id')
  if (error) throw new Error(error.message)
  return Array.isArray(data) && data.length > 0
}

/** Riapre un progetto archiviato: torna a 'in_progress'. */
export async function reopenProject(id: string): Promise<boolean> {
  const { data, error } = await db()
    .from('design_outreach_projects')
    .update({ state: 'in_progress', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('state', 'archived')
    .select('id')
  if (error) throw new Error(error.message)
  return Array.isArray(data) && data.length > 0
}
