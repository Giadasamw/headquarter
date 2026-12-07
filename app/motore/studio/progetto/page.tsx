import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getProject, listArtifacts, listCheckpoints, isMockArtifact, isApprovalStale, latestApproval, PROJECT_PHASES, PHASE_LABELS, STATE_LABELS, DECISION_LABELS, type Artifact, type Checkpoint } from '@/lib/design-outreach'
import { AddArtifact } from './add-artifact'
import { ReviewPanel } from './review-panel'
import { StateControls } from './state-controls'
import styles from './progetto.module.css'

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

// Elenco degli artefatti di una fase (corrente + storico per versione). Usato sia nella
// fase attuale sia nel corpo espanso delle fasi passate, così la presentazione è identica.
function ArtifactGroups({ groups }: { groups: [string, Artifact[]][] }) {
  if (groups.length === 0) return <p className={styles.sectionNote}>Nessun artefatto ancora.</p>
  return <>{groups.map(([kind, versions]) => {
    const [currentVersion, ...history] = versions
    return <div key={kind} className={styles.artifactGroup}>
      <div className={styles.artifactHead}>
        <span className={styles.artifactKindWrap}>
          <span className={styles.artifactKind}>{kind}</span>
          {isMockArtifact(currentVersion) && <span className={styles.mockBadge}>SIMULATO</span>}
        </span>
        <span className={styles.artifactVer}>versione {currentVersion.version}</span>
      </div>
      {currentVersion.title && <p className={styles.artifactTitle}>{currentVersion.title}</p>}
      <ArtifactBody artifact={currentVersion} />
      <span className={styles.artifactMeta}>Aggiornato il {fmtDate(currentVersion.created_at)}</span>
      {history.length > 0 && <details className={styles.artifactHistory}>
        <summary>Storico ({history.length})</summary>
        <ul>{history.map(version => <li key={version.id}>
          <span className={styles.artifactMeta}>Versione {version.version} — {fmtDate(version.created_at)}{isMockArtifact(version) && <> <span className={styles.mockBadge}>SIMULATO</span></>}</span>
          {version.title && <p className={styles.artifactTitle}>{version.title}</p>}
          <ArtifactBody artifact={version} />
        </li>)}</ul>
      </details>}
    </div>
  })}</>
}

// Storico delle revisioni di una fase (più recente prima).
function CheckpointHistory({ items }: { items: Checkpoint[] }) {
  if (items.length === 0) return null
  return <details className={styles.checkpoints}>
    <summary>Revisioni ({items.length})</summary>
    <ul>{items.map(checkpoint => <li key={checkpoint.id}>
      <span className={`${styles.decision} ${checkpoint.decision === 'approvato' ? styles.decisionApproved : styles.decisionChanges}`}>{DECISION_LABELS[checkpoint.decision]}</span>
      <span className={styles.artifactMeta}>{fmtDate(checkpoint.created_at)}</span>
      {checkpoint.feedback && <p className={styles.checkpointFeedback}>{checkpoint.feedback}</p>}
    </li>)}</ul>
  </details>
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

  const currentIndex = PROJECT_PHASES.indexOf(project.phase)
  // Un progetto in pausa o archiviato non è lavorabile: niente aggiunta artefatti né revisione.
  const workable = project.state !== 'paused' && project.state !== 'archived'

  return <main className={styles.page}><div className={styles.container}>
    <Link className={styles.back} href="/motore/studio">← Torna allo Studio</Link>

    <header className={styles.header}>
      <h1 className={styles.title}>Progetto</h1>
      <div className={styles.badges}>
        <span className={`${styles.badge} ${styles.phaseBadge}`}>{PHASE_LABELS[project.phase]}</span>
        <span className={styles.badge}>{STATE_LABELS[project.state]}</span>
      </div>
      <StateControls projectId={id} state={project.state} />
      {!workable && <p className={styles.pausedNote}>{project.state === 'paused' ? 'Progetto in pausa: riprendilo per continuare a lavorarci.' : 'Progetto archiviato: riaprilo per continuare a lavorarci.'}</p>}
    </header>

    <ol className={styles.timeline}>{PROJECT_PHASES.map((phase, i) => {
      const groups = groupsForPhase(phase, artifacts)
      const phaseCheckpoints = checkpoints.filter(checkpoint => checkpoint.phase === phase)
      const phaseArtifactCount = artifacts.filter(artifact => artifact.phase === phase).length
      // L'ultima approvazione della fase è "non più valida" se dopo di essa è arrivata
      // una versione nuova in questa fase o in una a monte. Solo calcolo, niente scritture.
      const lastApproval = latestApproval(phaseCheckpoints)
      const approvalStale = lastApproval ? isApprovalStale(lastApproval, artifacts) : false
      const step = <span className={styles.phaseStep}>Fase {i + 1}</span>
      const label = <h2 className={styles.phaseLabel}>{PHASE_LABELS[phase]}</h2>

      // Fase futura: solo etichetta spenta, non interattiva.
      if (i > currentIndex) {
        return <li key={phase} className={`${styles.phase} ${styles.phaseFuture}`} aria-disabled="true">{step}{label}</li>
      }

      // Fase passata: riga-riassunto espandibile (chiusa di default).
      if (i < currentIndex) {
        return <li key={phase}>
          <details className={`${styles.phase} ${styles.phasePast}`}>
            <summary>
              {step}{label}
              <span className={`${styles.decision} ${styles.decisionApproved}`}>Approvata</span>
              {approvalStale && <span className={styles.staleBadge}>Approvazione non più valida</span>}
              <span className={styles.pastMeta}>{phaseArtifactCount} {phaseArtifactCount === 1 ? 'artefatto' : 'artefatti'}</span>
            </summary>
            <div className={styles.pastBody}>
              <ArtifactGroups groups={groups} />
              <CheckpointHistory items={phaseCheckpoints} />
            </div>
          </details>
        </li>
      }

      // Fase attuale: espansa e lavorabile, con accento corallo.
      return <li key={phase} className={`${styles.phase} ${styles.phaseCurrent}`} aria-current="step">
        {step}{label}
        <span className={styles.currentMark}>Fase attuale</span>
        {approvalStale && <span className={styles.staleBadge}>Approvazione non più valida</span>}

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Artefatti</h3>
          <ArtifactGroups groups={groups} />
          {workable && <AddArtifact projectId={id} phase={phase} />}
        </section>

        {workable && <ReviewPanel projectId={id} isLast={i === PROJECT_PHASES.length - 1} />}

        <CheckpointHistory items={phaseCheckpoints} />
      </li>
    })}</ol>

    <p className={styles.projectLinks}><Link className={styles.link} href={`/motore/lavagna/scheda?id=${project.contact_id}`}>Vai alla scheda contatto →</Link></p>
  </div></main>
}
