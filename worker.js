const PROJECT_ID = "nusantara-news-project";
const KOLEKSI = "articles";

const esc = (s) => String(s || "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;")
  .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function bagi(request) {
  const url = new URL(request.url);
  const SITE = url.origin; // otomatis ikut alamat web
  const q = url.searchParams;
  const id = (q.get("id") || "").split("/")[0].replace(/[^\w-]/g, "");

  let judul = "DERUKALTIM-News";
  let teras = "Berita terbaru dari Kalimantan Timur dan Nusantara";
  let foto = SITE + "/logo.png";
  let fotoData = "";

  try {
    const r = await fetch(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${KOLEKSI}/${id}`
    );
    if (r.ok) {
      const f = (await r.json()).fields || {};
      judul = f.title?.stringValue || judul;
      const isi = f.lead?.stringValue || f.content?.stringValue || "";
      teras = isi.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")
        .trim().slice(0, 200) || teras;
      const img = f.imageUrl?.stringValue || "";
      if (img.startsWith("data:")) fotoData = img;
      else if (img.startsWith("http")) foto = img;
    }
  } catch (e) {}

  // Foto unggahan galeri tersimpan sebagai base64: sajikan sebagai gambar
  if (q.get("img") === "1") {
    const m = /^data:(image\/[\w.+-]+);base64,([\s\S]+)$/.exec(fotoData);
    if (m) {
      const bin = atob(m[2]);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return new Response(bytes, {
        headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=86400" },
      });
    }
    return Response.redirect(foto, 302);
  }

  const linkBagi = `${SITE}/share?id=${id}`;
  if (fotoData) foto = `${linkBagi}&img=1`;
  const tujuan = `${SITE}/?berita=${id}`;

  // Tanpa meta refresh: crawler Facebook bisa mengikutinya lalu membaca halaman utama.
  const html = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<title>${esc(judul)}</title>
<meta name="description" content="${esc(teras)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="DERUKALTIM-News">
<meta property="og:title" content="${esc(judul)}">
<meta property="og:description" content="${esc(teras)}">
<meta property="og:image" content="${esc(foto)}">
<meta property="og:url" content="${esc(linkBagi)}">
<meta name="twitter:card" content="summary_large_image">
</head><body>
<script>location.replace(${JSON.stringify(tujuan)});</script>
<noscript><a href="${tujuan}">Buka berita</a></noscript>
<a href="${tujuan}">Buka berita</a>
</body></html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/share") return bagi(request);
    return env.ASSETS.fetch(request);
  },
};
