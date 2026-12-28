-- Récords para todos. Se pega completo en Supabase: SQL Editor, Run. Se puede correr más de una vez.
-- La tabla queda cerrada: el juego solo puede usar las dos funciones de abajo.

create table if not exists public.records (
  id bigint generated always as identity primary key,
  jugador uuid not null,                 -- número al azar que guarda cada navegador; nunca se muestra
  nombre text not null,
  dif smallint not null check (dif between 0 and 2),   -- 0 normal, 1 difícil, 2 pesadilla
  reto text not null default '',         -- '' es la tabla general
  puntos integer not null,
  oleada smallint not null,
  segundos integer not null,
  cuando timestamptz not null default now(),
  unique (jugador, dif, reto)
);
create index if not exists records_orden on public.records (dif, reto, puntos desc, cuando);
create index if not exists records_cuando on public.records (cuando);
alter table public.records enable row level security;
revoke all on public.records from public, anon, authenticated;

-- El mayor puntaje posible para esa oleada, dificultad y tiempo, con margen
create or replace function public.puntos_max(p_dif int, p_oleada int, p_segundos int) returns numeric
language sql immutable set search_path = '' as $$
  select m.sc * 8 * (
           (select sum(200 * (6 + 2.7 * k + 0.11 * k * k) * m.bud + 600) from generate_series(1, p_oleada) k)
           + 6000 * ((p_oleada + 10) / 15) + 12000 * ((p_oleada + 5) / 15) + 25000 * (p_oleada / 15))
         + 540.0 * p_oleada * (p_oleada + 1) + 300 * m.sc * p_segundos
  from (select (array[1, 1.5, 2.2])[p_dif + 1] as sc, (array[1, 1.25, 1.55])[p_dif + 1] as bud) m
$$;

create or replace function public.enviar_record(p_jugador uuid, p_nombre text, p_dif int, p_reto text, p_puntos int, p_oleada int, p_segundos int)
returns json language plpgsql security definer set search_path = '' as $$
declare
  v_nombre text; v_reto text; v_cerrado boolean := false; r text; v_mejor int; v_puesto int;
begin
  if p_jugador is null or p_dif is null or p_dif not between 0 and 2 or p_oleada is null or p_oleada not between 1 and 150
     or p_puntos is null or p_puntos <= 0 or p_puntos % 10 <> 0 or p_segundos is null or p_segundos not between 5 and 43200
     or p_segundos < (p_oleada - 1) * 5 or p_puntos > public.puntos_max(p_dif, p_oleada, p_segundos) then
    return json_build_object('ok', false, 'motivo', 'imposible');
  end if;
  v_nombre := left(btrim(regexp_replace(coalesce(p_nombre, ''), '[[:cntrl:]<>&"]', '', 'g')), 12);
  if v_nombre = '' then v_nombre := 'Anónimo'; end if;
  v_reto := left(upper(btrim(regexp_replace(coalesce(p_reto, ''), '[[:cntrl:]<>&"]', '', 'g'))), 16);
  -- el reto del día solo recibe puntajes ese día (hora de Colombia) y hasta las 3 a. m. siguientes;
  -- después, la partida cuenta solo para la tabla general
  if v_reto ~ '^DIA-[0-9]{4}-[0-9]{2}-[0-9]{2}$' and v_reto not in (
       'DIA-' || to_char(now() at time zone 'America/Bogota', 'YYYY-MM-DD'),
       'DIA-' || to_char((now() - interval '3 hours') at time zone 'America/Bogota', 'YYYY-MM-DD')) then
    v_reto := ''; v_cerrado := true;
  end if;
  perform pg_advisory_xact_lock(7203);
  if (select count(*) from public.records where cuando > now() - interval '1 minute') >= 60 then
    return json_build_object('ok', false, 'motivo', 'espera');
  end if;
  -- toda partida cuenta para la tabla general; las de reto, también para la de ese reto
  foreach r in array (case when v_reto = '' then array[''] else array['', v_reto] end) loop
    insert into public.records as t (jugador, nombre, dif, reto, puntos, oleada, segundos)
    values (p_jugador, v_nombre, p_dif, r, p_puntos, p_oleada, p_segundos)
    on conflict (jugador, dif, reto) do update
      set nombre = excluded.nombre, puntos = excluded.puntos, oleada = excluded.oleada, segundos = excluded.segundos, cuando = now()
      where excluded.puntos > t.puntos;
    -- se guardan los 200 mejores de cada tabla
    delete from public.records where id in (
      select id from public.records where dif = p_dif and reto = r order by puntos desc, cuando offset 200);
  end loop;
  select puntos into v_mejor from public.records where jugador = p_jugador and dif = p_dif and reto = v_reto;
  if v_mejor is not null then
    select count(*) + 1 into v_puesto from public.records where dif = p_dif and reto = v_reto and puntos > v_mejor;
  end if;
  return json_build_object('ok', true, 'puesto', v_puesto, 'mejor', v_mejor, 'cerrado', v_cerrado);
end $$;

create or replace function public.ver_records(p_dif int, p_reto text, p_jugador uuid)
returns table (nombre text, oleada int, puntos int, mio boolean)
language sql stable security definer set search_path = '' as $$
  select t.nombre, t.oleada::int, t.puntos, t.jugador is not distinct from p_jugador
  from public.records t where t.dif = p_dif and t.reto = upper(btrim(coalesce(p_reto, '')))
  order by t.puntos desc, t.cuando limit 10
$$;

revoke all on function public.puntos_max(int, int, int) from public, anon, authenticated;
revoke all on function public.enviar_record(uuid, text, int, text, int, int, int) from public, anon, authenticated;
revoke all on function public.ver_records(int, text, uuid) from public, anon, authenticated;
grant execute on function public.enviar_record(uuid, text, int, text, int, int, int) to anon;
grant execute on function public.ver_records(int, text, uuid) to anon;
