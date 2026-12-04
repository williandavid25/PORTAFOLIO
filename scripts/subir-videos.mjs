// Sube los videos de scripts/videos.json al portafolio (Supabase) en su calidad original.
//
//   node --env-file=.env.local scripts/subir-videos.mjs
//
// - No recomprime: solo reacomoda el archivo (faststart) para que empiece a
//   reproducirse al instante en la web. Imagen y sonido quedan idénticos.
// - Saca la miniatura en resolución completa (1080x1920) del segundo indicado.
// - Se puede volver a ejecutar: actualiza por "slug" y reemplaza los archivos.
// - El video con "featured": true queda como principal (showreel) y primero.
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BUCKET = "portafolio";
const MAX = 50 * 1024 * 1024;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

function findFfmpeg() {
  if (process.env.FFMPEG && existsSync(process.env.FFMPEG)) return process.env.FFMPEG;
  const winget = join(process.env.LOCALAPPDATA ?? "", "Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin/ffmpeg.exe");
  return existsSync(winget) ? winget : "ffmpeg";
}
const ffmpeg = findFfmpeg();
const run = (args) => execFileSync(ffmpeg, ["-v", "error", "-y", ...args], { stdio: ["ignore", "ignore", "inherit"] });

const manifest = JSON.parse(readFileSync(new URL("./videos.json", import.meta.url), "utf8"));
const work = mkdtempSync(join(tmpdir(), "pf-videos-"));

async function upload(path, file, type) {
  const { error } = await db.storage.from(BUCKET).upload(path, readFileSync(file), { contentType: type, cacheControl: "31536000", upsert: true });
  if (error) throw new Error(`Subida ${path}: ${error.message}`);
}

const done = [];
try {
  for (const [i, v] of manifest.videos.entries()) {
    const src = join(manifest.folder, v.file);
    if (!existsSync(src)) throw new Error(`No existe ${src}`);
    console.log(`\n[${i + 1}/${manifest.videos.length}] ${v.title}`);

    const mp4 = join(work, `${v.slug}.mp4`);
    const jpg = join(work, `${v.slug}.jpg`);
    run(["-i", src, "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-movflags", "+faststart", mp4]);
    run(["-ss", String(v.thumbAt ?? 1), "-i", src, "-frames:v", "1", "-q:v", "1", jpg]);
    const size = statSync(mp4).size;
    if (size > MAX) throw new Error(`${v.file} pesa ${(size / 1048576).toFixed(1)} MB (máx. 50 MB).`);

    // Reutiliza la carpeta del proyecto si ya existía; si no, crea una nueva.
    const { data: prev } = await db.from("pf_projects").select("id,video_path,thumb_path").eq("slug", v.slug).maybeSingle();
    const id = prev?.id ?? randomUUID();
    const stamp = Date.now().toString(36);
    const videoPath = `projects/${id}/video-${stamp}.mp4`;
    const thumbPath = `projects/${id}/thumb-${stamp}.jpg`;

    process.stdout.write(`  subiendo video (${(size / 1048576).toFixed(1)} MB)… `);
    await upload(videoPath, mp4, "video/mp4");
    await upload(thumbPath, jpg, "image/jpeg");
    console.log("listo");

    const row = {
      id, slug: v.slug, title: v.title, category: v.category,
      description: v.description ?? "", client: v.client ?? "", year: v.year ?? new Date().getFullYear(),
      video_path: videoPath, video_url: null, thumb_path: thumbPath,
      aspect: v.aspect ?? "9:16", featured: !!v.featured, published: true, sort_order: i,
      updated_at: new Date().toISOString(),
    };
    if (v.featured) await db.from("pf_projects").update({ featured: false }).eq("featured", true).neq("id", id);
    const { error } = await db.from("pf_projects").upsert(row, { onConflict: "id" });
    if (error) throw new Error(`Guardar ${v.slug}: ${error.message}`);

    const stale = [prev?.video_path, prev?.thumb_path].filter((p) => p && p !== videoPath && p !== thumbPath);
    if (stale.length) await db.storage.from(BUCKET).remove(stale);
    done.push(id);
  }

  // Los proyectos que ya estaban en el panel quedan después de estos.
  const { data: others } = await db.from("pf_projects").select("id").not("id", "in", `(${done.join(",")})`).order("sort_order").order("created_at", { ascending: false });
  for (const [j, o] of (others ?? []).entries()) await db.from("pf_projects").update({ sort_order: done.length + j }).eq("id", o.id);

  console.log(`\nListo: ${done.length} videos publicados. El principal es "${manifest.videos.find((v) => v.featured)?.title}".`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
