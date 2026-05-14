import numpy as np

def salt_pepper_gurultu(goruntu, oran=0.02):
    """
    Salt & Pepper gürültüsü ekler.
    oran: gürültülü piksel oranı (0.02 = %2)
    """
    oran = float(oran)
    oran = max(0.0, min(1.0, oran))
    sonuc = goruntu.copy()
    toplam_piksel = goruntu.shape[0] * goruntu.shape[1]
    gurultu_sayisi = int(toplam_piksel * oran)
    if gurultu_sayisi <= 0:
        return sonuc

    salt_sayisi = gurultu_sayisi // 2
    pepper_sayisi = gurultu_sayisi - salt_sayisi

    salt_y = np.random.randint(0, goruntu.shape[0], salt_sayisi)
    salt_x = np.random.randint(0, goruntu.shape[1], salt_sayisi)
    pepper_y = np.random.randint(0, goruntu.shape[0], pepper_sayisi)
    pepper_x = np.random.randint(0, goruntu.shape[1], pepper_sayisi)

    sonuc[salt_y, salt_x] = 255
    sonuc[pepper_y, pepper_x] = 0

    return sonuc
