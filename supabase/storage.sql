-- Optional if the private shasper-media bucket was created in Studio.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('shasper-media','shasper-media',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
