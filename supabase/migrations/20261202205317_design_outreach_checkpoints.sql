create table public.design_outreach_checkpoints (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.design_outreach_projects(id) on delete restrict,
  phase text not null check (phase in ('ricerca', 'strategia', 'prototipo', 'proposta')),
  decision text not null check (decision in ('approvato', 'modifiche_richieste')),
  feedback text,
  created_at timestamptz not null default now()
);
alter table public.design_outreach_checkpoints enable row level security;
