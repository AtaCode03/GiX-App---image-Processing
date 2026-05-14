from flask import Flask, request, jsonify
from flask_cors import CORS
import cv2
import numpy as np
import base64
import sys
import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io

# Ensure modules can be imported
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from modules.preprocessing import gri_donusum, binary_donusum, goruntu_dondur, goruntu_zoom
from modules.color_spaces import rgb_to_hsv, hsv_to_rgb, rgb_to_ycbcr
from modules.histogram import histogram_hesapla, histogram_germe
from modules.arithmetic import goruntu_topla, goruntu_bol
from modules.filters import mean_filtre, median_filtre, unsharp_filtre, kontrast_artir
from modules.edge_detection import prewitt_kenar, mean_konvolusyon
from modules.noise import salt_pepper_gurultu
from modules.night_transform import gece_donusumu
from modules.day_transform import gunduz_donusumu
from modules.light_simulation import isik_kaynaklarini_tespit, hale_ekle_hizli
from modules.thresholding import tek_esikleme
from modules.morphology import genisleme, asindirma, acma, kapama

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 32 * 1024 * 1024
app.config['MAX_FORM_MEMORY_SIZE'] = 32 * 1024 * 1024
CORS(app)

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'success': True, 'status': 'ok'}), 200

# ─────────────────────────────────────────────
# YARDIMCI: görüntüyü base64'e çevir
# ─────────────────────────────────────────────
def decode_base64_image(raw_value, label):
    raw_text = str(raw_value or "").strip()
    if "," in raw_text:
        raw_text = raw_text.split(",", 1)[1].strip()
    if not raw_text:
        raise ValueError(f"{label} verisi bos geldi.")

    try:
        byte_data = base64.b64decode(raw_text)
    except Exception as exc:
        raise ValueError(f"{label} base64 olarak okunamadi.") from exc

    if not byte_data:
        raise ValueError(f"{label} verisi bos geldi.")

    np_img = np.frombuffer(byte_data, np.uint8)
    img = cv2.imdecode(np_img, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"{label} goruntusu cozumlenemedi.")
    return img

def decode_file_image(file_storage, label):
    byte_data = file_storage.read()
    if not byte_data:
        raise ValueError(f"{label} dosyasi bos geldi.")

    np_img = np.frombuffer(byte_data, np.uint8)
    img = cv2.imdecode(np_img, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"{label} goruntusu okunamadi.")
    return img

def decode_request_image(file_field, base64_field, label, required=False):
    if file_field in request.files:
        return decode_file_image(request.files[file_field], label)
    if base64_field in request.form:
        return decode_base64_image(request.form[base64_field], label)
    if required:
        raise ValueError(f"{label} yuklenmedi.")
    return None

def encode_image_base64(image, is_gray=False):
    if is_gray and len(image.shape) == 2:
        pass
    elif len(image.shape) == 3:
        image = image[:, :, ::-1]  # RGB to BGR
    success, encoded_image = cv2.imencode('.jpg', image)
    if success:
        byte_data = encoded_image.tobytes()
        base64_str = base64.b64encode(byte_data).decode('utf-8')
        return f"data:image/jpeg;base64,{base64_str}"
    return None

# ─────────────────────────────────────────────
# YARDIMCI: histogram grafik base64'e çevir
# ─────────────────────────────────────────────
def histogram_maksimum(goruntu):
    hist = histogram_hesapla(goruntu)
    if isinstance(hist, list):
        return max(float(h.max()) for h in hist)
    return float(hist.max())

