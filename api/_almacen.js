// Dónde se guarda lo que Gaspar cambia en el panel: un archivo JSON en Vercel Blob.
import { get, put } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';

export const DOC = 'carta/carta.json';

export async function leer() {
  const r = await get(DOC, { access: 'public', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return JSON.parse(await new Response(r.stream).text());
}

export async function escribir(data) {
  await put(DOC, JSON.stringify(data), {
    access: 'public', addRandomSuffix: false, allowOverwrite: true,
    contentType: 'application/json', cacheControlMaxAge: 60,
  });
}

export async function subirFoto(nombre, buf) {
  const slug = String(nombre || 'foto').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto';
  const r = await put(`fotos/${slug}.jpg`, buf, { access: 'public', contentType: 'image/jpeg', addRandomSuffix: true });
  return r.url;
}

// permiso de 10 minutos para que el panel suba UN video directo a Blob (no pasa por la función, que acepta máx. 4,5 MB)
export async function permisoVideo() {
  const pathname = `videos/inicio-${Date.now()}.mp4`;
  const token = await generateClientTokenFromReadWriteToken({
    pathname, allowedContentTypes: ['video/mp4'], maximumSizeInBytes: 20 * 1024 * 1024,
    validUntil: Date.now() + 10 * 60 * 1000, addRandomSuffix: true, allowOverwrite: false,
  });
  return { pathname, token };
}

/* ---------- pedidos ----------
   Cada día es un archivo JSON. La carpeta lleva un código secreto (PEDIDOS_SECRETO en Vercel)
   para que nadie pueda adivinar la dirección y leer nombres o direcciones de clientes. */
const espera = ms => new Promise(r => setTimeout(r, ms));
export const rutaDia = fecha => `pedidos/${process.env.PEDIDOS_SECRETO || 'sin-secreto'}/${fecha}.json`;

export async function leerDia(fecha) {
  const r = await get(rutaDia(fecha), { access: 'public', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return { data: null, etag: null };
  return { data: JSON.parse(await new Response(r.stream).text()), etag: r.blob && r.blob.etag };
}

// lee, cambia y guarda el día; si otro cambio llegó al mismo tiempo, lo vuelve a intentar
export async function cambiarDia(fecha, fn) {
  for (let i = 0; ; i++) {
    const { data, etag } = await leerDia(fecha);
    const nuevo = fn(data || { pedidos: [] });
    try {
      await put(rutaDia(fecha), JSON.stringify(nuevo), {
        access: 'public', addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      return nuevo;
    } catch (e) {
      if (i >= 5) throw e;
      await espera(120 + Math.random() * 380);
    }
  }
}
