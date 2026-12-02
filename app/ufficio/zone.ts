// ============================================================================
// ZONE CLICCABILI DELL'UFFICIO
// ----------------------------------------------------------------------------
// Qui stanno TUTTE le percentuali delle zone cliccabili, sia della mappa
// (la homepage "/") sia dello zoom della stanza Motore (/ufficio/motore).
//
// Ci sono due tipi di zona, entrambi in PERCENTUALE rispetto all'immagine.
//
// 1) RETTANGOLO (usato nella mappa). Si descrive con:
//   - sinistra: distanza dal bordo sinistro dell'immagine (0 = bordo sinistro)
//   - alto:     distanza dal bordo superiore dell'immagine (0 = bordo in alto)
//   - larghezza: quanto è largo il rettangolo
//   - altezza:   quanto è alto il rettangolo
//
// Esempio: una zona tra il 18% e il 45% della larghezza ha
//   sinistra: 18, larghezza: 45 - 18 = 27
//
// 2) POLIGONO (usato nello zoom Motore, per i mobili in prospettiva).
//   Si descrive con "forma": l'elenco dei vertici, ognuno scritto come
//   "X% Y%" e separati da virgole. È esattamente quello che va dentro
//   clip-path: polygon(...). Puoi aggiungere o togliere vertici.
//
// Se "link" manca, la zona non porta da nessuna parte (e non è cliccabile).
// Con apre: 'sophie' la zona non cambia pagina: apre il pannello della chat di Sophie.
//
// CARTELLINO (facoltativo): il nome della stanza scritto sopra la mappa.
//   cartellino: { sinistra: 38, alto: 34 } → il CENTRO del cartellino sta al
//   38% della larghezza e al 34% dell'altezza dell'immagine.
//   Il testo del cartellino NON sta qui: sta in testi/mappa.json, sotto il "nome" della zona.
//
// Suggerimento: apri la pagina con ?debug=1 alla fine dell'indirizzo
// (es. /?debug=1) per vedere i rettangoli colorati mentre ritocchi i numeri.
// ============================================================================

export type Zona = {
  nome: string // testo mostrato in modalità debug (e letto dagli screen reader)
  link?: string // pagina in cui si va cliccando la zona (facoltativo)
  apre?: 'sophie' // invece di un link: apre il pannello della chat di Sophie
  colore: string // colore della zona in modalità debug
  // Per un RETTANGOLO:
  sinistra?: number // in %
  alto?: number // in %
  larghezza?: number // in %
  altezza?: number // in %
  // Per un POLIGONO:
  forma?: string // vertici del clip-path, es. '10% 20%, 30% 20%, 20% 40%'
  // Cartellino con il nome della stanza (posizione del suo centro, in %):
  cartellino?: { sinistra: number; alto: number }
}

