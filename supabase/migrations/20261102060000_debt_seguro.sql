-- Valor mensual del seguro asociado a cada deuda (opcional, por defecto 0).
alter table public.debts
  add column if not exists seguro numeric(12, 2) not null default 0;
