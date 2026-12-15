-- =====================================================================
-- VIDARI — Pilar Saúde: Médicos, Treinos e Progresso
-- Somente ADICIONA tabelas e colunas novas (não apaga nem muda dados existentes):
--  • health_specialties: especialidades que ela cria e mudanças nas sugeridas
--    (Ginecologista, Dentista, Oftalmologista e Ortopedista vêm no app).
--  • health_pros: profissionais e clínicas (contato, convênio, valor, fotos e documentos).
--  • health_items: consultas, exames, procedimentos e retornos (situação, datas, valores).
--  • fit_exercises: exercícios reutilizáveis (com a demonstração que ela enviar).
--  • fit_sessions: as séries de treino (modalidade, foco do dia, dias da semana, horário,
--    lista de exercícios, hábito ligado). Ex.: Musculação · Quadríceps na segunda.
--  • fit_logs: o histórico do que foi feito em cada treino.
--  • body_checkins: o registro semanal (peso, medidas, fotos por ângulo).
--  • habit_logs ganha "source" e "source_id": quando um treino marca o hábito,
--    fica anotado de onde veio (para desfazer só o que o treino marcou).
--  • pasta privada "midia": aceita também GIF, vídeo curto, HEIC e PDF, até 20 MB
--    (fotos do Progresso ficam no tamanho original).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.health_specialties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- a chave da sugerida do app que esta linha muda; vazio = criada por ela
  builtin_key text check (char_length(builtin_key) <= 60),
  name text not null check (char_length(name) between 1 and 80),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  icon text check (char_length(icon) <= 40),
  hidden boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.health_pros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  -- a chave da especialidade sugerida ou o id da criada por ela
  specialty text check (char_length(specialty) <= 60),
  kind text not null default 'profissional' check (kind in ('profissional', 'clinica')),
  address text check (char_length(address) <= 400),
  phone text check (char_length(phone) <= 120),
  link text check (char_length(link) <= 1000),
  email text check (char_length(email) <= 200),
  whatsapp text check (char_length(whatsapp) <= 60),
  -- CRM, CRO, CREFITO…
  register text check (char_length(register) <= 80),
  -- dias e horários de atendimento
  hours text check (char_length(hours) <= 400),
  coverage text check (coverage is null or coverage in ('convenio', 'particular', 'ambos')),
  plan_name text check (char_length(plan_name) <= 120),
  price numeric(12, 2) check (price is null or price >= 0),
  -- a nota dela para o atendimento (1 a 5)
  rating smallint check (rating is null or rating between 1 and 5),
  notes text check (char_length(notes) <= 4000),
  files text[] not null default '{}' check (cardinality(files) <= 30),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.health_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'consulta' check (kind in ('consulta', 'exame', 'procedimento', 'retorno')),
  name text not null check (char_length(name) between 1 and 200),
  description text check (char_length(description) <= 4000),
  -- motivo ou sintomas
  reason text check (char_length(reason) <= 4000),
  -- preparo (jejum, pedido médico, levar exames…)
  prep text check (char_length(prep) <= 4000),
  -- resultado, diagnóstico ou orientações recebidas
  result text check (char_length(result) <= 8000),
  specialty text check (char_length(specialty) <= 60),
  pro_id uuid references public.health_pros(id) on delete set null,
  coverage text check (coverage is null or coverage in ('convenio', 'particular')),
  -- quando voltar (retorno marcado ou pedido)
  return_on date,
  -- repetir a cada N meses (ao realizar, o app oferece criar o próximo)
  repeat_months smallint check (repeat_months is null or repeat_months between 1 and 120),
  estimated numeric(12, 2) check (estimated is null or estimated >= 0),
  paid numeric(12, 2) check (paid is null or paid >= 0),
  -- dia marcado (agendado) ou dia em que foi feito
  date date,
  time text check (time is null or time ~ '^\d{2}:\d{2}$'),
  deadline date,
  place text check (char_length(place) <= 400),
  notes text check (char_length(notes) <= 4000),
  status text not null default 'preciso_agendar' check (status in ('preciso_pesquisar', 'pesquisando', 'preciso_agendar', 'agendado', 'realizado', 'aguardando_retorno', 'cancelado')),
  files text[] not null default '{}' check (cardinality(files) <= 30),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fit_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  modality text check (char_length(modality) <= 60),
  region text check (char_length(region) <= 80),
  description text check (char_length(description) <= 4000),
  objective text check (char_length(objective) <= 1000),
  -- as demonstrações que ela enviou (GIFs, vídeos curtos e fotos), em ordem: [{ "ref": "midia:...", "type": "gif" | "video" | "imagem", "caption": "" }]
  -- vazio = sem demonstração (o app avisa, nunca inventa)
  media jsonb not null default '[]' check (jsonb_typeof(media) = 'array' and pg_column_size(media) <= 3000000),
  guidance text check (char_length(guidance) <= 4000),
  start_position text check (char_length(start_position) <= 2000),
  steps text[] not null default '{}' check (cardinality(steps) <= 30),
  sets integer check (sets is null or sets between 0 and 100),
  reps text check (char_length(reps) <= 40),
  load text check (char_length(load) <= 40),
  duration text check (char_length(duration) <= 40),
  distance text check (char_length(distance) <= 40),
  rest_sec integer check (rest_sec is null or rest_sec between 0 and 3600),
  notes text check (char_length(notes) <= 4000),
  adaptations text check (char_length(adaptations) <= 4000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fit_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  modality text check (char_length(modality) <= 60),
  -- o foco do dia (ex.: abdômen, quadríceps, série de yoga para a coluna)
  focus text check (char_length(focus) <= 80),
  objective text check (char_length(objective) <= 1000),
  description text check (char_length(description) <= 4000),
  -- 0 = domingo
  weekdays smallint[] not null default '{}' check (cardinality(weekdays) <= 7),
  period text check (char_length(period) <= 40),
  time text check (time is null or time ~ '^\d{2}:\d{2}$'),
  duration_min integer check (duration_min is null or duration_min between 0 and 1440),
  notes text check (char_length(notes) <= 4000),
  -- os exercícios do treino, em ordem: [{ id, exerciseId, sets, reps, load, duration, restSec, notes }]
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and pg_column_size(items) <= 200000),
  -- a ordem dentro de cada dia do plano: { "1": 0, "3": 2 }
  plan_order jsonb not null default '{}' check (jsonb_typeof(plan_order) = 'object'),
  habit_id uuid references public.habits(id) on delete set null,
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid references public.fit_sessions(id) on delete set null,
  -- guardados para o histórico não se perder se o treino mudar ou sair
  session_name text not null default '' check (char_length(session_name) <= 160),
  modality text check (char_length(modality) <= 60),
  date date not null,
  started_at timestamptz,
  finished_at timestamptz,
  seconds integer check (seconds is null or seconds >= 0),
  status text not null default 'concluido' check (status in ('concluido', 'parcial')),
  feeling text check (char_length(feeling) <= 60),
  difficulties text check (char_length(difficulties) <= 4000),
  notes text check (char_length(notes) <= 4000),
  -- o que foi feito de verdade: [{ exerciseId, name, done, skipped, sets: [{ reps, load, done }], notes }]
  entries jsonb not null default '[]' check (jsonb_typeof(entries) = 'array' and pg_column_size(entries) <= 300000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.body_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  weight numeric(6, 2) check (weight is null or weight > 0),
  -- { "cintura": 70.5, "minha medida": 30 }
  measures jsonb not null default '{}' check (jsonb_typeof(measures) = 'object' and pg_column_size(measures) <= 20000),
  -- [{ "angle": "frente", "ref": "midia:..." }]
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and pg_column_size(photos) <= 20000),
  notes text check (char_length(notes) <= 4000),
  extra text check (char_length(extra) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- De onde veio a marcação do hábito (vazio = ela marcou)
alter table public.habit_logs add column if not exists source text check (source is null or char_length(source) <= 40);
alter table public.habit_logs add column if not exists source_id uuid;

create index if not exists health_items_pro_idx on public.health_items (pro_id);
create index if not exists health_items_date_idx on public.health_items (user_id, date);
create index if not exists fit_logs_date_idx on public.fit_logs (user_id, date);
create index if not exists fit_logs_session_idx on public.fit_logs (session_id);
create index if not exists fit_sessions_habit_idx on public.fit_sessions (habit_id);
create index if not exists body_checkins_date_idx on public.body_checkins (user_id, date);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['health_specialties', 'health_pros', 'health_items', 'fit_exercises', 'fit_sessions', 'fit_logs', 'body_checkins'] loop
    execute format('create index if not exists %1$s_user_idx on public.%1$I (user_id)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);
    execute format('create policy "%1$s_select_own" on public.%1$I for select using (user_id = auth.uid())', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_update_own" on public.%1$I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete using (user_id = auth.uid())', t);
    execute format('drop trigger if exists %1$s_touch on public.%1$I', t);
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function public.touch_updated_at()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Pasta privada: fotos, áudio, GIF, vídeo curto e PDF (até 20 MB) ----------
update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm', 'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf']
where id = 'midia';

commit;
