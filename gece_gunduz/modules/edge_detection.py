import numpy as np

def prewitt_kenar(gri_goruntu):
    """Hızlandırılmış Prewitt Kenar Tespiti — Vektörize Slicing."""
    img = gri_goruntu.astype(np.float64)
    
    # X yönü gradyanı (Kaydırma yöntemi ile manuel konvolüsyon)
    gx = (img[2:, 2:] + img[1:-1, 2:] + img[:-2, 2:]) - \
         (img[2:, :-2] + img[1:-1, :-2] + img[:-2, :-2])
         
    # Y yönü gradyanı
    gy = (img[2:, 2:] + img[2:, 1:-1] + img[2:, :-2]) - \
         (img[:-2, 2:] + img[:-2, 1:-1] + img[:-2, :-2])
    
    # Gradyan büyüklüğü [cite: 86]
    G = np.sqrt(gx**2 + gy**2)

    if G.max() != 0:
        G = (G / G.max()) * 255

    # Boyut eşitleme için padding efekti (isteğe bağlı)
    G_final = np.zeros_like(img)
    G_final[1:-1, 1:-1] = G
    
    # Normalizasyon
    if G_final.max() > 0:
        G_final = (G_final / G_final.max() * 255)
    return G_final.astype(np.uint8)

def mean_konvolusyon(goruntu, pencere=3):
    """
    Mean filtre — konvolüsyon ile.
    Hem gri hem RGB görüntü destekler.
    """
    pad = pencere // 2
    if len(goruntu.shape) == 2:
        y, x = goruntu.shape
        sonuc = np.zeros_like(goruntu, dtype=np.float64)
        for i in range(y):
            for j in range(x):
                i1 = max(0, i - pad)
                i2 = min(y, i + pad + 1)
                j1 = max(0, j - pad)
                j2 = min(x, j + pad + 1)
                sonuc[i, j] = goruntu[i1:i2, j1:j2].mean()
        return sonuc.astype(np.uint8)
    else:
        sonuc = np.zeros_like(goruntu)
        for k in range(3):
            sonuc[:,:,k] = mean_konvolusyon(goruntu[:,:,k], pencere)
        return sonuc