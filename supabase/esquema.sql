-- =====================================================================
-- SplitWallet · base de datos en Supabase
-- Pega TODO este archivo en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez sin romper nada.
--
-- Qué crea:
--   perfiles          usuario, nombre, foto, bio, portada, Bizum/IBAN
--   amistades         solicitudes y amigos
--   grupos            grupos (con o sin amigos) + quién tiene acceso
--   gastos_grupo      gastos de cada grupo
--   gastos_fijos      gastos que se repiten cada mes en un grupo
--   datos_personales  tus movimientos, categorías, presupuestos… (copia en la nube)
--   bucket «fotos»    fotos de perfil
-- Toda la seguridad va en el servidor (Row Level Security): cada uno solo
-- puede leer y tocar lo que le corresponde.
-- =====================================================================

-- Funciones internas de las reglas: en un esquema que la API no publica
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- ---------- PERFILES ----------
create table if not exists public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  usuario text unique not null check (usuario ~ '^[a-z0-9_.]{3,20}$'),
  nombre text not null default '' check (char_length(nombre) <= 60),
  bio text not null default '' check (char_length(bio) <= 80),
  foto_url text,
  portada text not null default 'violeta',
  bizum text check (bizum is null or char_length(bizum) <= 20),
  iban text check (iban is null or char_length(iban) <= 40),
  codigo text unique not null default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  buscable_correo boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

-- Crea el perfil al registrarse (con el nombre y la foto de Google si los hay)
create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text;
  candidato text;
  n int := 0;
