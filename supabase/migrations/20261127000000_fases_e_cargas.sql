create table if not exists bt_fase (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fase text not null check (fase in ('adaptacao', 'volume', 'forca', 'leve')),
  inicio date not null,
  rodada int not null default 0,
  regioes_dor text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists bt_carga (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  treino_slug text not null,
  exercicio text not null,
  data date not null,
  carga_kg numeric(6, 2),
  series_feitas int not null default 0,
  series_previstas int not null,
  updated_at timestamptz not null default now(),
  unique (user_id, treino_slug, exercicio, data)
);

create index if not exists bt_carga_user_exercicio_data on bt_carga (user_id, exercicio, data desc);

alter table bt_fase enable row level security;
create policy "bt_fase_owner" on bt_fase
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table bt_carga enable row level security;
create policy "bt_carga_owner" on bt_carga
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on bt_fase from anon;
revoke all on bt_carga from anon;
