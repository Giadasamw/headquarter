// Lo Studio, aperto dal tavolo nella stanza Motore, resta dentro il pannello pop-up.
// La pagina originale resta identica: qui viene solo "incorniciata".
import StudioPage from '@/app/motore/studio/page'
import { PannelloModale } from '@/components/pannello-modale'

export const dynamic = 'force-dynamic'

export default function Pannello() {
  return (
    <PannelloModale>
      <StudioPage />
    </PannelloModale>
  )
}
