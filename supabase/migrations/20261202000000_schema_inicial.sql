-- =====================================================================
-- Drive-To-PUC - schema inicial
-- Entidades: profiles, vehicles, rides, bookings
-- Regras de negócio (RN01-RN06) aplicadas no banco por triggers, para que
-- nenhum cliente consiga burlar as validações feitas no aplicativo.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.user_role as enum ('MOTORISTA', 'PASSAGEIRO');
create type public.ride_status as enum ('ATIVA', 'CANCELADA', 'CONCLUIDA');
create type public.booking_status as enum ('CONFIRMADA', 'CANCELADA');
create type public.campus as enum ('AREA_I', 'AREA_II', 'AREA_III', 'AREA_IV', 'AREA_V');

-- ---------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 3),
  role public.user_role not null,
  phone text,
  created_at timestamptz not null default now()
);

-- Cria o perfil automaticamente a partir dos metadados enviados no cadastro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', 'Usuário'),
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'PASSAGEIRO'),
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Função auxiliar usada pelas políticas de RLS.
create or replace function public.current_role_is(target public.user_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = target
  );
$$;

-- ---------------------------------------------------------------------
-- Veículos (do motorista)
-- ---------------------------------------------------------------------
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id) on delete cascade,
  brand text not null check (char_length(trim(brand)) >= 2),
  model text not null check (char_length(trim(model)) >= 1),
  color text not null,
  plate text not null check (plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  seats int not null check (seats between 2 and 8),
  created_at timestamptz not null default now(),
  constraint vehicles_plate_unique unique (plate)
);
create index vehicles_driver_idx on public.vehicles (driver_id);

-- ---------------------------------------------------------------------
-- Caronas
-- ---------------------------------------------------------------------
create table public.rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete restrict,
  origin_cep text,
  origin_address text not null check (char_length(trim(origin_address)) >= 3),
  origin_lat double precision,
  origin_lng double precision,
  destination public.campus not null,
  departure_at timestamptz not null,
  seats_offered int not null check (seats_offered between 1 and 7),
  seats_taken int not null default 0 check (seats_taken >= 0),
  price numeric(6, 2) not null check (price >= 0 and price <= 50),
  notes text,
  status public.ride_status not null default 'ATIVA',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rides_seats_capacity check (seats_taken <= seats_offered)
);
create index rides_driver_idx on public.rides (driver_id);
create index rides_vehicle_idx on public.rides (vehicle_id);
create index rides_search_idx on public.rides (status, destination, departure_at);

-- ---------------------------------------------------------------------
-- Reservas
-- ---------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides (id) on delete cascade,
  passenger_id uuid not null references public.profiles (id) on delete cascade,
  seats int not null default 1 check (seats between 1 and 4),
  status public.booking_status not null default 'CONFIRMADA',
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create index bookings_ride_idx on public.bookings (ride_id);
create index bookings_passenger_idx on public.bookings (passenger_id);
-- Um passageiro só pode ter uma reserva confirmada por carona.
create unique index bookings_one_active_per_ride
  on public.bookings (ride_id, passenger_id) where status = 'CONFIRMADA';

-- =====================================================================
-- REGRAS DE NEGÓCIO
-- =====================================================================

