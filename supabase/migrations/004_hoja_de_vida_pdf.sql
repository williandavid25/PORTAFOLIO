-- Permite subir la hoja de vida en PDF al bucket del portafolio.
update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','application/pdf']
where id = 'portafolio';