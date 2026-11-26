create extension if not exists "pgcrypto";

-- Usuarios (reemplaza auth.users + profiles)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  nombre text,
  moneda char(3) not null default 'COP',
  dia_pago smallint not null default 25 check (dia_pago between 1 and 31),
  onboarding_visto boolean not null default false,
  email_verified boolean not null default true,
  creado_en timestamptz not null default now()
);

create table if not exists public.mfa_factors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  secret text not null,
  friendly_name text,
  status text not null check (status in ('unverified', 'verified')) default 'unverified',
  creado_en timestamptz not null default now()
);

create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  used boolean not null default false,
  creado_en timestamptz not null default now()
);

-- Finanzas
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  nombre text not null,
  tipo text not null check (tipo in ('efectivo', 'banco', 'tarjeta', 'ahorro')),
  saldo_inicial numeric(12, 2) not null default 0,
  creado_en timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  nombre text not null,
  tipo text not null check (tipo in ('ingreso', 'gasto')),
  icono text
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  cuenta_destino_id uuid references public.accounts (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  bolsillo_id uuid,
  monto numeric(12, 2) not null check (monto > 0),
  tipo text not null check (tipo in ('ingreso', 'gasto', 'transferencia')),
  fecha date not null default current_date,
  nota text,
  creado_en timestamptz not null default now(),
  constraint transactions_transferencia_check check (
    (tipo = 'transferencia' and cuenta_destino_id is not null and cuenta_destino_id <> account_id and category_id is null)
    or (tipo <> 'transferencia' and cuenta_destino_id is null)
  )
);
create index if not exists transactions_user_fecha_idx on public.transactions (user_id, fecha desc);

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  nombre text not null,
  grupo text not null check (grupo in ('Gastos fijos', 'Gastos variables', 'Deudas', 'Ahorros')),
  categoria_id uuid references public.categories (id) on delete set null,
  tipo_monto text not null check (tipo_monto in ('valor', 'porcentaje')),
  valor numeric(12, 2) not null check (valor >= 0),
  activo boolean not null default true,
  orden integer not null default 0,
  debt_id uuid references public.debts (id) on delete set null,
  goal_id uuid references public.goals (id) on delete set null,
  creado_en timestamptz not null default now()
);

create table if not exists public.budget_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  mes date not null,
  plan_item_id uuid references public.plan_items (id) on delete set null,
  nombre text not null,
  grupo text not null check (grupo in ('Gastos fijos', 'Gastos variables', 'Deudas', 'Ahorros')),
  categoria_id uuid references public.categories (id) on delete set null,
  tipo_monto text not null check (tipo_monto in ('valor', 'porcentaje')),
  valor numeric(12, 2) not null check (valor >= 0),
  monto numeric(12, 2) not null check (monto >= 0),
  transaction_id uuid references public.transactions (id) on delete set null,
  metodo_pago text,
  bolsillo_id uuid,
  debt_id uuid,
  goal_id uuid,
  unique (user_id, plan_item_id, mes)
);

create table if not exists public.salario_historial (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  desde date not null,
  monto numeric(12, 2) not null check (monto >= 0),
  creado_en timestamptz not null default now()
);
create index if not exists salario_historial_user_desde_idx on public.salario_historial (user_id, desde desc, creado_en desc);

create table if not exists public.ingresos_adicionales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  mes date not null,
  nombre text not null,
  monto numeric(12, 2) not null,
  creado_en timestamptz not null default now()
);

create table if not exists public.bolsillos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  nombre text not null,
  saldo numeric(12, 2) not null default 0,
  creado_en timestamptz not null default now()
);

create table if not exists public.shortcut_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  token_hash text not null,
  cuenta_id uuid references public.accounts (id) on delete set null,
  nombre text not null,
  ultimo_uso timestamptz,
  creado_en timestamptz not null default now()
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  nombre text not null,
  monto_total numeric(12, 2) not null,
  tasa_interes numeric(12, 2) not null default 0,
  cuotas integer not null,
  cuota_mensual numeric(12, 2) not null default 0,
  seguro numeric(12, 2) not null default 0,
  fecha_inicio date,
  saldo_pendiente numeric(12, 2) not null,
  plan_item_id uuid references public.plan_items (id) on delete set null,
  abonos jsonb not null default '[]'::jsonb,
  creado_en timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  nombre text not null,
  objetivo numeric(12, 2) not null check (objetivo > 0),
  ahorrado numeric(12, 2) not null default 0 check (ahorrado >= 0),
  fecha_meta date,
  creado_en timestamptz not null default now()
);

-- Categorías predefinidas (user_id null)
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Salario', 'ingreso', '💼' where not exists (select 1 from public.categories where user_id is null and nombre='Salario');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Otros ingresos', 'ingreso', '💰' where not exists (select 1 from public.categories where user_id is null and nombre='Otros ingresos');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Alimentación', 'gasto', '🍽️' where not exists (select 1 from public.categories where user_id is null and nombre='Alimentación');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Transporte', 'gasto', '🚌' where not exists (select 1 from public.categories where user_id is null and nombre='Transporte');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Vivienda', 'gasto', '🏠' where not exists (select 1 from public.categories where user_id is null and nombre='Vivienda');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Servicios', 'gasto', '💡' where not exists (select 1 from public.categories where user_id is null and nombre='Servicios');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Salud', 'gasto', '🩺' where not exists (select 1 from public.categories where user_id is null and nombre='Salud');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Entretenimiento', 'gasto', '🎬' where not exists (select 1 from public.categories where user_id is null and nombre='Entretenimiento');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Compras', 'gasto', '🛍️' where not exists (select 1 from public.categories where user_id is null and nombre='Compras');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Otros gastos', 'gasto', '📦' where not exists (select 1 from public.categories where user_id is null and nombre='Otros gastos');
insert into public.categories (user_id, nombre, tipo, icono)
select null, 'Ahorro', 'gasto', '🐷' where not exists (select 1 from public.categories where user_id is null and nombre='Ahorro');
