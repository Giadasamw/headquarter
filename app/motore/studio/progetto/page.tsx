import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Bricolage_Grotesque } from 'next/font/google'
import { getProject, listArtifacts, listCheckpoints, PROJECT_PHASES, PHASE_LABELS, STATE_LABELS, DECISION_LABELS, type Artifact } from '@/lib/design-outreach'
import { AddArtifact } from './add-artifact'
import { ReviewPanel } from './review-panel'
import { StateControls } from './state-controls'
import styles from '../studio.module.css'

const font = Bricolage_Grotesque({ subsets: ['latin'], weight: ['400', '500'] })
export const metadata: Metadata = { title: 'Progetto | Quartier generale', robots: { index: false, follow: false } }
export const viewport: Viewport = { colorScheme: 'light', themeColor: '#f7f5f2' }
export const dynamic = 'force-dynamic'

const dateFormat = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })
function fmtDate(value: string | null) { return value && !isNaN(Date.parse(value)) ? dateFormat.format(new Date(value)) : '—' }

// Gli artefatti di una fase, raggruppati per kind; ogni gruppo è ordinato per versione decrescente
// (la corrente è la prima). listArtifacts già ordina per fase, kind e versione desc.
function groupsForPhase(phase: string, all: Artifact[]): [string, Artifact[]][] {
  const byKind = new Map<string, Artifact[]>()
  for (const artifact of all) {
    if (artifact.phase !== phase) continue
    const versions = byKind.get(artifact.kind) ?? []
    versions.push(artifact)
    byKind.set(artifact.kind, versions)
  }
  return [...byKind.entries()]
}

function ArtifactBody({ artifact }: { artifact: Artifact }) {
  if (artifact.url) return <a className={styles.link} href={artifact.url} target="_blank" rel="noopener noreferrer">{artifact.url} ↗</a>
  return <p className={styles.artifactBody}>{artifact.body}</p>
}

// L'id del progetto viaggia come ?id=… su un indirizzo fisso (/motore/studio/progetto),
// come la scheda contatto: nessun segmento variabile nel path.
export default async function ProgettoPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound()
  const project = await getProject(id)
  if (!project) notFound()
  const artifacts = await listArtifacts(id)
  const checkpoints = await listCheckpoints(id)
  // Su un progetto fermo (in pausa o archiviato) non si lavora: niente revisione né aggiunta artefatti.
  const workable = project.state !== 'paused' && project.state !== 'archived'
  return <main className={`${styles.page} ${font.className}`}><div className={styles.container}>
    <Link className={styles.back} href="/motore/studio">← Torna allo Studio</Link>
    <header className={styles.projectHeader}>
      <h1>Progetto</h1>
      <div className={styles.badges}>
        <span className={`${styles.badge} ${styles.phaseBadge}`}>{PHASE_LABELS[project.phase]}</span>
        <span className={styles.badge}>{STATE_LABELS[project.state]}</span>
      </div>
      <StateControls projectId={id} state={project.state} />
      {!workable && <p className={styles.reviewNote}>{project.state === 'paused' ? 'Progetto in pausa: riprendilo per continuare a lavorarci.' : 'Progetto archiviato: riaprilo per continuare a lavorarci.'}</p>}
    </header>
    <ul className={styles.phases}>{PROJECT_PHASES.map((phase, i) => {
      const current = phase === project.phase
      const groups = groupsForPhase(phase, artifacts)
      const phaseCheckpoints = checkpoints.filter(checkpoint => checkpoint.phase === phase)
      return <li key={phase} className={`${styles.phase} ${current ? styles.phaseActive : ''}`} aria-current={current ? 'step' : undefined}>
        <span className={styles.phaseStep}>Fase {i + 1}</span>
        <h2 className={styles.phaseLabel}>{PHASE_LABELS[phase]}</h2>
        {current && <span className={styles.phaseCurrent}>Fase attuale</span>}
        <div className={styles.phaseGroups}>
          {groups.length === 0
            ? <span className={styles.phaseNote}>Nessun artefatto ancora.</span>
            : groups.map(([kind, versions]) => {
                const [currentVersion, ...history] = versions
                return <div key={kind} className={styles.artifactGroup}>
                  <div className={styles.artifactHead}><span className={styles.artifactKind}>{kind}</span><span className={styles.artifactVer}>versione {currentVersion.version}</span></div>
                  {currentVersion.title && <p className={styles.artifactTitle}>{currentVersion.title}</p>}
                  <ArtifactBody artifact={currentVersion} />
                  <span className={styles.artifactMeta}>Aggiornato il {fmtDate(currentVersion.created_at)}</span>
                  {history.length > 0 && <details className={styles.artifactHistory}>
                    <summary>Storico ({history.length})</summary>
                    <ul>{history.map(version => <li key={version.id}>
                      <span className={styles.artifactMeta}>Versione {version.version} — {fmtDate(version.created_at)}</span>
                      {version.title && <p className={styles.artifactTitle}>{version.title}</p>}
                      <ArtifactBody artifact={version} />
                    </li>)}</ul>
                  </details>}
                </div>
              })}
          {workable && <AddArtifact projectId={id} phase={phase} />}
        </div>
        {current && workable && <ReviewPanel projectId={id} isLast={i === PROJECT_PHASES.length - 1} />}
        {phaseCheckpoints.length > 0 && <details className={styles.checkpoints}>
          <summary>Revisioni ({phaseCheckpoints.length})</summary>
          <ul>{phaseCheckpoints.map(checkpoint => <li key={checkpoint.id}>
            <span className={`${styles.decision} ${checkpoint.decision === 'approvato' ? styles.decisionApproved : styles.decisionChanges}`}>{DECISION_LABELS[checkpoint.decision]}</span>
            <span className={styles.artifactMeta}>{fmtDate(checkpoint.created_at)}</span>
            {checkpoint.feedback && <p className={styles.checkpointFeedback}>{checkpoint.feedback}</p>}
          </li>)}</ul>
        </details>}
      </li>
    })}</ul>
    <p className={styles.projectLinks}><Link className={styles.link} href={`/motore/lavagna/scheda?id=${project.contact_id}`}>Vai alla scheda contatto →</Link></p>
  </div></main>
}
