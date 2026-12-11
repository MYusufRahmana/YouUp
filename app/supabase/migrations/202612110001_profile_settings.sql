-- Pengaturan tampilan pemilik (nama, ukuran api, animasi). Tidak ada INSERT/seed.
-- Nilai yang dikirim adalah keadaan akhir yang diinginkan (bukan toggle), jadi aman diulang.
begin;
create function public.update_profile_settings(p_display_name text, p_flame_scale numeric, p_animations boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
 owner_id uuid := auth.uid();
 v_name text := btrim(coalesce(p_display_name, ''));
 r public.profiles;
begin
 if owner_id is null or not public.owner_access() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 if char_length(v_name) not between 1 and 24 then raise exception 'display_name' using errcode = 'YU422'; end if;
 if p_flame_scale is null or p_flame_scale < 0.7 or p_flame_scale > 1.3 then raise exception 'flame_scale' using errcode = 'YU422'; end if;
 if p_animations is null then raise exception 'animations' using errcode = 'YU422'; end if;
 insert into public.profiles(user_id) values (owner_id) on conflict (user_id) do nothing;
 update public.profiles
    set display_name = v_name, flame_scale = round(p_flame_scale, 2), animations = p_animations, updated_at = now()
  where user_id = owner_id
 returning * into r;
 return jsonb_build_object('display_name', r.display_name, 'flame_scale', r.flame_scale, 'animations', r.animations);
end
$$;
revoke all on function public.update_profile_settings(text, numeric, boolean) from public, anon;
grant execute on function public.update_profile_settings(text, numeric, boolean) to authenticated;
commit;
