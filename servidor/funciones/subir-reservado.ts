// Da permisos de subida, de un archivo cada uno, al almacén privado «reservado». Función «subir-reservado» de Supabase, con verify_jwt en false:
// la entrada la controla la llave de cada tanda. Para una tanda nueva: `openssl rand -hex 32` en local, poner aquí su SHA-256 y una hora de
// caducidad cercana, y desplegar. La llave no se guarda en el repositorio. Después, por cada archivo:
//   POST …/functions/v1/subir-reservado   x-llave: <llave>   {"nombre": "pdf/ur.pdf"}   → {url}
//   PUT <url> con el archivo, y su fila en public.documentos.
import { createClient } from "npm:@supabase/supabase-js@2";
const HUELLA = "", CADUCA = Date.parse("2026-01-01T00:00:00Z");
const no = (s: number) => new Response(null, { status: s });
Deno.serve(async (req) => {
  if (req.method !== "POST" || !(Date.now() < CADUCA)) return no(410);
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(req.headers.get("x-llave") ?? ""));
  if ([...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("") !== HUELLA) return no(403);
  const { nombre } = await req.json();
  if (!/^(pdf\/[a-z0-9-]+\.pdf|textos\/[a-z0-9-]+\.html|escudos\/[0-9]+\.webp|img\/[a-z0-9\/-]+\.webp)$/.test(nombre)) return no(400);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await sb.storage.from("reservado").createSignedUploadUrl(nombre, { upsert: true });
  return error ? Response.json({ error: error.message }, { status: 500 }) : Response.json({ url: data.signedUrl });
});