begin
  base := lower(regexp_replace(split_part(coalesce(new.email, 'usuario'), '@', 1), '[^a-zA-Z0-9_.]', '', 'g'));
  if char_length(base) < 3 then base := base || 'usr'; end if;
  base := left(base, 16);
  candidato := base;
  while exists (select 1 from perfiles where usuario = candidato) loop
    n := n + 1;
    candidato := base || n::text;
  end loop;
  insert into perfiles (id, usuario, nombre, foto_url)
  values (
    new.id,
    candidato,
    left(coalesce(new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 60),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users
  for each row execute function public.crear_perfil();

-- Perfiles de usuarios que ya existían antes de ejecutar este archivo
insert into public.perfiles (id, usuario, nombre)
select u.id,
       left(lower(regexp_replace(split_part(u.email, '@', 1), '[^a-zA-Z0-9_.]', '', 'g')), 12) || substr(md5(u.id::text), 1, 4),
       coalesce(u.raw_user_meta_data->>'nombre', u.raw_user_meta_data->>'full_name', '')
from auth.users u
where not exists (select 1 from public.perfiles p where p.id = u.id);

-- ---------- AMISTADES ----------
create table if not exists public.amistades (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references auth.users on delete cascade,
  para uuid not null references auth.users on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada')),
  creado timestamptz not null default now(),
  check (de <> para)
);
create unique index if not exists amistades_par on public.amistades (least(de, para), greatest(de, para));

create or replace function privado.son_amigos(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from amistades
    where estado = 'aceptada' and ((de = x and para = y) or (de = y and para = x)));
$$;

-- ---------- GRUPOS ----------
create table if not exists public.grupos (
  id text primary key,
  creador uuid not null references auth.users on delete cascade,
  datos jsonb not null,               -- nombre, emoji, color, miembros [{id,name,userId?}], archived
  codigo text unique,                 -- enlace de invitación (null = desactivado)
  borrado boolean not null default false,
  actualizado timestamptz not null default now()
);

create table if not exists public.grupo_usuarios (
  grupo text not null references public.grupos on delete cascade,
  usuario uuid not null references auth.users on delete cascade,
  primary key (grupo, usuario)
);

create or replace function privado.es_miembro(g text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from grupo_usuarios where grupo = g and usuario = (select auth.uid()));
$$;

create or replace function privado.es_creador(g text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from grupos where id = g and creador = (select auth.uid()));
$$;

-- Comparten algún grupo (para ver el perfil y el Bizum de los del grupo)
create or replace function privado.comparten_grupo(x uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from grupo_usuarios a join grupo_usuarios b on a.grupo = b.grupo
                 where a.usuario = (select auth.uid()) and b.usuario = x);
$$;

-- El creador entra solo en su grupo
create or replace function public.alta_creador() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into grupo_usuarios (grupo, usuario) values (new.id, new.creador) on conflict do nothing;
  return new;
end $$;
drop trigger if exists al_crear_grupo on public.grupos;
create trigger al_crear_grupo after insert on public.grupos
  for each row execute function public.alta_creador();

-- ---------- GASTOS DE GRUPO Y GASTOS FIJOS ----------
create table if not exists public.gastos_grupo (
  id text primary key,
  grupo text not null references public.grupos on delete cascade,
  autor uuid references auth.users on delete set null,   -- null = cuenta borrada
  datos jsonb not null,
  borrado boolean not null default false,
  actualizado timestamptz not null default now()
);
create index if not exists gastos_grupo_act on public.gastos_grupo (grupo, actualizado);

create table if not exists public.gastos_fijos (
  id text primary key,
  grupo text not null references public.grupos on delete cascade,
  autor uuid references auth.users on delete set null,   -- null = cuenta borrada
  datos jsonb not null,
  borrado boolean not null default false,
  actualizado timestamptz not null default now()
);

-- ---------- DATOS PERSONALES (copia de tu móvil en la nube) ----------
create table if not exists public.datos_personales (
  usuario uuid not null references auth.users on delete cascade default auth.uid(),
  tabla text not null,
  id text not null,
  datos jsonb not null,
  borrado boolean not null default false,
  actualizado timestamptz not null default now(),
  primary key (usuario, tabla, id)
);
create index if not exists datos_personales_act on public.datos_personales (usuario, actualizado);

-- «actualizado» lo pone siempre el servidor (sirve para pedir solo lo nuevo)
create or replace function public.marcar_actualizado() returns trigger
language plpgsql set search_path = '' as $$ begin new.actualizado := clock_timestamp(); return new; end $$;
do $$
declare t text;
begin
  foreach t in array array['perfiles','grupos','gastos_grupo','gastos_fijos','datos_personales'] loop
    execute format('drop trigger if exists marcar_act on public.%I', t);
    execute format('create trigger marcar_act before insert or update on public.%I for each row execute function public.marcar_actualizado()', t);
  end loop;
end $$;

-- Índices para que las reglas y las búsquedas vayan rápidas
create index if not exists amistades_de on public.amistades (de);
create index if not exists amistades_para on public.amistades (para);
create index if not exists grupos_creador on public.grupos (creador);
create index if not exists grupo_usuarios_usuario on public.grupo_usuarios (usuario);
create index if not exists gastos_grupo_autor on public.gastos_grupo (autor);
create index if not exists gastos_fijos_grupo on public.gastos_fijos (grupo, actualizado);
create index if not exists gastos_fijos_autor on public.gastos_fijos (autor);

-- Permisos de la API: solo usuarios con sesión (y siempre filtrados por las reglas RLS)
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on public.perfiles, public.amistades, public.grupos, public.grupo_usuarios,
  public.gastos_grupo, public.gastos_fijos, public.datos_personales to authenticated;
revoke all on public.perfiles, public.amistades, public.grupos, public.grupo_usuarios,
  public.gastos_grupo, public.gastos_fijos, public.datos_personales from anon;

-- =====================================================================
-- SEGURIDAD (RLS)
-- =====================================================================
alter table public.perfiles enable row level security;
alter table public.amistades enable row level security;
alter table public.grupos enable row level security;
alter table public.grupo_usuarios enable row level security;
alter table public.gastos_grupo enable row level security;
alter table public.gastos_fijos enable row level security;
alter table public.datos_personales enable row level security;

-- Perfiles: te ves tú, tus amigos, quien te ha enviado/recibido solicitud y los de tus grupos
drop policy if exists perfiles_ver on public.perfiles;
create policy perfiles_ver on public.perfiles for select to authenticated using (
  id = (select auth.uid())
  or exists (select 1 from amistades a where (a.de = (select auth.uid()) and a.para = perfiles.id) or (a.para = (select auth.uid()) and a.de = perfiles.id))
  or privado.comparten_grupo(id)
);
drop policy if exists perfiles_editar on public.perfiles;
create policy perfiles_editar on public.perfiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Amistades: solo lees las tuyas; se crean y aceptan con las funciones de abajo
drop policy if exists amistades_ver on public.amistades;
create policy amistades_ver on public.amistades for select to authenticated
  using (de = (select auth.uid()) or para = (select auth.uid()));
drop policy if exists amistades_borrar on public.amistades;
create policy amistades_borrar on public.amistades for delete to authenticated
  using (de = (select auth.uid()) or para = (select auth.uid()));

-- Grupos
drop policy if exists grupos_ver on public.grupos;
create policy grupos_ver on public.grupos for select to authenticated using (privado.es_miembro(id) or creador = (select auth.uid()));
drop policy if exists grupos_crear on public.grupos;
create policy grupos_crear on public.grupos for insert to authenticated with check (creador = (select auth.uid()));
drop policy if exists grupos_editar on public.grupos;
create policy grupos_editar on public.grupos for update to authenticated
  using (creador = (select auth.uid())) with check (creador = (select auth.uid()));

drop policy if exists gu_ver on public.grupo_usuarios;
create policy gu_ver on public.grupo_usuarios for select to authenticated using (privado.es_miembro(grupo));
-- El creador añade a sus amigos
drop policy if exists gu_anadir on public.grupo_usuarios;
create policy gu_anadir on public.grupo_usuarios for insert to authenticated
  with check (privado.es_creador(grupo) and (usuario = (select auth.uid()) or privado.son_amigos((select auth.uid()), usuario)));
-- El creador echa a alguien; cualquiera puede salirse
drop policy if exists gu_quitar on public.grupo_usuarios;
create policy gu_quitar on public.grupo_usuarios for delete to authenticated
  using (usuario = (select auth.uid()) or privado.es_creador(grupo));

-- Gastos: todos los del grupo ven y añaden; cada uno edita los suyos (el creador, todos)
drop policy if exists gg_ver on public.gastos_grupo;
create policy gg_ver on public.gastos_grupo for select to authenticated using (privado.es_miembro(grupo));
drop policy if exists gg_crear on public.gastos_grupo;
create policy gg_crear on public.gastos_grupo for insert to authenticated
  with check (privado.es_miembro(grupo) and autor = (select auth.uid()));
drop policy if exists gg_editar on public.gastos_grupo;
create policy gg_editar on public.gastos_grupo for update to authenticated
  using (privado.es_miembro(grupo) and (autor = (select auth.uid()) or privado.es_creador(grupo)))
  with check (privado.es_miembro(grupo));

drop policy if exists gf_ver on public.gastos_fijos;
create policy gf_ver on public.gastos_fijos for select to authenticated using (privado.es_miembro(grupo));
drop policy if exists gf_crear on public.gastos_fijos;
create policy gf_crear on public.gastos_fijos for insert to authenticated
  with check (privado.es_miembro(grupo) and autor = (select auth.uid()));
drop policy if exists gf_editar on public.gastos_fijos;
create policy gf_editar on public.gastos_fijos for update to authenticated
  using (privado.es_miembro(grupo) and (autor = (select auth.uid()) or privado.es_creador(grupo)))
  with check (privado.es_miembro(grupo));

-- Datos personales: solo los tuyos
drop policy if exists dp_todo on public.datos_personales;
create policy dp_todo on public.datos_personales for all to authenticated
  using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()));

