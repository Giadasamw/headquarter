-- Stale approvals (M2.3): snapshot delle versioni artefatto al momento dell'approvazione.
-- Additiva: UNA colonna jsonb nullable. Nessun default, nessuna riga riscritta.
-- I checkpoint esistenti restano NULL e sono trattati come "non valutabili" (mai stale).
-- RLS è già attiva sulla tabella; una ADD COLUMN non la modifica.
alter table public.design_outreach_checkpoints
  add column if not exists approved_versions jsonb;
