import numpy as np

def gri_donusum(goruntu):
    """RGB görüntüyü gri tonlamaya çevirir. Formül: 0.299R + 0.587G + 0.114B"""
    r = goruntu[:, :, 0].astype(np.float64)
    g = goruntu[:, :, 1].astype(np.float64)
    b = goruntu[:, :, 2].astype(np.float64)
    gri = 0.299 * r + 0.587 * g + 0.114 * b
    return gri.astype(np.uint8)

def binary_donusum(gri_goruntu, esik=127):
    """Gri görüntüyü binary (siyah-beyaz) görüntüye çevirir."""
    binary = np.zeros_like(gri_goruntu)
    binary[gri_goruntu >= esik] = 255
    return binary

def goruntu_dondur(goruntu, aci_derece):
    """
    Görüntüyü merkez etrafında döndürür.
    Ters haritalama (inverse mapping) kullanır.
    """
    aci = np.radians(aci_derece)
    cos_a = np.cos(aci)
    sin_a = np.sin(aci)

    y, x = goruntu.shape[:2]
    cx, cy = x / 2, y / 2

    # Çıktı görüntüsü için boş array
    if len(goruntu.shape) == 3:
        sonuc = np.zeros_like(goruntu)
    else:
        sonuc = np.zeros_like(goruntu)

    for y_yeni in range(y):
        for x_yeni in range(x):
            # Merkeze göre koordinat
            dx = x_yeni - cx
            dy = y_yeni - cy

            # Ters rotasyon (kaynaktaki koordinatı bul)
            x_eski = cos_a * dx + sin_a * dy + cx
            y_eski = -sin_a * dx + cos_a * dy + cy

            x_eski_int = int(round(x_eski))
            y_eski_int = int(round(y_eski))

            if 0 <= x_eski_int < x and 0 <= y_eski_int < y:
                sonuc[y_yeni, x_yeni] = goruntu[y_eski_int, x_eski_int]

    return sonuc

def goruntu_kirp(goruntu, y1, y2, x1, x2):
    """
    Görüntüyü belirtilen koordinatlara göre kırpar.
    y1:y2 satır aralığı, x1:x2 sütun aralığı
    """
    y_max, x_max = goruntu.shape[:2]
    y1 = max(0, y1)
    y2 = min(y_max, y2)
    x1 = max(0, x1)
    x2 = min(x_max, x2)
    return goruntu[y1:y2, x1:x2].copy()

def goruntu_zoom(goruntu, olcek):
    """Bilineer interpolasyon — Kesin çözüm."""
    if olcek == 1.0: return goruntu.copy()

    h_eski, w_eski = goruntu.shape[:2]
    olcek = max(float(olcek), 0.01)
    h_yeni = max(1, int(h_eski * olcek))
    w_yeni = max(1, int(w_eski * olcek))

    # Yeni koordinat düzlemi
    y = np.linspace(0, h_eski - 1, h_yeni)
    x = np.linspace(0, w_eski - 1, w_yeni)
    x_grid, y_grid = np.meshgrid(x, y)

    # Komşu pikseller
    x0 = np.floor(x_grid).astype(int)
    x1 = np.minimum(x0 + 1, w_eski - 1)
    y0 = np.floor(y_grid).astype(int)
    y1 = np.minimum(y0 + 1, h_eski - 1)

    # Ağırlıklar
    dx = x_grid - x0
    dy = y_grid - y0

    if len(goruntu.shape) == 3:
        dx = np.expand_dims(dx, axis=-1)
        dy = np.expand_dims(dy, axis=-1)

    # İnterpolasyon (A, B, C, D köşeleri)
    A = goruntu[y0, x0]
    B = goruntu[y0, x1]
    C = goruntu[y1, x0]
    D = goruntu[y1, x1]

    sonuc = A*(1-dx)*(1-dy) + B*dx*(1-dy) + C*(1-dx)*dy + D*dx*dy
    return np.clip(sonuc, 0, 255).astype(np.uint8)

   
