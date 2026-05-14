import numpy as np

def genisleme(goruntu, yapi_elemani=None, boyut=3):
    """Morfolojik genişleme (dilation)."""
    if yapi_elemani is None:
        yapi_elemani = np.ones((boyut, boyut), dtype=np.uint8)

    y, x = goruntu.shape
    ky, kx = yapi_elemani.shape
    pad_y, pad_x = ky // 2, kx // 2
    sonuc = np.zeros_like(goruntu)

    for i in range(y):
        for j in range(x):
            i1 = max(0, i - pad_y)
            i2 = min(y, i + pad_y + 1)
            j1 = max(0, j - pad_x)
            j2 = min(x, j + pad_x + 1)
            bolge = goruntu[i1:i2, j1:j2]
            ye = yapi_elemani[:bolge.shape[0], :bolge.shape[1]]
            if np.any(bolge[ye == 1] == 255):
                sonuc[i, j] = 255
    return sonuc

def asindirma(goruntu, yapi_elemani=None, boyut=3):
    """Morfolojik aşındırma (erosion)."""
    if yapi_elemani is None:
        yapi_elemani = np.ones((boyut, boyut), dtype=np.uint8)

    y, x = goruntu.shape
    ky, kx = yapi_elemani.shape
    pad_y, pad_x = ky // 2, kx // 2
    sonuc = np.zeros_like(goruntu)

    for i in range(y):
        for j in range(x):
            i1 = max(0, i - pad_y)
            i2 = min(y, i + pad_y + 1)
            j1 = max(0, j - pad_x)
            j2 = min(x, j + pad_x + 1)
            bolge = goruntu[i1:i2, j1:j2]
            ye = yapi_elemani[:bolge.shape[0], :bolge.shape[1]]
            if np.all(bolge[ye == 1] == 255):
                sonuc[i, j] = 255
    return sonuc

def acma(goruntu, yapi_elemani=None, boyut=3):
    """Açma = Aşındırma → Genişleme."""
    return genisleme(asindirma(goruntu, yapi_elemani, boyut),
                     yapi_elemani, boyut)

def kapama(goruntu, yapi_elemani=None, boyut=3):
    """Kapama = Genişleme → Aşındırma."""
    return asindirma(genisleme(goruntu, yapi_elemani, boyut),
                     yapi_elemani, boyut)