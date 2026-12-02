-- =====================================================================
-- Dados de teste do Drive-To-PUC (apenas para desenvolvimento/avaliação)
--
-- Contas criadas (uma por perfil):
--   Motorista : motorista@drivetopuc.test  / Teste123!
--   Passageiro: passageiro@drivetopuc.test / Teste123!
--
-- Execute no SQL Editor do Supabase. O script pode ser rodado novamente:
-- ele remove e recria os dados dessas duas contas.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_driver uuid := '11111111-1111-4111-8111-111111111111';
  v_passenger uuid := '22222222-2222-4222-8222-222222222222';
  v_vehicle uuid := '33333333-3333-4333-8333-333333333333';
  v_user record;
begin
  delete from public.bookings where passenger_id in (v_driver, v_passenger)
    or ride_id in (select id from public.rides where driver_id = v_driver);
  delete from public.rides where driver_id = v_driver;
  delete from auth.users where id in (v_driver, v_passenger);

  for v_user in
    select * from (values
      (v_driver, 'motorista@drivetopuc.test', 'Diego Motorista', 'MOTORISTA', '62999990001'),
      (v_passenger, 'passageiro@drivetopuc.test', 'Paula Passageira', 'PASSAGEIRO', '62999990002')
    ) as t(id, email, full_name, role, phone)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user.id, 'authenticated', 'authenticated', v_user.email,
      extensions.crypt('Teste123!', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', v_user.full_name, 'role', v_user.role, 'phone', v_user.phone),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_user.id, v_user.id::text,
      jsonb_build_object('sub', v_user.id::text, 'email', v_user.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;

  insert into public.vehicles (id, driver_id, brand, model, color, plate, seats)
  values (v_vehicle, v_driver, 'Chevrolet', 'Onix', 'Prata', 'PUC1G26', 5);

  insert into public.rides (driver_id, vehicle_id, origin_cep, origin_address, destination, departure_at, seats_offered, price, notes)
  values
    (v_driver, v_vehicle, '74230010', 'Av. T-9, Setor Bueno, Goiânia/GO', 'AREA_I',
      (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '1 day 7 hours') at time zone 'America/Sao_Paulo', 3, 6.00,
      'Saio pontualmente. Aceito Pix.'),
    (v_driver, v_vehicle, '74810100', 'Praça do Sol, Setor Oeste, Goiânia/GO', 'AREA_IV',
      (date_trunc('day', now() at time zone 'America/Sao_Paulo') + interval '2 days 18 hours 30 minutes') at time zone 'America/Sao_Paulo', 4, 5.00,
      null);
end;
$$;
