create table if not exists bt_treino (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  treino_slug text not null,
  data date not null,
  created_at timestamptz not null default now(),
  unique (user_id, treino_slug, data)
);

create index if not exists bt_treino_user_data on bt_treino (user_id, data desc);

alter table bt_treino enable row level security;
create policy "bt_treino_owner" on bt_treino
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on bt_treino from anon;
