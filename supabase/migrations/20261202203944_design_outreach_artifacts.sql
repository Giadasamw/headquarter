create table public.design_outreach_artifacts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.design_outreach_projects(id) on delete restrict,
  phase text not null check (phase in ('ricerca', 'strategia', 'prototipo', 'proposta')),
  kind text not null,                    -- tipo di artefatto, testo libero (es. diagnosi, strategia, nota, moodboard)
  title text,
  body text,                             -- contenuto testuale
  url text,                              -- link (per artefatto di tipo link)
  version integer not null check (version >= 1),
  created_at timestamptz not null default now(),
  unique (project_id, phase, kind, version),
  -- un artefatto e' di tipo testo (body) O link (url): almeno uno dei due presente
  check (body is not null or url is not null)
);
alter table public.design_outreach_artifacts enable row level security;
