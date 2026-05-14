import sys
import os
sys.path.append(".")

from modules.utils import goruntu_oku, goruntu_kaydet, karsilastirmali_goster
from modules.preprocessing import gri_donusum, binary_donusum, goruntu_kirp, goruntu_zoom
from modules.color_spaces import rgb_to_hsv, hsv_to_rgb
from modules.histogram import histogram_hesapla, histogram_goster, histogram_germe
from modules.thresholding import tek_esikleme
from modules.edge_detection import prewitt_kenar
from modules.morphology import genisleme, asindirma, acma, kapama
from modules.noise import salt_pepper_gurultu
from modules.filters import mean_filtre, median_filtre, unsharp_filtre, kontrast_artir
from modules.night_transform import gece_donusumu
from modules.day_transform import gunduz_donusumu
from modules.light_simulation import isik_kaynaklarini_tespit, hale_ekle_hizli

def pipeline_calistir(dosya_yolu, mod="day2night", kaydet=True):
    """
    Ana pipeline.
    mod: 'day2night' veya 'night2day'
    """
    print(f"\n{'='*50}")
    print(f"  Pipeline başlatıldı — Mod: {mod}")
    print(f"  Görüntü: {dosya_yolu}")
    print(f"{'='*50}\n")

    os.makedirs("output", exist_ok=True)

    # ── 1. ÖN İŞLEME ──
    print("[1] Ön işleme...")
    img = goruntu_oku(dosya_yolu)
    img_kirp = goruntu_kirp(img, 0, img.shape[0], 0, img.shape[1])
    img_zoom = goruntu_zoom(img, 0.5)

    karsilastirmali_goster(
        [img, img_zoom],
        ["Orijinal", "Zoom x0.5"],
        dosya_yolu="output/1_on_isleme.png"
    )

    # ── 2. ANALİZ ──
    print("[2] Analiz...")
    gri = gri_donusum(img)
    binary, esik = tek_esikleme(gri)
    print(f"    Otsu eşik: {esik}")

    print("    Prewitt kenar tespiti (bekle)...")
    # Küçük boyutta çalıştır (hız için)
    img_kucuk = goruntu_zoom(img, 0.3)
    gri_kucuk = gri_donusum(img_kucuk)
    kenar = prewitt_kenar(gri_kucuk)

    karsilastirmali_goster(
        [img, gri, binary, kenar],
        ["Orijinal", "Gri", f"Binary (eşik={esik})", "Prewitt Kenar"],
        dosya_yolu="output/2_analiz.png"
    )

    # ── 3. RENK UZAYI ──
    print("[3] Renk uzayı dönüşümü...")
    hsv = rgb_to_hsv(img)
    geri = hsv_to_rgb(hsv)

    karsilastirmali_goster(
        [img, geri],
        ["Orijinal RGB", "HSV → RGB (doğrulama)"],
        dosya_yolu="output/3_renk_uzayi.png"
    )

    # ── 4. HİSTOGRAM ──
    print("[4] Histogram ve germe...")
    gerilmis = histogram_germe(img)
    histogram_goster(img, "Orijinal Histogram")
    histogram_goster(gerilmis, "Gerilmiş Histogram")

    karsilastirmali_goster(
        [img, gerilmis],
        ["Orijinal", "Histogram Gerilmiş"],
        dosya_yolu="output/4_histogram.png"
    )

    # ── 5. DÖNÜŞÜM ──
    print(f"[5] {mod} dönüşümü yapılıyor...")
    if mod == "day2night":
        sonuc = gece_donusumu(img, parlaklik=0.32, purkinje_kuvvet=0.5)
        baslik = "Gece Dönüşümü"
    else:
        sonuc = gunduz_donusumu(img, parlaklik=1.8)
        baslik = "Gündüz Dönüşümü"

    karsilastirmali_goster(
        [img, sonuc],
        ["Orijinal", baslik],
        dosya_yolu="output/5_donusum.png"
    )

    # ── 6. MORFOLOJİ + IŞIK ──
    print("[6] Morfoloji ve ışık simülasyonu...")
    binary_isik = isik_kaynaklarini_tespit(img, esik=200)
    gen = genisleme(binary_isik, boyut=3)
    asi = asindirma(binary_isik, boyut=3)

    if mod == "day2night":
        sonuc_hale = hale_ekle_hizli(sonuc, binary_isik, yogunluk=0.25)
    else:
        sonuc_hale = sonuc

    karsilastirmali_goster(
        [binary_isik, gen, asi, sonuc_hale],
        ["Işık Maskesi", "Genişleme", "Aşındırma", "Hale Eklenmiş"],
        dosya_yolu="output/6_morfoloji_isik.png"
    )

    # ── 7. GÜRÜLTÜ + FİLTRELEME ──
    print("[7] Gürültü ve filtreleme...")
    gurultulu = salt_pepper_gurultu(sonuc_hale, oran=0.02)
    mean_t = mean_filtre(gurultulu, pencere=3)
    median_t = median_filtre(gurultulu, pencere=3)

    karsilastirmali_goster(
        [sonuc_hale, gurultulu, mean_t, median_t],
        ["Dönüşüm", "Salt&Pepper %2", "Mean Filtre", "Median Filtre"],
        dosya_yolu="output/7_gurultu_filtre.png"
    )

    # ── 8. KONTRAST + UNSHARP ──
    print("[8] Kontrast artırma ve unsharp...")
    kontrast = kontrast_artir(median_t, alfa=1.2, beta=5)
    final = unsharp_filtre(kontrast, kuvvet=1.0)

    # ── 9. FINAL RAPOR ──
    print("[9] Final rapor oluşturuluyor...")
    karsilastirmali_goster(
        [img, sonuc, sonuc_hale, final],
        ["Orijinal", baslik, "Hale Ekli", "Final"],
        satir=1,
        dosya_yolu="output/9_final_rapor.png"
    )

    if kaydet:
        goruntu_kaydet(final, "output/final_goruntu.jpg")

    print("\n✅ Pipeline tamamlandı! Çıktılar: output/ klasöründe")
    return final

if __name__ == "__main__":
    # Varsayılan: 1.jpg, night2day modu
    mod = "night2day"
    dosya = "images/1.jpg"

    if len(sys.argv) >= 3:
        dosya = sys.argv[1]
        mod   = sys.argv[2]

    pipeline_calistir(dosya, mod=mod)