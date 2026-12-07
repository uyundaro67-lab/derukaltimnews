const PROJECT_ID = "nusantara-news-project";
const KOLEKSI = "articles";
const SITE = "https://derukaltimnews.netlify.app";

const esc = (s) => String(s || "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;")
  .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const id = (q.id || "").split("/")[0].replace(/[^\w-]/g, "");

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

  // Foto yang diunggah dari galeri tersimpan sebagai base64: sajikan sebagai gambar
  if (q.img === "1") {
    const m = /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(fotoData);
    if (m) {
      return {
        statusCode: 200,
        headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=86400" },
        body: m[2],
        isBase64Encoded: true,
      };
    }
    return { statusCode: 302, headers: { Location: foto }, body: "" };
  }

  const linkBagi = `${SITE}/.netlify/functions/share?id=${id}`;
  if (fotoData) foto = `${linkBagi}&img=1`;
  const tujuan = `${SITE}/?berita=${id}`;

  // Catatan: TIDAK memakai meta refresh. Crawler Facebook bisa mengikutinya lalu
  // membaca halaman utama (berita lain). Pengunjung manusia tetap diarahkan lewat JavaScript.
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

  return {
    statusCode: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: html,
  };
};
