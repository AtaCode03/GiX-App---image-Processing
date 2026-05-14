import numpy as np
from modules.color_spaces import rgb_to_hsv, hsv_to_rgb
from modules.filters import kontrast_artir
from modules.histogram import histogram_germe

def gece_donusumu(goruntu, parlaklik=0.30, purkinje_kuvvet=0.5):
    """Gündüz → Gece dönüşümü — yumuşak geçişli."""
    hsv = rgb_to_hsv(goruntu)
    h = hsv[:,:,0].copy()
    s = hsv[:,:,1].copy()
    v = hsv[:,:,2].copy()

    yukseklik = goruntu.shape[0]

    # Yumuşak geçiş maskesi (gradient)
    gecis = np.linspace(1.0, 0.0, yukseklik)  # üstten alta 1→0

    # Parlaklığı düşür (tüm görüntü)
    v = v * parlaklik

    # Gökyüzü tonu: sadece orijinalde açık/mavi olan pikselleri etkile
    # H: 180-260 arası zaten mavi/mor, bunları daha da koyulaştır
    # Diğer renkleri (turuncu bulutlar) daha az etkile
    for i in range(yukseklik):
        agirlik = gecis[i]  # üstte tam etki, altta sıfır
        if agirlik < 0.05:
            continue
        # Sadece gökyüzü rengi (mavi-mor arası) olan pikselleri etkile
        maske_gokyuzu = (h[i] > 160) & (h[i] < 280)
        h[i][maske_gokyuzu] = (
            h[i][maske_gokyuzu] * (1 - agirlik * 0.3) + 220 * (agirlik * 0.3)
        ) % 360
        s[i][maske_gokyuzu] = np.clip(
            s[i][maske_gokyuzu] + agirlik * 0.15, 0, 1
        )

    hsv_yeni = np.stack([h, s, v], axis=2)
    gece = hsv_to_rgb(hsv_yeni)

    # Hafif kontrast artır
    gece = kontrast_artir(gece, alfa=1.3, beta=0)

    # Purkinje Etkisi
    gece = purkinje_etkisi(gece, esik=70, kuvvet=purkinje_kuvvet)

    return gece

def purkinje_etkisi(goruntu, esik=70, kuvvet=0.5):
    """Düşük lüminans bölgelerinde mavi kayması[cite: 119]."""
    r = goruntu[:,:,0].astype(np.float64)
    g = goruntu[:,:,1].astype(np.float64)
    b = goruntu[:,:,2].astype(np.float64)

    # Lüminans haritası [cite: 117]
    L = 0.299 * r + 0.587 * g + 0.114 * b
    maske = L < esik

    # Mavi kanal artışı [cite: 121]
    b_yeni = b.copy()
    b_yeni[maske] = np.clip(b[maske] + kuvvet * (esik - L[maske]), 0, 255)
    
    # Gerçekçilik için: Kırmızı kanalını hafif baskıla (biyolojik kayma)
    r_yeni = r.copy()
    r_yeni[maske] = r[maske] * 0.85 

    return np.stack([
        r_yeni.astype(np.uint8),
        g.astype(np.uint8),
        b_yeni.astype(np.uint8)
    ], axis=2)