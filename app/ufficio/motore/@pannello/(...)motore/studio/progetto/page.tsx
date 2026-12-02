// La pagina di un progetto, aperta dallo Studio o dalla scheda, resta dentro il pannello pop-up.
import ProgettoPage from '@/app/motore/studio/progetto/page'
import { PannelloModale } from '@/components/pannello-modale'

export const dynamic = 'force-dynamic'

export default function Pannello(props: PageProps<'/motore/studio/progetto'>) {
  return (
    <PannelloModale>
      <ProgettoPage searchParams={props.searchParams} />
    </PannelloModale>
  )
}
