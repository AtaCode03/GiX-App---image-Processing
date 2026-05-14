import numpy as np

def mean_filtre(goruntu, pencere=3):
    """Ortalama filtre — gürültü azaltma."""
    pad = pencere // 2
    if len(goruntu.shape) == 3:
        sonuc = np.zeros_like(goruntu)
        for k in range(3):
            sonuc[:,:,k] = mean_filtre(goruntu[:,:,k], pencere)
        return sonuc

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

def median_filtre(goruntu, pencere=3):
    """Medyan filtre — Salt&Pepper için ideal."""
    pad = pencere // 2
    if len(goruntu.shape) == 3:
        sonuc = np.zeros_like(goruntu)
        for k in range(3):
            sonuc[:,:,k] = median_filtre(goruntu[:,:,k], pencere)
        return sonuc

    y, x = goruntu.shape
    sonuc = np.zeros_like(goruntu)
    for i in range(y):
        for j in range(x):
            i1 = max(0, i - pad)
            i2 = min(y, i + pad + 1)
            j1 = max(0, j - pad)
            j2 = min(x, j + pad + 1)
            sonuc[i, j] = np.median(goruntu[i1:i2, j1:j2])
    return sonuc.astype(np.uint8)

def unsharp_filtre(goruntu, kuvvet=1.5, pencere=3):
    """
    Unsharp maskeleme — netlik artırma.
    Keskin = Orijinal + kuvvet × (Orijinal - Bulanık)
    """
    bulanik = mean_filtre(goruntu, pencere)
    goruntu_f = goruntu.astype(np.float64)
    bulanik_f = bulanik.astype(np.float64)
    keskin = goruntu_f + kuvvet * (goruntu_f - bulanik_f)
    return np.clip(keskin, 0, 255).astype(np.uint8)

def kontrast_artir(goruntu, alfa=1.3, beta=10):
    """
    Kontrast artırma.
    yeni = alfa × piksel + beta
    alfa > 1 kontrast artırır, beta parlaklık ekler.
    """
    sonuc = goruntu.astype(np.float64) * alfa + beta
    return np.clip(sonuc, 0, 255).astype(np.uint8)