def histogram_grafik_base64(goruntu, baslik="Histogram", y_max=None, isaretler=None):
    fig, ax = plt.subplots(figsize=(6, 3), facecolor='#1a1a2e')
    ax.set_facecolor('#16213e')
    if len(goruntu.shape) == 2:
        hist = histogram_hesapla(goruntu)
        ax.fill_between(range(256), hist, alpha=0.75, color='#00f0ff')
        ax.plot(hist, color='#00f0ff', linewidth=0.8)
    else:
        histlar = histogram_hesapla(goruntu)
        colors = ['#ff4d6d', '#00f0c0', '#4db8ff']
        labels = ['R', 'G', 'B']
        for hist, color, label in zip(histlar, colors, labels):
            ax.fill_between(range(256), hist, alpha=0.4, color=color, label=label)
            ax.plot(hist, color=color, linewidth=0.8)
        ax.legend(facecolor='#1a1a2e', edgecolor='none', labelcolor='white', fontsize=8)
    ax.set_title(baslik, color='#dbfcff', fontsize=10, pad=6)
    ax.set_xlabel("Piksel Değeri", color='#849495', fontsize=8)
    ax.set_ylabel("Piksel Sayısı", color='#849495', fontsize=8)
    ax.tick_params(colors='#849495', labelsize=7)
    ax.spines[:].set_color('#2a2a3e')
    ax.set_xlim([0, 255])
    if y_max is not None and y_max > 0:
        ax.set_ylim([0, y_max * 1.08])
    for isaret in isaretler or []:
        deger = float(isaret.get("deger", 0))
        renk = isaret.get("renk", "#fbbf24")
        etiket = isaret.get("etiket", str(int(deger)))
        ax.axvline(deger, color=renk, linewidth=1.4, linestyle="--", alpha=0.95)
        ax.text(deger, ax.get_ylim()[1] * 0.96, etiket,
                color=renk, fontsize=7, ha="center", va="top",
                rotation=90, fontweight="bold")
    plt.tight_layout(pad=0.5)
    buf = io.BytesIO()
    plt.savefig(buf, format='png', dpi=80, bbox_inches='tight',
                facecolor=fig.get_facecolor())
    plt.close(fig)
    buf.seek(0)
    b64 = base64.b64encode(buf.read()).decode('utf-8')
    return f"data:image/png;base64,{b64}"

def histogram_isaretleri(goruntu):
    return [
        {"deger": int(goruntu.min()), "etiket": f"min {int(goruntu.min())}", "renk": "#fbbf24"},
        {"deger": int(goruntu.max()), "etiket": f"max {int(goruntu.max())}", "renk": "#4ade80"},
    ]

def histogram_notu(once, sonra, islem_adi):
    once_min, once_max = int(once.min()), int(once.max())
    sonra_min, sonra_max = int(sonra.min()), int(sonra.max())
    once_aralik = once_max - once_min
    sonra_aralik = sonra_max - sonra_min
    if islem_adi == "germe" and once_aralik >= 235:
        return (f"Bu görüntü zaten {once_min}-{once_max} gibi geniş bir ton aralığı kullanıyor. "
                "Bu yüzden histogram germe grafiğinin şekli benzer kalır; işlem daha çok min/max değerlerini 0-255 sınırına taşır.")
    return (f"Ton aralığı {once_min}-{once_max} değerinden {sonra_min}-{sonra_max} değerine taşındı. "
            f"Kullanılan aralık {once_aralik} seviyeden {sonra_aralik} seviyeye çıktı.")

# ─────────────────────────────────────────────
# YARDIMCI: Görüntüyü ortak boyuta küçült (hız için)
# ─────────────────────────────────────────────
def resize_for_processing(img, max_dim=400):
    h, w = img.shape[:2]
    if max(h, w) > max_dim:
        scale = max_dim / max(h, w)
        return goruntu_zoom(img, scale)
    return img

def parse_float_param(name, default, min_value=None, max_value=None):
    raw = request.form.get(name, default)
    if raw is None or raw == "":
        value = float(default)
    else:
        raw_text = str(raw).strip().replace(",", ".")
        had_percent = raw_text.endswith("%")
        raw_text = raw_text.rstrip("%").strip()
        value = float(raw_text)
        if had_percent:
            value = value / 100.0
    if max_value is not None and max_value <= 1 and value > 1:
        value = value / 100.0
    if min_value is not None:
        value = max(min_value, value)
    if max_value is not None:
        value = min(max_value, value)
    return value

def parse_int_param(name, default, min_value=None, max_value=None):
    value = int(round(parse_float_param(name, default)))
    if min_value is not None:
        value = max(min_value, value)
    if max_value is not None:
        value = min(max_value, value)
    return value

