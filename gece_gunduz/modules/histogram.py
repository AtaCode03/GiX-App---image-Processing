import numpy as np
import matplotlib.pyplot as plt

def histogram_hesapla(goruntu):
    """
    Görüntünün histogram değerlerini hesaplar.
    Gri görüntü için 1 kanal, RGB için 3 kanal döner.
    """
    if len(goruntu.shape) == 2:
        hist = np.zeros(256, dtype=np.int64)
        for deger in range(256):
            hist[deger] = np.sum(goruntu == deger)
        return hist
    else:
        histlar = []
        for kanal in range(3):
            hist = np.zeros(256, dtype=np.int64)
            for deger in range(256):
                hist[deger] = np.sum(goruntu[:,:,kanal] == deger)
            histlar.append(hist)
        return histlar

def histogram_goster(goruntu, baslik="Histogram"):
    """Görüntünün histogramını çizer."""
    fig, axes = plt.subplots(1, 2, figsize=(14, 4))

    # Sol: görüntü
    if len(goruntu.shape) == 2:
        axes[0].imshow(goruntu, cmap="gray")
    else:
        axes[0].imshow(goruntu)
    axes[0].set_title(baslik)
    axes[0].axis("off")

    # Sağ: histogram
    if len(goruntu.shape) == 2:
        hist = histogram_hesapla(goruntu)
        axes[1].plot(hist, color="black", linewidth=0.8)
        axes[1].fill_between(range(256), hist, alpha=0.3, color="gray")
    else:
        renkler = ["red", "green", "blue"]
        isimler = ["R", "G", "B"]
        histlar = histogram_hesapla(goruntu)
        for i, (hist, renk, isim) in enumerate(zip(histlar, renkler, isimler)):
            axes[1].plot(hist, color=renk, linewidth=0.8, label=isim)
            axes[1].fill_between(range(256), hist, alpha=0.15, color=renk)
        axes[1].legend()

    axes[1].set_title("Histogram")
    axes[1].set_xlabel("Piksel Değeri (0-255)")
    axes[1].set_ylabel("Piksel Sayısı")
    axes[1].set_xlim([0, 255])
    plt.tight_layout()
    plt.show()

def histogram_germe(goruntu):
    """
    Histogram germe (contrast stretching) / genişletme.
    Min-max normalizasyonu ile kontrast artırır.
    """
    if len(goruntu.shape) == 2:
        min_val = goruntu.min()
        max_val = goruntu.max()
        if max_val == min_val:
            return goruntu.copy()
        gerilmis = (goruntu.astype(np.float64) - min_val) / (max_val - min_val) * 255
        return gerilmis.astype(np.uint8)
    else:
        sonuc = np.zeros_like(goruntu)
        for kanal in range(3):
            k = goruntu[:,:,kanal]
            min_val = k.min()
            max_val = k.max()
            if max_val == min_val:
                sonuc[:,:,kanal] = k
            else:
                sonuc[:,:,kanal] = ((k.astype(np.float64) - min_val) /
                                    (max_val - min_val) * 255).astype(np.uint8)
        return sonuc

def histogram_karsilastir(goruntu1, goruntu2, baslik1="Önce", baslik2="Sonra"):
    """
    İki görüntünün histogramını yan yana karşılaştırır.
    GUI dışında main.py den de çağrılabilir.
    """
    import matplotlib.pyplot as plt

    fig, axs = plt.subplots(2, 2, figsize=(12, 8))
    fig.suptitle(f"Histogram Karşılaştırma: {baslik1} / {baslik2}",
                 fontsize=13, fontweight="bold")

    renkler = ["red", "green", "blue"]
    isimler = ["R", "G", "B"]

    for col, (goruntu, baslik) in enumerate([(goruntu1, baslik1),
                                              (goruntu2, baslik2)]):
        axs[0, col].imshow(goruntu)
        axs[0, col].set_title(baslik)
        axs[0, col].axis("off")

        histlar = histogram_hesapla(goruntu)
        for hist, renk, isim in zip(histlar, renkler, isimler):
            axs[1, col].plot(hist, color=renk, linewidth=0.8, label=isim)
            axs[1, col].fill_between(range(256), hist, alpha=0.15, color=renk)
        axs[1, col].set_title(f"{baslik} — Histogram")
        axs[1, col].set_xlabel("Piksel Değeri (0-255)")
        axs[1, col].set_ylabel("Piksel Sayısı")
        axs[1, col].set_xlim([0, 255])
        axs[1, col].legend()

    plt.tight_layout()
    plt.show()
