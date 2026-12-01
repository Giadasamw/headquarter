create table public.design_outreach_projects (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null unique references public.contacts(id) on delete restrict,
  phase text not null default 'ricerca'
    check (phase in ('ricerca', 'strategia', 'prototipo', 'proposta')),
  state text not null default 'not_started'
    check (state in ('not_started')),
  next_action text,
  latest_update text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.design_outreach_projects enable row level security;
