"""
Test görüntülerini Unsplash'ten indirir.
Kullanım: python3 indir_test_goruntuleri.py
"""

import urllib.request
import os

os.makedirs("images", exist_ok=True)

# Unsplash — doğrudan indirilebilir şehir fotoğrafları
# Gündüz şehir + gece şehir karışık, minimum 1280x720
GORUNTULAR = [
    # (dosya_adi, url, aciklama)
    ("gunduz_1.jpg",
     "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1280&q=85",
     "Gündüz şehir manzarası"),

    ("gunduz_2.jpg",
     "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=1280&q=85",
     "Gündüz metropol"),

    ("gunduz_3.jpg",
     "https://images.unsplash.com/photo-1444723121867-7a241cacace9?w=1280&q=85",
     "Gündüz sokak"),

    ("gece_1.jpg",
     "https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1280&q=85",
     "Gece şehir"),

    ("gece_2.jpg",
     "https://images.unsplash.com/photo-1534430480872-3498386e7856?w=1280&q=85",
     "Gece sokak lambası"),

    ("gece_3.jpg",
     "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1280&q=85",
     "Gece köprü"),

    ("karisik_1.jpg",
     "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1280&q=85",
     "Alacakaranlık"),

    ("karisik_2.jpg",
     "https://images.unsplash.com/photo-1486325212027-8081e485255e?w=1280&q=85",
     "Gün batımı şehir"),
]

print("="*50)
print("  Test Görüntüleri İndiriliyor")
print("="*50)

basarili = 0
for dosya, url, aciklama in GORUNTULAR:
    hedef = os.path.join("images", dosya)
    if os.path.exists(hedef):
        print(f"⏭️  Zaten var: {dosya}")
        basarili += 1
        continue
    try:
        print(f"⬇️  İndiriliyor: {dosya} ({aciklama})...")
        req = urllib.request.Request(url, headers={
            "User-Agent": "Mozilla/5.0"
        })
        with urllib.request.urlopen(req, timeout=15) as r:
            with open(hedef, "wb") as f:
                f.write(r.read())
        boyut = os.path.getsize(hedef) // 1024
        print(f"✅  {dosya} — {boyut} KB")
        basarili += 1
    except Exception as e:
        print(f"❌  {dosya} indirilemedi: {e}")

print(f"\n{'='*50}")
print(f"  {basarili}/{len(GORUNTULAR)} görüntü hazır → images/ klasöründe")
print(f"{'='*50}")