import cv2
import numpy as np
import matplotlib.pyplot as plt
import os

def goruntu_oku(dosya_yolu):
    """Görüntüyü diskten okur, RGB formatına çevirir."""
    bgr = cv2.imread(dosya_yolu)
    if bgr is None:
        raise FileNotFoundError(f"Görüntü bulunamadı: {dosya_yolu}")
    rgb = bgr[:, :, ::-1].copy()
    return rgb

def goruntu_kaydet(goruntu, dosya_yolu):
    """RGB görüntüyü diske kaydeder."""
    os.makedirs(os.path.dirname(dosya_yolu), exist_ok=True)
    bgr = goruntu[:, :, ::-1].copy()
    cv2.imwrite(dosya_yolu, bgr)
    print(f"✅ Kaydedildi: {dosya_yolu}")

def goruntu_goster(goruntu, baslik="Görüntü", gri=False):
    """Tek bir görüntüyü Matplotlib ile gösterir."""
    plt.figure(figsize=(8, 6))
    if gri:
        plt.imshow(goruntu, cmap="gray")
    else:
        plt.imshow(goruntu)
    plt.title(baslik)
    plt.axis("off")
    plt.tight_layout()
    plt.show()

def karsilastirmali_goster(goruntular, basliklar, satir=1, dosya_yolu=None):
    """
    Birden fazla görüntüyü yan yana gösterir.
    goruntular: liste of numpy array
    basliklar:  liste of string
    """
    n = len(goruntular)
    sutun = (n + satir - 1) // satir
    fig, axs = plt.subplots(satir, sutun, figsize=(6 * sutun, 5 * satir))

    if n == 1:
        axs = [axs]
    elif satir == 1:
        axs = list(axs)
    else:
        axs = [ax for row in axs for ax in row]

    for i, (goruntu, baslik) in enumerate(zip(goruntular, basliklar)):
        if len(goruntu.shape) == 2:
            axs[i].imshow(goruntu, cmap="gray")
        else:
            axs[i].imshow(goruntu)
        axs[i].set_title(baslik, fontsize=11)
        axs[i].axis("off")

    for j in range(i + 1, len(axs)):
        axs[j].axis("off")

    plt.tight_layout()

    if dosya_yolu:
        os.makedirs(os.path.dirname(dosya_yolu), exist_ok=True)
        plt.savefig(dosya_yolu, dpi=150, bbox_inches="tight")
        print(f"✅ Rapor kaydedildi: {dosya_yolu}")

    plt.show()

def goruntu_bilgisi(goruntu, isim="Görüntü"):
    """Görüntünün temel bilgilerini yazdırır."""
    print(f"\n{'='*40}")
    print(f"  {isim}")
    print(f"{'='*40}")
    print(f"  Boyut   : {goruntu.shape}")
    print(f"  Tip     : {goruntu.dtype}")
    print(f"  Min     : {goruntu.min()}")
    print(f"  Max     : {goruntu.max()}")
    print(f"  Ortalama: {goruntu.mean():.2f}")
    print(f"{'='*40}\n")