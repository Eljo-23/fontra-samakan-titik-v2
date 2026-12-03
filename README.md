# Samakan Titik (plugin Fontra, prototipe)

## Pasang
1. Buat repository GitHub publik `fontra-samakan-titik`, unggah semua file ke root.
2. Di Fontra: Plugin Manager > + > ketik `username/fontra-samakan-titik`.
3. Muat ulang editor glyph. Panel ada di sidebar kanan.

## Pakai
Coba dulu di salinan font.
1. Siapkan dua layer/source pada satu glyph (tegas dan meleleh).
2. Atur titik awal dan urutan kontur agar sepasang.
3. Klik "Muat layer", pilih keduanya, klik "Samakan titik". Bisa di-undo.

## Batasan
Hanya kontur tertutup dan kurva kubik. Jumlah kontur harus sama. Pasangan titik ditebak dari posisi di keliling.

## Tegaskan otomatis
Master 2 berisi bentuk organik. Master 1 (harus sudah ada) akan ditimpa dengan versi bersudut yang jumlah titiknya sama. Toleransi besar = bentuk makin sederhana.
