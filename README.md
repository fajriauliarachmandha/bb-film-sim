# Film Sim (versi BlackBerry 10)

Situs statis: HTML, CSS, dan JavaScript ES5 biasa. Tanpa build, tanpa library, tanpa server.

## Cara memasang
1. Unggah seluruh isi folder ini ke hosting statis mana pun (Vercel, Netlify, Cloudflare Pages, GitHub Pages, atau hosting biasa).
2. Buka alamatnya di HP. Semua foto diproses di perangkat, tidak ada yang dikirim ke server.

Mencoba di komputer: `python3 -m http.server 8000`, lalu buka http://localhost:8000.

## Struktur
- index.html, css/style.css
- js/01-util sampai js/11-dialogs (urut sesuai nama; dimuat langsung oleh index.html)
- assets/logos: hanya logo BlackBerry untuk bingkai Info. Logo bisa dimatikan lewat tombol di tab Gaya.

## Catatan
- Logo BlackBerry adalah merek dagang pemiliknya. Cek ketentuannya sebelum situs dibuka untuk umum.
- Simpan foto di BlackBerry 10: tekan lama foto hasil, lalu pilih Simpan Gambar.
- LUT, resep, dan preset buatanmu tersimpan di browser (localStorage), per alamat situs.

## Pakai tanpa internet
Situs memakai Application Cache. Buka situsnya sekali saat ada internet dan tunggu sampai halaman tampil. Setelah itu seluruh aplikasi tersimpan di browser dan bisa dibuka serta dipakai tanpa internet.
- Setiap kali kamu mengganti file, ubah angka versi di baris kedua `film-sim.appcache` supaya HP mengambil versi baru. Tutup dan buka lagi situsnya dua kali untuk memakai versi baru.
- Server harus mengirim `film-sim.appcache` dengan tipe `text/cache-manifest`. `vercel.json` (Vercel) dan `_headers` (Netlify, Cloudflare Pages) sudah disiapkan. Di hosting lain, atur sendiri, misalnya lewat `.htaccess`: `AddType text/cache-manifest .appcache`.
- Kalau satu file di daftar tidak ditemukan, seluruh cache gagal dibuat. Jaga daftar di `film-sim.appcache` tetap sama dengan file yang ada.
