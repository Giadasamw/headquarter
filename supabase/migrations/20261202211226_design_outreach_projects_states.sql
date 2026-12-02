-- Allarga i valori ammessi per design_outreach_projects.state.
-- Il vincolo originale e' un check di colonna inline (create table: `state ... check (state in ('not_started'))`),
-- quindi PostgreSQL lo nomina in automatico design_outreach_projects_state_check.
-- Modifica SOLO additiva nei valori ammessi: le righe esistenti ('not_started') restano valide,
-- nessun dato cambia, nessun'altra colonna/tabella toccata.
alter table public.design_outreach_projects drop constraint if exists design_outreach_projects_state_check;
alter table public.design_outreach_projects add constraint design_outreach_projects_state_check
  check (state in ('not_started', 'in_progress', 'awaiting_review', 'awaiting_input', 'paused', 'archived'));