-- RN03 - Publicação de carona:
--   * saída com pelo menos 30 minutos de antecedência;
--   * veículo precisa pertencer ao motorista;
--   * vagas oferecidas <= lugares do veículo - 1 (o motorista ocupa um lugar);
--   * motorista não pode ter duas caronas ativas com menos de 60 min de diferença.
-- RN04 - Carona com reservas confirmadas não pode ter vagas reduzidas abaixo
--   do já reservado; ao cancelar a carona, todas as reservas são canceladas.
create or replace function public.validate_ride()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vehicle public.vehicles%rowtype;
begin
  if tg_op = 'INSERT' then
    new.seats_taken := 0;
    new.status := 'ATIVA';
  else
    -- Atualizações internas (contagem de vagas feita pelos triggers de reserva).
    if pg_trigger_depth() > 1 then
      new.updated_at := now();
      return new;
    end if;
    if new.seats_taken <> old.seats_taken then
      raise exception 'As vagas reservadas são controladas pelo sistema.' using errcode = 'P0001';
    end if;
    if old.status <> 'ATIVA' then
      raise exception 'Caronas canceladas ou concluídas não podem ser alteradas.' using errcode = 'P0001';
    end if;
    if new.status <> 'ATIVA' then
      -- Cancelamento/conclusão não passa pelas validações de agendamento.
      new.updated_at := now();
      return new;
    end if;
  end if;

  if new.departure_at < now() + interval '30 minutes' then
    raise exception 'RN03: a carona deve sair com pelo menos 30 minutos de antecedência.'
      using errcode = 'P0001';
  end if;

  select * into v_vehicle from public.vehicles where id = new.vehicle_id;
  if not found or v_vehicle.driver_id <> new.driver_id then
    raise exception 'RN03: o veículo informado não pertence ao motorista.' using errcode = 'P0001';
  end if;

  if new.seats_offered > v_vehicle.seats - 1 then
    raise exception 'RN03: o veículo comporta no máximo % passageiro(s).', v_vehicle.seats - 1
      using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.rides r
    where r.driver_id = new.driver_id
      and r.status = 'ATIVA'
      and r.id <> new.id
      and abs(extract(epoch from (r.departure_at - new.departure_at))) < 3600
  ) then
    raise exception 'RN03: você já tem uma carona ativa com menos de 1 hora de diferença.'
      using errcode = 'P0001';
  end if;

  if tg_op = 'UPDATE' and new.seats_offered < new.seats_taken then
    raise exception 'RN04: já existem % vaga(s) reservada(s); não é possível reduzir abaixo disso.',
      new.seats_taken using errcode = 'P0001';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger rides_validate
  before insert or update on public.rides
  for each row execute function public.validate_ride();

-- RN04 - Excluir carona com reservas confirmadas é proibido (deve ser cancelada).
create or replace function public.prevent_ride_delete_with_bookings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.seats_taken > 0 then
    raise exception 'RN04: a carona possui reservas confirmadas. Cancele a carona em vez de excluí-la.'
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

create trigger rides_prevent_delete
  before delete on public.rides
  for each row execute function public.prevent_ride_delete_with_bookings();

-- RN04 - Ao cancelar a carona, cancela as reservas.
create or replace function public.cascade_ride_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'CANCELADA' and old.status <> 'CANCELADA' then
    update public.bookings
       set status = 'CANCELADA', cancelled_at = now()
     where ride_id = new.id and status = 'CONFIRMADA';
  end if;
  return new;
end;
$$;

create trigger rides_cascade_cancel
  after update of status on public.rides
  for each row execute function public.cascade_ride_cancel();

-- Veículo usado em carona ativa não pode ter os lugares reduzidos abaixo do ofertado.
create or replace function public.validate_vehicle_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.rides r
    where r.vehicle_id = new.id and r.status = 'ATIVA' and r.seats_offered > new.seats - 1
  ) then
    raise exception 'Este veículo está em uma carona ativa que oferece mais vagas do que a nova capacidade.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger vehicles_validate_update
  before update of seats on public.vehicles
  for each row execute function public.validate_vehicle_update();

-- RN01 - Não é possível reservar mais vagas do que as disponíveis (com lock
--        na linha da carona para evitar duas reservas simultâneas na última vaga).
-- RN02 - Passageiro não reserva carona própria, carona inativa ou que já saiu,
--        nem duas caronas com menos de 60 minutos de diferença.
-- RN05 - Reserva só pode ser cancelada até 1 hora antes da saída.
create or replace function public.apply_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ride public.rides%rowtype;
begin
  select * into v_ride from public.rides where id = coalesce(new.ride_id, old.ride_id) for update;

  if tg_op = 'INSERT' then
    if v_ride.status <> 'ATIVA' or v_ride.departure_at <= now() then
      raise exception 'RN02: esta carona não está mais disponível.' using errcode = 'P0001';
    end if;
    if v_ride.driver_id = new.passenger_id then
      raise exception 'RN02: você não pode reservar a sua própria carona.' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.bookings b
      join public.rides r on r.id = b.ride_id
      where b.passenger_id = new.passenger_id
        and b.status = 'CONFIRMADA'
        and r.status = 'ATIVA'
        and abs(extract(epoch from (r.departure_at - v_ride.departure_at))) < 3600
    ) then
      raise exception 'RN02: você já tem uma reserva com menos de 1 hora de diferença.'
        using errcode = 'P0001';
    end if;
    if v_ride.seats_taken + new.seats > v_ride.seats_offered then
      raise exception 'RN01: restam apenas % vaga(s) nesta carona.',
        v_ride.seats_offered - v_ride.seats_taken using errcode = 'P0001';
    end if;
    update public.rides set seats_taken = seats_taken + new.seats where id = v_ride.id;
    return new;
  end if;

  -- UPDATE: o único fluxo permitido é o cancelamento.
  if old.status = 'CONFIRMADA' and new.status = 'CANCELADA' then
    -- Cancelamentos disparados pelo cancelamento da carona não passam pela RN05.
    if v_ride.status = 'ATIVA' and v_ride.departure_at - now() < interval '1 hour' then
      raise exception 'RN05: o cancelamento só é permitido até 1 hora antes da saída.'
        using errcode = 'P0001';
    end if;
    new.cancelled_at := now();
    update public.rides set seats_taken = greatest(seats_taken - old.seats, 0) where id = v_ride.id;
    return new;
  end if;

  if new.seats <> old.seats or new.ride_id <> old.ride_id or new.passenger_id <> old.passenger_id
     or (old.status = 'CANCELADA' and new.status = 'CONFIRMADA') then
    raise exception 'Reservas não podem ser alteradas, apenas canceladas.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger bookings_apply
  before insert or update on public.bookings
  for each row execute function public.apply_booking();