// ---------------------------------------------------------------------------
// MAPPA DELL'INTERO PIANO (ufficio.png)
// ---------------------------------------------------------------------------
export const zoneMappa: Zona[] = [
  {
    // Stanza in alto a sinistra, quella con la grande lavagna scura
    nome: 'Motore',
    link: '/ufficio/motore',
    sinistra: 18, // dal 18%...
    alto: 12, // dal 12%...
    larghezza: 27, // ...fino al 45% della larghezza (45 - 18)
    altezza: 28, // ...fino al 40% dell'altezza (40 - 12)
    colore: 'rgba(255, 64, 129, 0.35)',
    cartellino: { sinistra: 38, alto: 34.5 }, // sulla targhetta di legno all'ingresso
  },
  {
    // Stanza in alto a destra, con la grande libreria e la bacheca di sughero.
    // Ancora senza pagina: non è cliccabile. Quando ci sarà, aggiungi il link.
    nome: 'Laboratorio',
    sinistra: 55, // dal 55%...
    alto: 8, // dall'8%...
    larghezza: 33, // ...fino all'88% della larghezza (88 - 55)
    altezza: 32, // ...fino al 40% dell'altezza (40 - 8)
    colore: 'rgba(33, 150, 243, 0.35)',
    cartellino: { sinistra: 62, alto: 35 }, // sulla targhetta di legno all'ingresso
  },
  {
    // Stanza in basso a sinistra, con la stampante e la bacheca a quadretti.
    // Ancora senza pagina: non è cliccabile. Quando ci sarà, aggiungi il link.
    nome: 'Pinterest',
    sinistra: 9, // dal 9%...
    alto: 42, // dal 42%...
    larghezza: 31, // ...fino al 40% della larghezza (40 - 9)
    altezza: 32, // ...fino al 74% dell'altezza (74 - 42)
    colore: 'rgba(76, 175, 80, 0.35)',
    cartellino: { sinistra: 33.5, alto: 51 }, // sulla targhetta di legno all'ingresso
  },
  {
    // Stanza in basso a destra, con il computer e i quadri verdi.
    // Ancora senza pagina: non è cliccabile. Quando ci sarà, aggiungi il link.
    nome: 'Operatività',
    sinistra: 61, // dal 61%...
    alto: 46, // dal 46%...
    larghezza: 31, // ...fino al 92% della larghezza (92 - 61)
    altezza: 34, // ...fino all'80% dell'altezza (80 - 46)
    colore: 'rgba(255, 152, 0, 0.35)',
    cartellino: { sinistra: 66.5, alto: 55 }, // sulla targhetta di legno all'ingresso
  },
  {
    // Caffetteria, in basso al centro: il bancone con Sophie (la barista)
    nome: 'Sophie',
    apre: 'sophie',
    sinistra: 41, // dal 41%...
    alto: 58, // dal 58%...
    larghezza: 19, // ...fino al 60% della larghezza (60 - 41)
    altezza: 22, // ...fino all'80% dell'altezza (80 - 58)
    colore: 'rgba(156, 39, 176, 0.35)',
  },
]

// ---------------------------------------------------------------------------
// ZOOM DELLA STANZA MOTORE (motore.png)
// ---------------------------------------------------------------------------
// ORDINE: le zone sono disegnate nell'ordine della lista, quindi quelle più in
// basso stanno SOPRA. La lavagna è la prima (sta sotto a tutte): dove le forme
// si toccano vince il mobile più piccolo.
export const zoneMotore: Zona[] = [
  {
    nome: 'Lavagna',
    link: '/motore/lavagna', // pannello "Lavagna contatti" (outreach)
    forma: '25.5% 43.9%, 54.6% 29.3%, 54.6% 12.6%, 25.3% 28.3%, 25.4% 36.8%',
    colore: 'rgba(255, 64, 129, 0.4)',
  },
  {
    // Il tavolo centrale: apre lo Studio (progetti di Design Outreach).
    // POLIGONO STIMATO: da rifinire visivamente con ?debug=1 sulla stanza Motore.
    nome: 'Tavolo',
    link: '/motore/studio',
    forma: '40.5% 63%, 46% 57%, 57% 49.5%, 66% 49.5%, 71.5% 55%, 69% 62%, 58% 70%, 49.5% 75%, 42% 70%',
    colore: 'rgba(0, 150, 136, 0.45)',
  },
  {
    nome: 'Scrivania',
    link: '/motore/scrivania',
    forma: '41.6% 51.9%, 50.7% 47.5%, 51.1% 39.3%, 47.6% 36.4%, 34.2% 43.1%, 34.3% 50.9%, 37.8% 54.2%',
    colore: 'rgba(33, 150, 243, 0.45)',
  },
  {
    nome: 'Cassettiera sinistra',
    link: '/motore/template',
    forma: '23.2% 56.2%, 26.4% 59.2%, 34.0% 55.3%, 34.0% 48.3%, 31.0% 45.3%, 23.3% 49.1%',
    colore: 'rgba(76, 175, 80, 0.45)',
  },
  {
    nome: 'Cassettiera destra',
    link: '/motore/prototipi',
    forma: '53.7% 45.6%, 51.0% 43.2%, 51.3% 39.6%, 50.1% 38.2%, 50.1% 35.8%, 56.9% 32.4%, 59.9% 35.5%, 59.8% 42.6%, 57.4% 43.7%',
    colore: 'rgba(255, 152, 0, 0.45)',
  },
  {
    nome: 'Armadio',
    link: '/motore/grezzi', // pannello "Contatti grezzi"
    forma: '74.0% 18.1%, 71.3% 19.4%, 71.4% 42.1%, 83.2% 51.5%, 83.2% 25.1%, 78.2% 21.6%',
    colore: 'rgba(156, 39, 176, 0.45)',
  },
]
