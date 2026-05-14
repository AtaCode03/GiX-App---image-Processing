import numpy as np

def tek_esikleme(goruntu, esik=None):
    """
    Tek eşikleme. esik=None ise Otsu benzeri
    otomatik eşik hesaplanır.
    """
    if len(goruntu.shape) == 3:
        raise ValueError("Eşikleme için gri görüntü gerekli!")

    if esik is None:
        esik = otsu_esik(goruntu)
        print(f"  Otomatik eşik: {esik}")

    binary = np.zeros_like(goruntu)
    binary[goruntu >= esik] = 255
    return binary, esik

def otsu_esik(gri):
    """
    Otsu yöntemiyle optimal eşik hesaplar.
    Sınıf içi varyansı minimize eder.
    """
    toplam = gri.size
    hist = np.zeros(256, dtype=np.int64)
    for i in range(256):
        hist[i] = np.sum(gri == i)

    en_iyi_esik = 0
    en_iyi_varyans = -1

    agirlik0 = 0
    agirlik1 = toplam
    ortalama0 = 0.0
    toplam_ortalama = np.sum(np.arange(256) * hist) / toplam

    for t in range(256):
        agirlik0 += hist[t]
        agirlik1 = toplam - agirlik0

        if agirlik0 == 0 or agirlik1 == 0:
            continue

        ortalama0 = (ortalama0 * (agirlik0 - hist[t]) + t * hist[t]) / agirlik0
        ortalama1 = (toplam_ortalama * toplam - ortalama0 * agirlik0) / agirlik1

        siniflar_arasi = agirlik0 * agirlik1 * (ortalama0 - ortalama1) ** 2

        if siniflar_arasi > en_iyi_varyans:
            en_iyi_varyans = siniflar_arasi
            en_iyi_esik = t

    return en_iyi_esik