-- Devolve as vagas quando uma reserva confirmada é excluída.
create or replace function public.release_booking_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'CONFIRMADA' then
    update public.rides set seats_taken = greatest(seats_taken - old.seats, 0) where id = old.ride_id;
  end if;
  return old;
end;
$$;

create trigger bookings_release_seats
  after delete on public.bookings
  for each row execute function public.release_booking_seats();

-- =====================================================================
-- RLS (controle de acesso por perfil)
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.rides enable row level security;
alter table public.bookings enable row level security;

-- Perfis: qualquer usuário autenticado vê nomes (para exibir motorista/passageiros);
-- cada um altera apenas o próprio perfil.
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Veículos: CRUD somente pelo próprio motorista; passageiros veem veículos de caronas.
create policy "vehicles_select" on public.vehicles
  for select to authenticated using (true);
create policy "vehicles_insert_driver" on public.vehicles
  for insert to authenticated
  with check (driver_id = (select auth.uid()) and public.current_role_is('MOTORISTA'));
create policy "vehicles_update_owner" on public.vehicles
  for update to authenticated
  using (driver_id = (select auth.uid()))
  with check (driver_id = (select auth.uid()));
create policy "vehicles_delete_owner" on public.vehicles
  for delete to authenticated using (driver_id = (select auth.uid()));

-- Caronas: todos os autenticados consultam; só motoristas criam/alteram as próprias.
create policy "rides_select" on public.rides
  for select to authenticated using (true);
create policy "rides_insert_driver" on public.rides
  for insert to authenticated
  with check (driver_id = (select auth.uid()) and public.current_role_is('MOTORISTA'));
create policy "rides_update_owner" on public.rides
  for update to authenticated
  using (driver_id = (select auth.uid()))
  with check (driver_id = (select auth.uid()));
create policy "rides_delete_owner" on public.rides
  for delete to authenticated using (driver_id = (select auth.uid()));

-- Reservas: o passageiro vê as próprias; o motorista vê as das suas caronas.
create policy "bookings_select" on public.bookings
  for select to authenticated using (
    passenger_id = (select auth.uid())
    or exists (select 1 from public.rides r where r.id = ride_id and r.driver_id = (select auth.uid()))
  );
create policy "bookings_insert_passenger" on public.bookings
  for insert to authenticated
  with check (passenger_id = (select auth.uid()) and public.current_role_is('PASSAGEIRO'));
create policy "bookings_update_passenger" on public.bookings
  for update to authenticated
  using (passenger_id = (select auth.uid()))
  with check (passenger_id = (select auth.uid()));
create policy "bookings_delete_passenger" on public.bookings
  for delete to authenticated using (passenger_id = (select auth.uid()) and status = 'CANCELADA');

-- O perfil (MOTORISTA/PASSAGEIRO) é definido no cadastro e não pode ser trocado pelo usuário.
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- Funções internas não devem ser chamadas diretamente pela API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.validate_ride() from public, anon, authenticated;
revoke execute on function public.prevent_ride_delete_with_bookings() from public, anon, authenticated;
revoke execute on function public.cascade_ride_cancel() from public, anon, authenticated;
revoke execute on function public.validate_vehicle_update() from public, anon, authenticated;
revoke execute on function public.apply_booking() from public, anon, authenticated;
revoke execute on function public.release_booking_seats() from public, anon, authenticated;
