// Read and write the `design_outreach_projects` table from the app's server code.
// Uses the service role client (agent/lib/db.ts), the same one as lib/contacts.ts,
// so call these only from Server Components, Route Handlers or Server Actions.
import { db } from '@/agent/lib/db'

// The only values the database accepts (see the table's check constraints).
export const PROJECT_PHASES = ['ricerca', 'strategia', 'prototipo', 'proposta'] as const
export const PROJECT_STATES = ['not_started'] as const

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
