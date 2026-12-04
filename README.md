# DevWilly — Portafolio (web + app)

Sitio y aplicación instalable (PWA) de portafolio para un editor de video, programador y community manager. Hecho con **Next.js 16**, **Supabase** (base de datos, inicio de sesión y almacenamiento de videos) y **GSAP + Lenis** para las animaciones.

## Qué incluye
- **Sitio público**: portada estilo referencia (resplandor naranja, foto/video 3D que se inclina con el mouse o con el giro del teléfono), un equipo de punteros en blanco y negro que construye cada sección mientras bajas, títulos estilo “Portfolio” con firma manuscrita, herramientas (edición, programación, community manager), showreel con reproducción automática, portafolio con filtros y **vista previa de video al pasar el mouse** (o al desplazarse en el celular), página propia por video, proceso, testimonios, contacto.
- **Panel admin** (`/admin`): subir videos con barra de progreso, miniatura automática, detección de formato vertical/horizontal, destacar, ocultar, reordenar y borrar; editar perfil, foto 3D, cifras, redes; testimonios; bandeja de mensajes.
- **App instalable**: manifiesto, íconos y modo pantalla completa en el celular.

## Seguridad
- Solo **un correo** puede administrar: se exige en el servidor (`ADMIN_EMAIL`) **y** en la base de datos (tabla `pf_admins` + políticas RLS). Aunque alguien cree una cuenta o llame a la API directo, no puede escribir nada.
- Los archivos solo los puede subir/borrar el admin (políticas de Storage). Tipos y tamaño limitados (máx. 50 MB).
- Protección CSRF (rechaza peticiones de otros sitios), cabeceras de seguridad (CSP, HSTS, X-Frame-Options, etc.), validación con zod en cada acción.
- Formulario de contacto con trampa anti-bots y límite de 3 mensajes cada 15 min por IP (la IP se guarda cifrada con hash).
- El panel no se indexa en buscadores y no se guarda en caché.

## Puesta en marcha
1. Crea un proyecto en Supabase y ejecuta `supabase/migrations/001_portafolio.sql` (usa tablas con prefijo `pf_`, puede convivir con otro proyecto).
2. Agrega tu correo de admin: `insert into public.pf_admins (email) values ('tu@correo.com');`
3. En Supabase → Authentication: crea tu usuario con contraseña y **desactiva los registros públicos** (Allow new users to sign up = off).
4. Copia `.env.example` a `.env.local` y completa las variables (las mismas van en Vercel).
5. `npm install` y `npm run dev` → http://localhost:3000

## Subir varios videos de una vez
Edita `scripts/videos.json` (carpeta, título, categoría, segundo de la miniatura y cuál es el principal) y ejecuta:

```
node --env-file=.env.local scripts/subir-videos.mjs
```

Sube cada video en su calidad original (no recomprime, solo lo optimiza para que empiece al instante en la web), con miniatura a resolución completa. Se puede repetir: actualiza los mismos proyectos. Necesita `SUPABASE_SERVICE_ROLE_KEY` en `.env.local`.

Sin Supabase configurado el sitio igual funciona con el contenido por defecto; el panel muestra un aviso.
