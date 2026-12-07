import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { listProjectsForOverview, PHASE_LABELS, STATE_LABELS, type ProjectOverviewItem } from '@/lib/design-outreach'
import styles from './studio.module.css'

export const metadata: Metadata = {
  title: 'Studio | Quartier generale',
  description: 'Lo Studio: i progetti di Design Outreach in corso.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { colorScheme: 'light', themeColor: '#f7f5f2' }
export const dynamic = 'force-dynamic'

// Una card progetto: azienda, badge fase + stato, ultimo aggiornamento, i due link.
// `attention` aggiunge solo un accento corallo (bordo sinistro), mai una grande area.
function ProjectCard({ project, attention = false }: { project: ProjectOverviewItem; attention?: boolean }) {
  return <li className={`${styles.card} ${attention ? styles.cardAttention : ''}`}>
    <h2 className={styles.company}>{project.contact_name || 'Azienda non indicata'}</h2>
    <div className={styles.badges}>
      <span className={`${styles.badge} ${styles.phaseBadge}`}>{PHASE_LABELS[project.phase]}</span>
      <span className={styles.badge}>{STATE_LABELS[project.state]}</span>
    </div>
    <p className={styles.meta}>Ultimo aggiornamento: {project.latest_update?.trim() ? project.latest_update : '—'}</p>
    <div className={styles.cardLinks}>
      <Link className={styles.link} href={`/motore/studio/progetto?id=${project.id}`}>Apri il progetto →</Link>
      <Link className={styles.link} href={`/motore/lavagna/scheda?id=${project.contact_id}`}>Scheda contatto</Link>
    </div>
  </li>
}

// Una sezione con occhiello: renderizzata solo se ha progetti.
function Section({ title, items, attention = false }: { title: string; items: ProjectOverviewItem[]; attention?: boolean }) {
  if (items.length === 0) return null
  return <section className={styles.section}>
    <h2 className={`${styles.sectionTitle} ${attention ? styles.sectionTitleAttention : ''}`}>{title}</h2>
    <ul className={styles.list}>{items.map(project => <ProjectCard key={project.id} project={project} attention={attention} />)}</ul>
  </section>
}

export default async function StudioPage() {
  let projects: ProjectOverviewItem[]
  try {
    projects = await listProjectsForOverview()
  } catch {
    return <main className={styles.page}><div className={styles.container}>
      <Link className={styles.back} href="/ufficio/motore">← Torna alla stanza Motore</Link>
      <p className={styles.eyebrow}>Quartier generale / Motore</p>
      <h1 className={styles.title}>Studio</h1>
      <p className={styles.notice} role="alert">Non riusciamo a caricare i progetti in questo momento. Riprova tra poco.</p>
    </div></main>
  }

  // Gruppi nell'ordine del piano; ogni progetto finisce in un solo gruppo.
  const attenzione = projects.filter(project => project.needsAttention)
  const inCorso = projects.filter(project => !project.needsAttention && project.state !== 'paused' && project.state !== 'archived')
  const inPausa = projects.filter(project => project.state === 'paused')
  const archiviati = projects.filter(project => project.state === 'archived')

  return <main className={styles.page}><div className={styles.container}>
    <Link className={styles.back} href="/ufficio/motore">← Torna alla stanza Motore</Link>
    <p className={styles.eyebrow}>Quartier generale / Motore</p>
    <h1 className={styles.title}>Studio</h1>
    {projects.length === 0
      ? <div className={styles.empty}>Ancora nessun progetto. Avvia un Design Outreach dalla scheda di un contatto.</div>
      : <div className={styles.groups}>
          <Section title="Richiedono la tua attenzione" items={attenzione} attention />
          <Section title="In corso" items={inCorso} />
          <Section title="In pausa" items={inPausa} />
          <Section title="Archiviati" items={archiviati} />
        </div>}
  </div></main>
}
