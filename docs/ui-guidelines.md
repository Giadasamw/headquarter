# Linee guida UI — Design system HQ

Il quartier generale ha un look unico: un tema **chiaro e caldo**, editoriale, con
titoli serif e un solo accento corallo. Finora ogni pannello ridichiarava a mano gli
stessi colori in cima al proprio `*.module.css`. Questo documento è la fonte unica
delle regole; i valori vivono come token `--hq-*` in [`app/globals.css`](../app/globals.css).

Regola d'oro: **niente misure o colori a caso.** Se un valore non è tra i token qui
sotto, quasi sempre la risposta è usare il token più vicino, non inventarne uno nuovo.

HQ è un tema chiaro unico: **nessuna variante dark** per i token `--hq-*`.

---

## Palette

| Token           | Valore    | Quando usarlo |
|-----------------|-----------|---------------|
| `--hq-canvas`   | `#f7f5f2` | Sfondo della pagina e delle card. La "tela" calda di base. |
| `--hq-surface`  | `#ffffff` | Superficie bianca per livelli che devono staccarsi dalla tela (es. menu, popover). I pannelli attuali usano `--hq-canvas` anche per le card; usa `surface` solo se serve davvero il bianco. |
| `--hq-ink`      | `#242321` | Testo principale; riempimento dei bottoni primari e dei badge pieni. |
| `--hq-muted`    | `#56524d` | Testo secondario: occhielli, meta, etichette dei campi, note. |
| `--hq-line`     | `#d8d4ce` | Bordi di card e campi, divisori. |
| `--hq-coral`    | `#ff9473` | **Accento, solo su piccole superfici**: bordi sinistri, pallini di stato, sfondi tenui via `color-mix`, anelli di focus secondari. **Mai** come fondo di grandi aree. |
| `--hq-success`  | `#32815a` | Esito positivo: fase approvata, messaggio in uscita. |
| `--hq-focus`    | `#315fd5` | Anello di focus visibile (vedi sotto). |

Il corallo tenue dietro le superfici "in evidenza" (card prossima azione, aside) si
ottiene mescolando con la tela, non usando il corallo pieno:

```css
background: color-mix(in srgb, var(--hq-canvas) 86%, var(--hq-coral));
```

---

## Scala tipografica

Famiglie: titoli in serif (`--hq-font-serif`: Georgia, Cambria, serif); interfaccia/
corpo con lo stack di sistema o `--hq-font-sans` dove serve il sans del brand.

| Livello           | Specifica |
|-------------------|-----------|
| Titolo pagina     | serif ~`40px`/`1.2`, `letter-spacing: -.02em` |
| Titolo sezione    | serif ~`22px` (fino a `24px` per la frase in evidenza) |
| Occhiello/etichetta | `13px`, `uppercase`, `letter-spacing: .12em`, colore `--hq-muted` |
| Corpo             | `16px`, `line-height` 1.5–1.7 |
| Meta              | `13px`, colore `--hq-muted` |

**Un solo livello di grassetto.** Il peso 500 è l'unico "forte"; per enfasi usa serif,
colore o dimensione, non pesi multipli.

### Nota sul font sans (`--hq-font-sans`)

Bricolage Grotesque è caricato con `next/font/google` in
[`app/layout.tsx`](../app/layout.tsx) **senza** l'opzione `variable:`, quindi non
espone alcuna variabile CSS: è applicato solo tramite `bricolage.className` alla chat
di Sophie. Il token `--hq-font-sans` nomina perciò la famiglia con un fallback di
sistema, senza reimportare nulla. Nessun pannello usa oggi questo token.
Se in futuro si vuole che i pannelli usino davvero Bricolage via token, aggiungere
`variable: '--font-bricolage'` al loader nel layout e collegare qui quella variabile
(cambiamento separato, fuori da questo passo puramente additivo).

---

## Scala spazi

Base **4px**. Usa solo questi passi (gap, margin, padding):

| Token         | Valore |
|---------------|--------|
| `--hq-space-1`| `4px`  |
| `--hq-space-2`| `8px`  |
| `--hq-space-3`| `12px` |
| `--hq-space-4`| `16px` |
| `--hq-space-5`| `24px` |
| `--hq-space-6`| `32px` |
| `--hq-space-7`| `48px` |

Niente misure a caso: se un margine non è un passo della scala, allinealo al più vicino.

---

## Raggi

| Token               | Valore   | Uso |
|---------------------|----------|-----|
| `--hq-radius-card`  | `20px`   | Card, contenitori, riquadri. |
| `--hq-radius-field` | `12px`   | Campi form, select, gruppi piccoli. |
| `--hq-radius-pill`  | `9999px` | Bottoni a pillola, badge, pallini di stato. |

---

## Pattern dei componenti

- **Card** — bordo `1px solid var(--hq-line)`, raggio `--hq-radius-card`, fondo
  `--hq-canvas`, ombra minima. Struttura: occhiello (etichetta muted uppercase) →
  titolo → contenuto → azioni.
- **Bottone pillola primario** — fondo pieno `--hq-ink`, testo `--hq-canvas`, bordo
  `1px solid var(--hq-ink)`, raggio `--hq-radius-pill`, padding ~`10px 20px`.
- **Bottone pillola secondario** — fondo trasparente, testo e bordo `--hq-ink`, stesso
  raggio e padding del primario.
- **Badge / pillola di stato** — bordo `1px solid var(--hq-line)`, raggio
  `--hq-radius-pill`, testo `--hq-muted`. Varianti con fondo tenue via `color-mix`
  (corallo per l'accento, `--hq-success` per l'esito positivo).
- **Campo form** — etichetta sopra (colonna), campo a tutta larghezza; bordo
  `--hq-line`, raggio `--hq-radius-field`, fondo `--hq-canvas`.
- **Occhiello di sezione** — `13px` uppercase, `letter-spacing: .12em`, colore
  `--hq-muted`; introduce card e sezioni.
- **Disclosure "+ Aggiungi"** — un form che parte chiuso e si apre al click (vedi
  `AddArtifact` nello Studio): mantiene le pagine pulite mostrando il modulo solo su
  richiesta.

---

## Focus visibile

Ogni elemento interattivo deve avere un focus visibile con `--hq-focus`:

```css
:is(a, button, select, input, textarea, summary):focus-visible {
  outline: 2px solid var(--hq-focus);
  outline-offset: 2px;
}
```

Il corallo può fare da anello di focus secondario su controlli già scuri/colorati,
dove l'azzurro contrasterebbe meno.
