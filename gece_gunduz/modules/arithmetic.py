import numpy as np

def goruntu_topla(goruntu1, goruntu2, agirlik1=0.5, agirlik2=0.5):
    """
    İki görüntüyü piksel düzeyinde ağırlıklı toplar.
    sonuc = agirlik1 × G1 + agirlik2 × G2
    """
    if goruntu1.shape != goruntu2.shape:
        raise ValueError("Görüntüler aynı boyutta olmalı!")
    
    g1 = goruntu1.astype(np.float64)
    g2 = goruntu2.astype(np.float64)
    sonuc = agirlik1 * g1 + agirlik2 * g2
    return np.clip(sonuc, 0, 255).astype(np.uint8)

def goruntu_bol(goruntu1, goruntu2, epsilon=1.0):
    """
    İki görüntüyü piksel düzeyinde böler.
    sonuc = (G1 / (G2 + 1)) × 255
    """
    if goruntu1.shape != goruntu2.shape:
        raise ValueError("Görüntüler aynı boyutta olmalı!")

    g1 = goruntu1.astype(np.float64)
    g2 = goruntu2.astype(np.float64)
    sonuc = (g1 / (g2 + float(epsilon))) * 255.0
    return np.clip(sonuc, 0, 255).astype(np.uint8)

def goruntu_fark(goruntu1, goruntu2):
    """İki görüntü arasındaki mutlak farkı hesaplar."""
    g1 = goruntu1.astype(np.float64)
    g2 = goruntu2.astype(np.float64)
    return np.clip(np.abs(g1 - g2), 0, 255).astype(np.uint8)