-- =====================================================================
-- FUNCIONES (se llaman desde la app con /rest/v1/rpc/…)
-- =====================================================================

-- Buscar a alguien por @usuario, código o correo (solo devuelve datos básicos)
create or replace function public.buscar_perfil(q text)
returns table (id uuid, usuario text, nombre text, foto_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.usuario, p.nombre, p.foto_url
  from perfiles p left join auth.users u on u.id = p.id
  where p.id <> (select auth.uid()) and (
    p.usuario = lower(ltrim(trim(q), '@'))
    or p.codigo = upper(replace(trim(q), '-', ''))
    or (p.buscable_correo and lower(u.email) = lower(trim(q)))
  )
  limit 5;
$$;

create or replace function public.perfil_por_codigo(c text)
returns table (id uuid, usuario text, nombre text, foto_url text)
language sql stable security definer set search_path = public as $$
  select id, usuario, nombre, foto_url from perfiles where codigo = upper(replace(trim(c), '-', ''));
$$;

-- Enviar solicitud (si la otra persona ya te la había enviado, quedáis como amigos)
create or replace function public.solicitar_amistad(destino uuid) returns text
language plpgsql security definer set search_path = public as $$
declare fila amistades;
begin
  if (select auth.uid()) is null or destino = (select auth.uid()) then return 'no'; end if;
  select * into fila from amistades
    where least(de, para) = least((select auth.uid()), destino) and greatest(de, para) = greatest((select auth.uid()), destino);
  if found then
    if fila.estado = 'aceptada' then return 'ya_amigos'; end if;
    if fila.para = (select auth.uid()) then
      update amistades set estado = 'aceptada' where id = fila.id;
      return 'aceptada';
    end if;
    return 'pendiente';
  end if;
  insert into amistades (de, para) values ((select auth.uid()), destino);
  return 'enviada';
end $$;

create or replace function public.responder_amistad(solicitud uuid, aceptar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if aceptar then
    update amistades set estado = 'aceptada' where id = solicitud and para = (select auth.uid());
  else
    delete from amistades where id = solicitud and para = (select auth.uid());
  end if;
end $$;

-- Abrir el enlace o QR de alguien: quedáis como amigos directamente
create or replace function public.aceptar_invitacion(c text) returns uuid
language plpgsql security definer set search_path = public as $$
declare otro uuid;
begin
  select id into otro from perfiles where codigo = upper(replace(trim(c), '-', ''));
  if otro is null or otro = (select auth.uid()) then return null; end if;
  insert into amistades (de, para, estado) values (otro, (select auth.uid()), 'aceptada')
  on conflict ((least(de, para)), (greatest(de, para))) do update set estado = 'aceptada';
  return otro;
end $$;

-- Enlace de grupo: ver de qué grupo es y unirse
create or replace function public.grupo_por_codigo(c text)
returns table (id text, nombre text, emoji text, miembros int)
language sql stable security definer set search_path = public as $$
  select g.id, g.datos->>'name', g.datos->>'emoji', jsonb_array_length(coalesce(g.datos->'members', '[]'))
  from grupos g where g.codigo = upper(trim(c)) and not g.borrado;
$$;

create or replace function public.unirse_grupo(c text) returns text
language plpgsql security definer set search_path = public as $$
declare g grupos; yo perfiles;
begin
  select * into g from grupos where codigo = upper(trim(c)) and not borrado;
  if not found or (select auth.uid()) is null then return null; end if;
  select * into yo from perfiles where id = (select auth.uid());
  insert into grupo_usuarios (grupo, usuario) values (g.id, (select auth.uid())) on conflict do nothing;
  if not exists (select 1 from jsonb_array_elements(g.datos->'members') m where m->>'userId' = (select auth.uid())::text) then
    update grupos set datos = jsonb_set(datos, '{members}',
      coalesce(datos->'members', '[]') || jsonb_build_array(jsonb_build_object(
        'id', (select auth.uid())::text, 'name', coalesce(nullif(yo.nombre, ''), yo.usuario), 'userId', (select auth.uid())::text)))
    where id = g.id;
  end if;
  return g.id;
end $$;

-- El creador añade a un amigo al grupo (lo apunta en la lista de miembros)
-- (el alta en grupo_usuarios la hace la app con la política gu_anadir)

-- Salir de un grupo
create or replace function public.salir_grupo(g text) returns void
language sql security definer set search_path = public as $$
  delete from grupo_usuarios where grupo = g and usuario = (select auth.uid());
$$;

revoke execute on function privado.son_amigos, privado.es_miembro, privado.es_creador, privado.comparten_grupo from public, anon;
grant execute on function privado.son_amigos, privado.es_miembro, privado.es_creador, privado.comparten_grupo to authenticated;
revoke execute on function public.crear_perfil, public.alta_creador, public.marcar_actualizado from anon, authenticated, public;
revoke execute on function public.buscar_perfil, public.perfil_por_codigo, public.solicitar_amistad,
  public.responder_amistad, public.aceptar_invitacion, public.grupo_por_codigo, public.unirse_grupo,
  public.salir_grupo from anon, public;
grant execute on function public.buscar_perfil, public.perfil_por_codigo, public.solicitar_amistad,
  public.responder_amistad, public.aceptar_invitacion, public.grupo_por_codigo, public.unirse_grupo,
  public.salir_grupo to authenticated;

-- =====================================================================
-- FOTOS DE PERFIL (Storage)
-- =====================================================================
-- Público para poder enseñar la foto; máximo 2 MB y solo imágenes
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists fotos_subir on storage.objects;
create policy fotos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists fotos_cambiar on storage.objects;
create policy fotos_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists fotos_borrar on storage.objects;
create policy fotos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- BORRAR CUENTA (derecho de supresión, RGPD art. 17) ----------
-- Los gastos que apuntaste en grupos compartidos se quedan (sin autor) para que
-- las cuentas de los demás sigan cuadrando. Tus grupos con más gente pasan a otro miembro.
alter table public.gastos_grupo alter column autor drop not null;
alter table public.gastos_grupo drop constraint if exists gastos_grupo_autor_fkey;
alter table public.gastos_grupo add constraint gastos_grupo_autor_fkey
  foreign key (autor) references auth.users on delete set null;
alter table public.gastos_fijos alter column autor drop not null;
alter table public.gastos_fijos drop constraint if exists gastos_fijos_autor_fkey;
alter table public.gastos_fijos add constraint gastos_fijos_autor_fkey
  foreign key (autor) references auth.users on delete set null;

create or replace function public.borrar_mi_cuenta() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'Hay que iniciar sesión'; end if;
  update grupos g set creador = (
      select gu.usuario from grupo_usuarios gu where gu.grupo = g.id and gu.usuario <> u limit 1)
    where g.creador = u
      and exists (select 1 from grupo_usuarios gu where gu.grupo = g.id and gu.usuario <> u);
  -- En los grupos de otros sigues saliendo con tu nombre, pero ya sin cuenta enlazada
  update grupos g set datos = jsonb_set(g.datos, '{members}', (
      select jsonb_agg(case when m->>'userId' = u::text then m - 'userId' else m end order by i)
      from jsonb_array_elements(g.datos->'members') with ordinality as x(m, i)))
    where g.datos->'members' @> jsonb_build_array(jsonb_build_object('userId', u::text));
  delete from auth.users where id = u;   -- en cascada: perfil, amistades, datos personales, grupos solo tuyos
end $$;
revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

-- Función interna de Supabase: nadie de fuera tiene que poder llamarla
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
