-- =============================================================================
-- Chancely: storage for portfolio proof files
-- Private bucket "proofs"; object path = <users.id>/<random>.<ext>
-- Files are served to the owner through short-lived signed URLs created on the server.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'proofs',
  'proofs',
  false,
  5242880, -- 5 MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Owner-only access for direct (authenticated) clients. The server uses service_role.
create policy "proofs: owner read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
  );

create policy "proofs: owner insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
  );

create policy "proofs: owner update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
  )
  with check (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
  );

create policy "proofs: owner delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
  );
