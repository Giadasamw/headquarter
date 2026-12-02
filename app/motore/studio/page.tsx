import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { Bricolage_Grotesque } from 'next/font/google'
import { listProjects, PHASE_LABELS, STATE_LABELS } from '@/lib/design-outreach'
import styles from './studio.module.css'

const font = Bricolage_Grotesque({ subsets: ['latin'], weight: ['400', '500'] })
export const metadata: Metadata = {
  title: 'Studio | Quartier generale',
  description: 'Lo Studio: i progetti di Design Outreach in corso.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { colorScheme: 'light', themeColor: '#f7f5f2' }
export const dynamic = 'force-dynamic'

export default async function StudioPage() {
  let projects
  try {
    projects = await listProjects()
  } catch {
    return <main className={`${styles.page} ${font.className}`}><div className={styles.container}><p className={styles.eyebrow}>Quartier generale / Motore</p><h1 className={styles.title}>Studio</h1><p role="alert">Non riusciamo a caricare i progetti in questo momento. Riprova tra poco.</p></div></main>
  }
  return <main className={`${styles.page} ${font.className}`}><div className={styles.container}>
    <Link className={styles.back} href="/ufficio/motore">← Torna alla stanza Motore</Link>
    <p className={styles.eyebrow}>Quartier generale / Motore</p>
    <h1 className={styles.title}>Studio</h1>
    {projects.length === 0
      ? <div className={styles.empty}>Ancora nessun progetto. Avvia un Design Outreach dalla scheda di un contatto.</div>
      : <ul className={styles.list}>{projects.map(project => <li key={project.id} className={styles.row}>
          <h2 className={styles.company}>{project.contact_name || 'Azienda non indicata'}</h2>
          <div className={styles.badges}>
            <span className={`${styles.badge} ${styles.phaseBadge}`}>{PHASE_LABELS[project.phase]}</span>
            <span className={styles.badge}>{STATE_LABELS[project.state]}</span>
          </div>
          <p className={styles.meta}>Ultimo aggiornamento: {project.latest_update?.trim() ? project.latest_update : '—'}</p>
          <div className={styles.rowLinks}>
            <Link className={styles.link} href={`/motore/studio/progetto?id=${project.id}`}>Apri il progetto →</Link>
            <Link className={styles.link} href={`/motore/lavagna/scheda?id=${project.contact_id}`}>Scheda contatto</Link>
          </div>
        </li>)}</ul>}
  </div></main>
}
