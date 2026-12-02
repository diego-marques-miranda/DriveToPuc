-- A função usada pelas políticas de RLS não precisa de privilégios elevados:
-- a política de SELECT em profiles já permite que usuários autenticados leiam os perfis.
alter function public.current_role_is(public.user_role) security invoker;
revoke execute on function public.current_role_is(public.user_role) from public, anon;
grant execute on function public.current_role_is(public.user_role) to authenticated;
