import sys
sys.path.append(".")
from modules.utils import goruntu_oku, karsilastirmali_goster
from modules.night_transform import gece_donusumu
from modules.day_transform import gunduz_donusumu
from modules.light_simulation import isik_kaynaklarini_tespit, hale_ekle_hizli

# 1.jpg = gece görüntüsü (Kız Kulesi)
img = goruntu_oku("images/1.jpg")

# Gece → Gündüz
print("Gündüz dönüşümü...")
gunduz = gunduz_donusumu(img, parlaklik=1.8)

karsilastirmali_goster(
    [img, gunduz],
    ["Gece Orijinal (1.jpg)", "Gündüz Dönüşümü"]
)

# Gece görüntüsüne hale ekle
print("Hale tespiti...")
binary = isik_kaynaklarini_tespit(img, esik=200)
gece_hale = hale_ekle_hizli(img, binary, yogunluk=0.25, adim=2)

karsilastirmali_goster(
    [img, binary, gece_hale],
    ["Gece Orijinal", "Işık Maskesi", "Gece + Hale"]
)

# Gündüz fotoğrafıyla gece testi — 2.jpg veya 3.jpg kullan
img2 = goruntu_oku("images/2.jpg")
print("Gece dönüşümü (gündüz foto)...")
gece2 = gece_donusumu(img2, parlaklik=0.32, purkinje_kuvvet=0.5)

karsilastirmali_goster(
    [img2, gece2],
    ["Gündüz Orijinal (2.jpg)", "Gece Dönüşümü"]
)