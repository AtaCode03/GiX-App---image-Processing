import numpy as np

def rgb_to_hsv(goruntu):
    """
    RGB görüntüyü HSV'ye dönüştürür.
    H: 0-360, S: 0-1, V: 0-1
    """
    img = goruntu.astype(np.float64) / 255.0
    r, g, b = img[:,:,0], img[:,:,1], img[:,:,2]

    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    delta = cmax - cmin

    # Value
    v = cmax

    # Saturation
    # color_spaces.py içindeki s hesaplaması
    s = np.zeros_like(cmax)
    mask = (cmax > 0)
    s[mask] = delta[mask] / cmax[mask]

    # Hue
    h = np.zeros_like(r)

    # cmax == r
    mask_r = (cmax == r) & (delta != 0)
    h[mask_r] = 60 * (((g[mask_r] - b[mask_r]) / delta[mask_r]) % 6)

    # cmax == g
    mask_g = (cmax == g) & (delta != 0)
    h[mask_g] = 60 * (((b[mask_g] - r[mask_g]) / delta[mask_g]) + 2)

    # cmax == b
    mask_b = (cmax == b) & (delta != 0)
    h[mask_b] = 60 * (((r[mask_b] - g[mask_b]) / delta[mask_b]) + 4)

    h = h % 360

    hsv = np.stack([h, s, v], axis=2)
    return hsv

def hsv_to_rgb(hsv):
    """
    HSV görüntüyü RGB'ye dönüştürür.
    H: 0-360, S: 0-1, V: 0-1 → RGB: 0-255
    """
    h, s, v = hsv[:,:,0].copy(), hsv[:,:,1].copy(), hsv[:,:,2].copy()

    # 360 derece sınır hatası düzeltmesi
    h = h % 360 
    s = np.clip(s, 0, 1)
    v = np.clip(v, 0, 1)

    c = v * s
    x = c * (1 - np.abs((h / 60) % 2 - 1))
    m = v - c

    r = np.zeros_like(h)
    g = np.zeros_like(h)
    b = np.zeros_like(h)

    mask0 = (h >= 0)   & (h < 60)
    mask1 = (h >= 60)  & (h < 120)
    mask2 = (h >= 120) & (h < 180)
    mask3 = (h >= 180) & (h < 240)
    mask4 = (h >= 240) & (h < 300)
    mask5 = (h >= 300) & (h < 360)

    r[mask0], g[mask0], b[mask0] = c[mask0], x[mask0], 0
    r[mask1], g[mask1], b[mask1] = x[mask1], c[mask1], 0
    r[mask2], g[mask2], b[mask2] = 0, c[mask2], x[mask2]
    r[mask3], g[mask3], b[mask3] = 0, x[mask3], c[mask3]
    r[mask4], g[mask4], b[mask4] = x[mask4], 0, c[mask4]
    r[mask5], g[mask5], b[mask5] = c[mask5], 0, x[mask5]

    r = ((r + m) * 255).clip(0, 255).astype(np.uint8)
    g = ((g + m) * 255).clip(0, 255).astype(np.uint8)
    b = ((b + m) * 255).clip(0, 255).astype(np.uint8)

    return np.stack([r, g, b], axis=2)

def rgb_to_ycbcr(goruntu):
    """
    RGB → YCbCr dönüşümü.
    Gündüz→Gece parlaklık analizinde kullanılır.
    """
    img = goruntu.astype(np.float64)
    y  =  0.299  * img[:,:,0] + 0.587  * img[:,:,1] + 0.114  * img[:,:,2]
    cb = -0.16875 * img[:,:,0] - 0.33126 * img[:,:,1] + 0.5    * img[:,:,2] + 128
    cr =  0.5    * img[:,:,0] - 0.41869 * img[:,:,1] - 0.08131 * img[:,:,2] + 128

    y  = np.clip(y,  0, 255)
    cb = np.clip(cb, 0, 255)
    cr = np.clip(cr, 0, 255)

    return np.stack([y, cb, cr], axis=2).astype(np.uint8)