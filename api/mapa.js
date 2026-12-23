// GET /api/mapa → clave de Google Maps para el mapa del delivery (variable GOOGLE_MAPS_KEY en Vercel).
// Esta clave siempre queda visible en el navegador: lo que la protege es la restricción por dominio en Google Cloud.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ key: process.env.GOOGLE_MAPS_KEY || '' });
}
