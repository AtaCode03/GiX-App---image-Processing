import numpy as np
from modules.preprocessing import gri_donusum

import numpy as np

def isik_kaynaklarini_tespit(goruntu, hassasiyet=60):
    """Her resme uyum sağlayan istatistiksel ışık tespiti."""
    r = goruntu[:,:,0].astype(np.float64)
    g = goruntu[:,:,1].astype(np.float64)
    b = goruntu[:,:,2].astype(np.float64)

    # Sarı/Turuncu ışık dengesi analizi
    sari_kanal = (r + g) / 2
    isik_maskesi = (r > 150) & (g > 130) & (sari_kanal > b + hassasiyet)

    # Resmin genel parlaklığına göre adaptif eşikleme [cite: 83, 109]
    L = 0.299 * r + 0.587 * g + 0.114 * b
    # Ortalama parlaklığın 2 standart sapma üzerindeki yerleri 'parlak' kabul et
    parlak_alanlar = L > np.mean(L) + np.std(L) * 2 

    final_maske = isik_maskesi & parlak_alanlar
    binary = np.zeros(goruntu.shape[:2], dtype=np.uint8)
    binary[final_maske] = 255
    return binary

def hale_olustur_fiziksel(boyut, k=0.04):
    """
    Ters-Kare Yasası Uygulaması[cite: 134]:
    I(d) = I0 / (1 + k * d^2)
    """
    y, x = np.ogrid[-boyut:boyut+1, -boyut:boyut+1]
    mesafe_kare = x**2 + y**2
    # I0 (merkez yoğunluğu) 1.0 kabul edilmiştir
    hale = 1.0 / (1 + k * mesafe_kare)
    return hale

def hale_ekle_hizli(goruntu, binary_maske, yogunluk=0.4, k=0.03):
    """
    Tespit edilen her ışık noktasına Ters-Kare Yasası ile hale ekler[cite: 132].
    """
    sonuc = goruntu.astype(np.float64)
    y_isik, x_isik = np.where(binary_maske == 255)
    
    boyut = 15 # Hale yayılım yarıçapı
    fiziksel_maske = hale_olustur_fiziksel(boyut, k=k)
    
    # Performans için: Tüm ışık noktalarını tek tek dönmek yerine 
    # seyreltilmiş (downsampled) koordinatlar üzerinden gitmek gerekebilir.
    # Örnekleme: Her 3 pikselde bir işlem yap
    for i in range(0, len(y_isik), 4):
        y, x = y_isik[i], x_isik[i]
        
        # Koordinat sınırları
        y1, y2 = max(0, y-boyut), min(goruntu.shape[0], y+boyut+1)
        x1, x2 = max(0, x-boyut), min(goruntu.shape[1], x+boyut+1)
        
        # Fiziksel maskenin ilgili kesitini al
        m_y1, m_y2 = boyut-(y-y1), boyut+(y2-y)
        m_x1, m_x2 = boyut-(x-x1), boyut+(x2-x)
        maske_kesit = fiziksel_maske[m_y1:m_y2, m_x1:m_x2]
        
        # Işık rengi (Sarımtırak/Turuncu) [cite: 136]
        # Her kanal için ağırlıklı toplama
        sonuc[y1:y2, x1:x2, 0] += maske_kesit * 180 * yogunluk # Red
        sonuc[y1:y2, x1:x2, 1] += maske_kesit * 120 * yogunluk # Green
        sonuc[y1:y2, x1:x2, 2] += maske_kesit * 40  * yogunluk # Blue
        
    return np.clip(sonuc, 0, 255).astype(np.uint8)