def resize_cover_to_shape(goruntu, target_shape):
    target_h, target_w = target_shape[:2]
    h, w = goruntu.shape[:2]
    scale = max(target_h / max(h, 1), target_w / max(w, 1))
    resized = goruntu_zoom(goruntu, scale)
    rh, rw = resized.shape[:2]

    pad_h = max(0, target_h - rh)
    pad_w = max(0, target_w - rw)
    if pad_h or pad_w:
        if len(resized.shape) == 3:
            pad_width = ((0, pad_h), (0, pad_w), (0, 0))
        else:
            pad_width = ((0, pad_h), (0, pad_w))
        resized = np.pad(resized, pad_width, mode="edge")
        rh, rw = resized.shape[:2]

    y0 = max(0, (rh - target_h) // 2)
    x0 = max(0, (rw - target_w) // 2)
    return resized[y0:y0 + target_h, x0:x0 + target_w].copy()

def center_crop_or_pad_to_shape(goruntu, target_shape):
    target_h, target_w = target_shape[:2]
    h, w = goruntu.shape[:2]
    pad_h = max(0, target_h - h)
    pad_w = max(0, target_w - w)
    if pad_h or pad_w:
        if len(goruntu.shape) == 3:
            pad_width = ((0, pad_h), (0, pad_w), (0, 0))
        else:
            pad_width = ((0, pad_h), (0, pad_w))
        goruntu = np.pad(goruntu, pad_width, mode="edge")
        h, w = goruntu.shape[:2]
    y0 = max(0, (h - target_h) // 2)
    x0 = max(0, (w - target_w) // 2)
    return goruntu[y0:y0 + target_h, x0:x0 + target_w].copy()

def second_image_rgb(target_shape, img2_cv):
    if img2_cv is None:
        raise ValueError("Bu işlem için ikinci resim gerekli.")
    img2_rgb = img2_cv[:, :, ::-1]
    return resize_cover_to_shape(img2_rgb, target_shape)

def zoom_yakinlastir(goruntu, scale):
    scale = max(1.01, min(scale, 4.0))
    buyuk = goruntu_zoom(goruntu, scale)
    return center_crop_or_pad_to_shape(buyuk, goruntu.shape)

def zoom_uzaklastir(goruntu, scale):
    scale = max(0.1, min(scale, 0.95))
    kucuk = goruntu_zoom(goruntu, scale)
    h, w = goruntu.shape[:2]
    kh, kw = kucuk.shape[:2]
    sonuc = np.zeros_like(goruntu)
    y0 = max(0, (h - kh) // 2)
    x0 = max(0, (w - kw) // 2)
    sonuc[y0:y0 + kh, x0:x0 + kw] = kucuk[:h, :w]
    return sonuc

# ─────────────────────────────────────────────
# ANA İŞLEM ENDPOINT
# ─────────────────────────────────────────────
@app.route('/process', methods=['POST'])
def process_image():
    # 1) Resim Okuma (Dosya veya Base64 metin desteği)
    if 'image' in request.files:
        file = request.files['image']
        nparr = np.frombuffer(file.read(), np.uint8)
        if nparr.size == 0:
            return jsonify({'success': False, 'error': 'Ana resim dosyasi bos geldi.'}), 400
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    elif 'image_base64' in request.form:
        # 'data:image/jpeg;base64,....' formatından sadece veriyi ayıkla
        b64_str = request.form['image_base64']
        if ',' in b64_str: b64_str = b64_str.split(',')[1]
        if not b64_str.strip():
            return jsonify({'success': False, 'error': 'Ana resim verisi bos geldi.'}), 400
        nparr = np.frombuffer(base64.b64decode(b64_str), np.uint8)
        if nparr.size == 0:
            return jsonify({'success': False, 'error': 'Ana resim verisi bos geldi.'}), 400
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    else:
        return jsonify({'success': False, 'error': 'Resim yüklenmedi'}), 400

    if img is None:
        return jsonify({'success': False, 'error': 'Görüntü çözümlenemedi'}), 400

    # 2) İkinci Resim Okuma (Varsa)
    img2 = None
    if 'image2' in request.files:
        nparr2 = np.frombuffer(request.files['image2'].read(), np.uint8)
        if nparr2.size == 0:
            return jsonify({'success': False, 'error': 'Ikinci resim dosyasi bos geldi.'}), 400
        img2 = cv2.imdecode(nparr2, cv2.IMREAD_COLOR)
    elif 'image2_base64' in request.form:
        b64_str2 = request.form['image2_base64']
        if ',' in b64_str2: b64_str2 = b64_str2.split(',')[1]
        if not b64_str2.strip():
            return jsonify({'success': False, 'error': 'Ikinci resim verisi bos geldi.'}), 400
        nparr2 = np.frombuffer(base64.b64decode(b64_str2), np.uint8)
        if nparr2.size == 0:
            return jsonify({'success': False, 'error': 'Ikinci resim verisi bos geldi.'}), 400
        img2 = cv2.imdecode(nparr2, cv2.IMREAD_COLOR)

    img_cv = img
    action = request.form.get('action', '')

    if not action:
        return jsonify({'error': 'İşlem (action) belirtilmedi'}), 400

    # Boyutu küçült (yavaş işlemler için)
    img_small = resize_for_processing(img_cv, max_dim=300)
    img_rgb = img_small[:, :, ::-1]  # BGR → RGB

    # Ağır işlemler için daha küçük boyut
    HEAVY_ACTIONS = ["Tek Eşikleme", "Prewitt Kenar", "Morfolojik Genişleme",
                     "Morfolojik Aşınma", "Morfolojik Açma", "Morfolojik Kapama",
                     "Gece Dönüşümü", "Gündüz Dönüşümü",
                     "Mean Filtre (Gürültü)", "Median Filtre (Gürültü)"]
    if action in HEAVY_ACTIONS:
        img_small = resize_for_processing(img_cv, max_dim=200)
        img_rgb = img_small[:, :, ::-1]

    try:
        processed = None
        is_gray = False
        extra = {}  # Ek veri (histogram, eşik değeri vb.)

        # ══════════════════════════════════════════════════════
        # 1) TEMEL DÖNÜŞÜMLER
        # ══════════════════════════════════════════════════════
        if action == "Gri Dönüşüm":
            processed = gri_donusum(img_rgb)
            is_gray = True

        elif action == "Binary Dönüşüm":
            gri = gri_donusum(img_rgb)
            processed = binary_donusum(gri, esik=127)
            is_gray = True

        # ══════════════════════════════════════════════════════
        # 2) RENK UZAYI DÖNÜŞÜMLERİ
        # ══════════════════════════════════════════════════════
        elif action == "HSV Dönüşümü":
            hsv = rgb_to_hsv(img_rgb)
            h_norm = (hsv[:, :, 0] / 360.0 * 255).astype(np.uint8)
            s_norm = (hsv[:, :, 1] * 255).astype(np.uint8)
            v_norm = (hsv[:, :, 2] * 255).astype(np.uint8)
            processed = np.stack([h_norm, s_norm, v_norm], axis=2)

        elif action == "YCbCr Dönüşümü":
            processed = rgb_to_ycbcr(img_rgb)

        elif action == "Yalnızca H Kanalı":
            hsv = rgb_to_hsv(img_rgb)
            h_norm = (hsv[:, :, 0] / 360.0 * 255).astype(np.uint8)
            processed = h_norm
            is_gray = True

        elif action == "Yalnızca S Kanalı":
            hsv = rgb_to_hsv(img_rgb)
            processed = (hsv[:, :, 1] * 255).astype(np.uint8)
            is_gray = True

        elif action == "Yalnızca V Kanalı":
            hsv = rgb_to_hsv(img_rgb)
            processed = (hsv[:, :, 2] * 255).astype(np.uint8)
            is_gray = True

        # ══════════════════════════════════════════════════════
        # 3) HİSTOGRAM
        # ══════════════════════════════════════════════════════
        elif action == "Histogram Göster":
            gri = gri_donusum(img_rgb)
            hist_grafik = histogram_grafik_base64(gri, "Gri Histogram")
            hist_rgb_grafik = histogram_grafik_base64(img_rgb, "RGB Histogram")
            return jsonify({
                'success': True,
                'histogram_gray': hist_grafik,
                'histogram_rgb': hist_rgb_grafik,
                'original_image': encode_image_base64(img_rgb),
                'type': 'histogram'
            })

        elif action == "Histogram Germe":
            gri = gri_donusum(img_rgb)
            gerilmis = histogram_germe(gri)
            y_max = max(histogram_maksimum(gri), histogram_maksimum(gerilmis))
            hist_once = histogram_grafik_base64(
                gri, "Önce", y_max=y_max, isaretler=histogram_isaretleri(gri))
            hist_sonra = histogram_grafik_base64(
                gerilmis, "Sonra (Gerilmiş)", y_max=y_max,
                isaretler=histogram_isaretleri(gerilmis))
            processed = gerilmis
            is_gray = True
            extra['histogram_before'] = hist_once
            extra['histogram_after'] = hist_sonra
            extra['histogram_note'] = histogram_notu(gri, gerilmis, "germe")
            extra['histogram_after_title'] = "Sonra (Gerilmiş)"

        # ══════════════════════════════════════════════════════
        # 4) ARİTMETİK İŞLEMLER
        # ══════════════════════════════════════════════════════
        elif action == "Görüntü Toplama":
            img2_rgb = second_image_rgb(img_rgb.shape, img2)
            agirlik1 = parse_float_param('agirlik1', 0.5, 0.0, 1.0)
            agirlik2 = parse_float_param('agirlik2', 0.5, 0.0, 1.0)
            processed = goruntu_topla(img_rgb, img2_rgb, agirlik1, agirlik2)

        elif action == "Görüntü Bölme":
            img2_rgb = second_image_rgb(img_rgb.shape, img2)
            epsilon = parse_float_param('epsilon', 1.0, 0.01, 255.0)
            processed = goruntu_bol(img_rgb, img2_rgb, epsilon)

        # ══════════════════════════════════════════════════════
        # 5) KONTRAST ARTIRMA
        # ══════════════════════════════════════════════════════
        elif action == "Kontrast Artırma":
            alfa = parse_float_param('alfa', 1.5, 0.0, 5.0)
            beta = parse_float_param('beta', 10, -255.0, 255.0)
            processed = kontrast_artir(img_rgb, alfa=alfa, beta=beta)

        # ══════════════════════════════════════════════════════
        # 6) KONVOLÜSYON İŞLEMİ (MEAN)
        # ══════════════════════════════════════════════════════
        elif action == "Mean Konvolüsyon":
            pencere = parse_int_param('pencere', 5, 1, 21)
            if pencere % 2 == 0:
                pencere += 1
            processed = mean_konvolusyon(img_rgb, pencere=pencere)

        # ══════════════════════════════════════════════════════
        # 7) EŞİKLEME
        # ══════════════════════════════════════════════════════
        elif action == "Tek Eşikleme":
            gri = gri_donusum(img_rgb)
            esik_val = request.form.get('esik', None)
            if esik_val is not None and str(esik_val).strip() != "":
                esik_val = parse_int_param('esik', 127, 0, 255)
            else:
                esik_val = None
            binary_img, kullanilan_esik = tek_esikleme(gri, esik=esik_val)
            processed = binary_img
            is_gray = True
            extra['esik_degeri'] = int(kullanilan_esik)

        # ══════════════════════════════════════════════════════
        # 8) KENAR BULMA (PREWITT)
        # ══════════════════════════════════════════════════════
        elif action == "Prewitt Kenar":
            gri = gri_donusum(img_rgb)
            processed = prewitt_kenar(gri)
            is_gray = True

        # ══════════════════════════════════════════════════════
        # 9) GÜRÜLTÜ EKLEME VE TEMİZLEME
        # ══════════════════════════════════════════════════════
        elif action == "Salt Pepper Gürültü":
            oran = parse_float_param('oran', 0.05, 0.0, 1.0)
            processed = salt_pepper_gurultu(img_rgb, oran=oran)

        elif action == "Mean Filtre (Gürültü)":
            oran = parse_float_param('oran', 0.05, 0.0, 1.0)
            pencere = parse_int_param('pencere', 3, 1, 21)
            if pencere % 2 == 0:
                pencere += 1
            gurultulu = salt_pepper_gurultu(img_rgb, oran=oran)
            processed = mean_filtre(gurultulu, pencere=pencere)

        elif action == "Median Filtre (Gürültü)":
            oran = parse_float_param('oran', 0.05, 0.0, 1.0)
            pencere = parse_int_param('pencere', 3, 1, 21)
            if pencere % 2 == 0:
                pencere += 1
            gurultulu = salt_pepper_gurultu(img_rgb, oran=oran)
            processed = median_filtre(gurultulu, pencere=pencere)

        # ══════════════════════════════════════════════════════
        # 10) UNSHARP FİLTRE
        # ══════════════════════════════════════════════════════
        elif action == "Unsharp Filtre":
            kuvvet = parse_float_param('kuvvet', 1.5, 0.0, 5.0)
            processed = unsharp_filtre(img_rgb, kuvvet=kuvvet)

        # ══════════════════════════════════════════════════════
        # 11) MORFOLOJİK İŞLEMLER
        # ══════════════════════════════════════════════════════
        elif action == "Morfolojik Genişleme":
            gri = gri_donusum(img_rgb)
            esik_val = int(request.form.get('esik', 127))
            binary, _ = tek_esikleme(gri, esik=esik_val)
            boyut = int(request.form.get('boyut', 3))
            processed = genisleme(binary, boyut=boyut)
            is_gray = True

        elif action == "Morfolojik Aşınma":
            gri = gri_donusum(img_rgb)
            esik_val = int(request.form.get('esik', 127))
            binary, _ = tek_esikleme(gri, esik=esik_val)
            boyut = int(request.form.get('boyut', 3))
            processed = asindirma(binary, boyut=boyut)
            is_gray = True

        elif action == "Morfolojik Açma":
            gri = gri_donusum(img_rgb)
            esik_val = int(request.form.get('esik', 127))
            binary, _ = tek_esikleme(gri, esik=esik_val)
            boyut = int(request.form.get('boyut', 3))
            processed = acma(binary, boyut=boyut)
            is_gray = True

        elif action == "Morfolojik Kapama":
            gri = gri_donusum(img_rgb)
            esik_val = int(request.form.get('esik', 127))
            binary, _ = tek_esikleme(gri, esik=esik_val)
            boyut = int(request.form.get('boyut', 3))
            processed = kapama(binary, boyut=boyut)
            is_gray = True

        # ══════════════════════════════════════════════════════
        # 12) GECE / GÜNDÜZ DÖNÜŞÜMÜ
        # ══════════════════════════════════════════════════════
        elif action == "Gece Dönüşümü":
            parlaklik = float(request.form.get('parlaklik', 0.32))
            purkinje = float(request.form.get('purkinje', 0.5))
            sonuc = gece_donusumu(img_rgb, parlaklik=parlaklik, purkinje_kuvvet=purkinje)
            # Işık hale efekti ekle
            binary_isik = isik_kaynaklarini_tespit(img_rgb)
            processed = hale_ekle_hizli(sonuc, binary_isik, yogunluk=0.25)

        elif action == "Gündüz Dönüşümü":
            parlaklik = float(request.form.get('parlaklik', 1.8))
            processed = gunduz_donusumu(img_rgb, parlaklik=parlaklik)

        # ══════════════════════════════════════════════════════
        # 13) ESKİ İŞLEMLER (geriye dönük uyumluluk)
        # ══════════════════════════════════════════════════════
        elif action == "Görüntü Döndürme":
            angle = parse_float_param('angle', 90, -360.0, 360.0)
            # cv2.warpAffine yerine manuel goruntu_dondur kullaniyoruz
            processed = goruntu_dondur(img_rgb, angle)

        elif action == "Görüntü Kırpma":
            x = parse_int_param('x', 0, 0)
            y = parse_int_param('y', 0, 0)
            crop_w = parse_int_param('crop_w', img_small.shape[1], 1)
            crop_h = parse_int_param('crop_h', img_small.shape[0], 1)
            ih, iw = img_small.shape[:2]
            x = max(0, min(x, iw - 1))
            y = max(0, min(y, ih - 1))
            crop_w = max(1, min(crop_w, iw - x))
            crop_h = max(1, min(crop_h, ih - y))
            processed = img_small[y:y + crop_h, x:x + crop_w, ::-1]

        elif action == "Görüntü Yaklaştırma":
            scale = parse_float_param('scale', 1.5, 1.01, 4.0)
            processed = zoom_yakinlastir(img_rgb, scale)

        elif action == "Görüntü Uzaklaştırma":
            scale = parse_float_param('scale', 0.5, 0.1, 0.95)
            processed = zoom_uzaklastir(img_rgb, scale)

        elif action == "Görüntü Yaklaştırma/Uzaklaştırma":
            scale = parse_float_param('scale', 1.5, 0.1, 4.0)
            processed = zoom_yakinlastir(img_rgb, scale) if scale >= 1 else zoom_uzaklastir(img_rgb, scale)

        else:
            return jsonify({'error': f'Geçersiz işlem: {action}'}), 400

        result_base64 = encode_image_base64(processed, is_gray=is_gray)
        if result_base64:
            response = {'success': True, 'processed_image': result_base64}
            response.update(extra)
            return jsonify(response)
        else:
            return jsonify({'error': 'Görüntü encode edilemedi'}), 500

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
