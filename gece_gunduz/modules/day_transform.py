import numpy as np
from modules.color_spaces import rgb_to_hsv, hsv_to_rgb
from modules.filters import unsharp_filtre
from modules.histogram import histogram_germe


def gunduz_donusumu(goruntu, parlaklik=1.8):
    """Gece → Gündüz dönüşümü"""

    hsv = rgb_to_hsv(goruntu)

    h = hsv[:, :, 0].copy()
    s = hsv[:, :, 1].copy()
    v = hsv[:, :, 2].copy()

    # Gökyüzü gradyanı
    h, s, v = gokyuzu_gradyan_ekle(goruntu, h, s, v)

    yukseklik = goruntu.shape[0]

    # Üstten alta geçiş
    gecis = np.linspace(1.0, 0.0, yukseklik)

    # Global parlaklık
    v = np.clip(v * (1 + (parlaklik - 1) * 0.7), 0, 1)

    for i in range(yukseklik):

        agirlik = gecis[i]

        if agirlik < 0.05:
            continue

        maske_gokyuzu = (
            (h[i] > 170) & (h[i] < 240) &
            (s[i] > 0.10) & (s[i] < 0.6) &
            (v[i] > 0.2)
        )

        # Gökyüzü tonunu açık maviye kaydır
        h[i][maske_gokyuzu] = (
            h[i][maske_gokyuzu] * (1 - agirlik * 0.4)
            + 200 * (agirlik * 0.4)
        ) % 360

        s[i][maske_gokyuzu] = np.clip(
            s[i][maske_gokyuzu] * (1 - agirlik * 0.3),
            0,
            1
        )

        v[i][maske_gokyuzu] = np.clip(
            v[i][maske_gokyuzu] * (1 + agirlik * 0.4),
            0,
            1
        )

    hsv_yeni = np.stack([h, s, v], axis=2)

    gunduz = hsv_to_rgb(hsv_yeni)

    # Yapay ışıkları azalt
    gunduz = isik_noktalarini_sondur(goruntu, gunduz)

    # Histogram germe
    gunduz = histogram_germe(gunduz)

    # Hafif keskinleştirme
    gunduz = unsharp_filtre(gunduz, kuvvet=0.5)

    return gunduz


def isik_noktalarini_sondur(orijinal, gunduz):
    """Sarı/turuncu yapay ışıkları azalt"""

    r = orijinal[:, :, 0].astype(np.float64)
    g = orijinal[:, :, 1].astype(np.float64)
    b = orijinal[:, :, 2].astype(np.float64)

    intensity = (r + g + b) / 3

    sari_maske = (
        (r > 200) &
        (g > 140) &
        (b < 120) &
        (r > b + 80) &
        (intensity > 180)
    )

    sonuc = gunduz.astype(np.float64)

    zayiflatma = np.clip(intensity / 255, 0.5, 1)

    for kanal in range(3):

        kanal_veri = sonuc[:, :, kanal]

        kanal_veri[sari_maske] = np.clip(
            kanal_veri[sari_maske] *
            (1 - zayiflatma[sari_maske] * 0.4) + 20,
            0,
            255
        )

        sonuc[:, :, kanal] = kanal_veri

    return sonuc.astype(np.uint8)


def gokyuzu_gradyan_ekle(goruntu, h, s, v):
    """Atmosferik gökyüzü gradyanı ekler"""

    yukseklik = goruntu.shape[0]

    for i in range(yukseklik):

        oran = 1 - (i / yukseklik)

        maske_gokyuzu = (
            (h[i] > 170) & (h[i] < 240) &
            (s[i] > 0.10) & (s[i] < 0.6) &
            (v[i] > 0.2)
        )

        hedef_hue = 210

        h[i][maske_gokyuzu] = (
            h[i][maske_gokyuzu] * (1 - oran * 0.5) +
            hedef_hue * (oran * 0.5)
        ) % 360

        s[i][maske_gokyuzu] = np.clip(
            s[i][maske_gokyuzu] * (0.8 + oran * 0.2),
            0,
            1
        )

        v[i][maske_gokyuzu] = np.clip(
            v[i][maske_gokyuzu] * (1 + oran * 0.3),
            0,
            1
        )

    return h, s, v