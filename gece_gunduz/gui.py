import tkinter as tk
from tkinter import filedialog
import numpy as np
import sys, os
import time
sys.path.append(".")

from modules.utils import goruntu_oku, goruntu_kaydet
from modules.preprocessing import (gri_donusum, binary_donusum,
                                    goruntu_kirp, goruntu_zoom, goruntu_dondur)
from modules.color_spaces import rgb_to_hsv, hsv_to_rgb
from modules.histogram import histogram_germe
from modules.thresholding import tek_esikleme
from modules.edge_detection import prewitt_kenar, mean_konvolusyon
from modules.morphology import genisleme, asindirma, acma, kapama
from modules.noise import salt_pepper_gurultu
from modules.filters import mean_filtre, median_filtre, unsharp_filtre, kontrast_artir
from modules.night_transform import gece_donusumu
from modules.day_transform import gunduz_donusumu
from modules.light_simulation import isik_kaynaklarini_tespit, hale_ekle_hizli
from modules.arithmetic import goruntu_topla, goruntu_bol, goruntu_fark

try:
    from PIL import Image, ImageTk
    PIL_VAR = True
except ImportError:
    PIL_VAR = False

# ── Renkler ───────────────────────────────────────
BG      = "#1a1a2e"
BG2     = "#16213e"
BG3     = "#0f3460"
YAZI    = "#e0e0e0"
YAZI2   = "#a0a0b0"
MAVI    = "#4cc9f0"
YESIL   = "#4ade80"
KIRMIZI = "#f87171"
SARI    = "#fbbf24"

ISLEMLER = [
    ("🌇 Gündüz → Gece",          "donusum"),
    ("🌅 Gece → Gündüz",          "donusum"),
    ("⬛ Gri Dönüşüm",            "temel"),
    ("🔲 Binary Dönüşüm",         "temel"),
    ("🔄 Görüntü Döndürme (15°)", "temel"),
    ("🔄 Görüntü Döndürme (45°)", "temel"),
    ("✂️ Görüntü Kırpma",         "temel"),
    ("🔍 Zoom x0.5",              "temel"),
    ("🔍 Zoom x1.5",              "temel"),
    ("🎨 HSV Dönüşümü",           "renk"),
    ("📈 Giriş Histogramı",       "renk"),
    ("📊 Histogram Germe",        "renk"),
    ("💡 Kontrast Artırma",       "renk"),
    ("➕ Aritmetik: Toplama",     "aritmetik"),
    ("➗ Aritmetik: Bölme",       "aritmetik"),
    ("↔️ Aritmetik: Fark",        "aritmetik"),
    ("🔳 Prewitt Kenar",          "analiz"),
    ("🔲 Konvolüsyon (Mean)",     "analiz"),
    ("⬜ Tek Eşikleme (Manuel)",  "analiz"),
    ("⬜ Tek Eşikleme (Otsu)",    "analiz"),
    ("⬛ Morfoloji: Genişleme",   "morfoloji"),
    ("⬛ Morfoloji: Aşındırma",   "morfoloji"),
    ("⬛ Morfoloji: Açma",        "morfoloji"),
    ("⬛ Morfoloji: Kapama",      "morfoloji"),
    ("🌫️ Salt&Pepper Gürültü",   "gurultu"),
    ("🧹 Mean Filtre",            "gurultu"),
    ("🧹 Median Filtre",          "gurultu"),
    ("✨ Unsharp Filtre",         "gurultu"),
]

GRUP_RENK = {
    "donusum":   "#a6e3a1",
    "temel":     "#89b4fa",
    "renk":      "#cba6f7",
    "aritmetik": "#89dceb",
    "analiz":    "#f38ba8",
    "morfoloji": "#fab387",
    "gurultu":   "#f9e2af",
}


class App:
    def __init__(self, root):
        self.root = root
        self.root.title("Gece / Gündüz Dönüşüm Sistemi")
        self.root.configure(bg=BG)
        ekran_w = self.root.winfo_screenwidth()
        ekran_h = self.root.winfo_screenheight()
        self.root.geometry(f"{ekran_w}x{ekran_h}+0+0")

        self.orijinal = None
        self.sonuc    = None
        self.img_en   = 1
        self.img_boy  = 1
        self.secili   = tk.StringVar(value=ISLEMLER[0][0])
        self.dosya_yolu = ""
        self.sahne_modu = "bos"
        self.hist_animasyon_id = None
        self.hist_serileri = []
        self.hist_esikler = []

        self._ui()
        self.root.bind("<Configure>", self._yeniden_boyutlandir)

    # ── Ana layout ───────────────────────────────
    def _ui(self):
        # Başlık
        tk.Label(self.root,
                 text="🌆  Gece / Gündüz Görüntü Dönüşüm Sistemi",
                 font=("Helvetica", 16, "bold"),
                 bg=BG, fg=MAVI).pack(pady=(10, 2))
        tk.Label(self.root,
                 text="Piksel & Matris Düzeyinde — Sıfırdan Kodlanmış Algoritmalar",
                 font=("Helvetica", 9), bg=BG, fg=YAZI2).pack(pady=(0, 6))

        # İçerik satırı
        satir = tk.Frame(self.root, bg=BG)
        satir.pack(fill="both", expand=True, padx=10, pady=(0, 8))

        # ── SOL PANEL (3 parça: başlık | liste | butonlar) ──
        sol = tk.Frame(satir, bg=BG2, width=250)
        sol.pack(side="left", fill="y", padx=(0, 10))
        sol.pack_propagate(False)

        # 1) Başlık + yükle
        ust = tk.Frame(sol, bg=BG2)
        ust.pack(fill="x", padx=8, pady=(10, 4))
        self._ust_bolum(ust)

        # 2) Scrollable işlem listesi (esnek)
        orta = tk.Frame(sol, bg=BG2)
        orta.pack(fill="both", expand=True, padx=4, pady=0)
        self._islem_listesi(orta)

        # 3) Parametreler + butonlar (sabit altta)
        alt = tk.Frame(sol, bg=BG2)
        alt.pack(fill="x", padx=8, pady=(4, 10))
        self._alt_bolum(alt)

        # ── SAĞ: Görüntü alanı ──
        sag = tk.Frame(satir, bg=BG)
        sag.pack(side="left", fill="both", expand=True)
        self._goruntu_alani(sag)

    # ── Üst: Görüntü yükle ───────────────────────
    def _ust_bolum(self, f):
        tk.Label(f, text="📁  Görüntü", font=("Helvetica", 10, "bold"),
                 bg=BG2, fg=MAVI).pack(anchor="w")
        tk.Button(f, text="  Fotoğraf Seç ve Yükle  ", command=self.yukle,
                  bg=MAVI, fg="#000", font=("Helvetica", 10, "bold"),
                  relief="flat", cursor="hand2"
                  ).pack(fill="x", pady=(4, 2))
        self.lbl_dosya = tk.Label(f, text="seçilmedi",
                                   bg=BG2, fg=YAZI2,
                                   font=("Helvetica", 8), wraplength=220)
        self.lbl_dosya.pack(anchor="w")
        tk.Frame(f, bg=BG3, height=1).pack(fill="x", pady=(8, 0))

    # ── Orta: Scrollable işlem listesi ───────────
    def _islem_listesi(self, f):
        tk.Label(f, text="🛠️  İşlem Seç",
                 font=("Helvetica", 10, "bold"),
                 bg=BG2, fg=MAVI).pack(anchor="w", padx=4, pady=(6, 2))

        # Canvas + scrollbar
        canvas = tk.Canvas(f, bg=BG2, highlightthickness=0)
        sb = tk.Scrollbar(f, orient="vertical", command=canvas.yview)
        canvas.configure(yscrollcommand=sb.set)

        sb.pack(side="right", fill="y")
        canvas.pack(side="left", fill="both", expand=True)

        ic = tk.Frame(canvas, bg=BG2)
        pencere = canvas.create_window((0, 0), window=ic, anchor="nw")

        def boyut_guncelle(e):
            canvas.configure(scrollregion=canvas.bbox("all"))
            canvas.itemconfig(pencere, width=canvas.winfo_width())

        ic.bind("<Configure>", boyut_guncelle)
        canvas.bind("<Configure>",
                    lambda e: canvas.itemconfig(pencere,
                                                width=canvas.winfo_width()))

        # Fare tekerleği
        def tekerlek(e):
            canvas.yview_scroll(int(-1*(e.delta/120)), "units")
        canvas.bind_all("<MouseWheel>", tekerlek)

        # Radyo butonları
        onceki_grup = None
        for isim, grup in ISLEMLER:
            if grup != onceki_grup:
                tk.Label(ic, text=f"── {grup.upper()} ──",
                         font=("Helvetica", 7, "bold"),
                         bg=BG2,
                         fg=GRUP_RENK.get(grup, YAZI2)
                         ).pack(anchor="w", padx=6, pady=(8, 1))
                onceki_grup = grup

            tk.Radiobutton(ic, text=isim,
                           variable=self.secili, value=isim,
                           bg=BG2, fg=YAZI,
                           selectcolor=BG3,
                           activebackground=BG2,
                           activeforeground=MAVI,
                           indicatoron=False,
                           anchor="w",
                           relief="flat",
                           font=("Helvetica", 9),
                           cursor="hand2"
                           ).pack(fill="x", padx=10, pady=2, ipady=3)

    # ── Alt: Parametreler + butonlar ─────────────
    def _alt_bolum(self, f):
        tk.Frame(f, bg=BG3, height=1).pack(fill="x", pady=(0, 6))

        tk.Label(f, text="🎚️  Parametreler",
                 font=("Helvetica", 10, "bold"),
                 bg=BG2, fg=MAVI).pack(anchor="w")

        self.p_parlaklik = self._slider(f, "Parlaklık / Kuvvet",
                                         0.10, 2.00, 0.32, 0.01)
        self.p_purkinje  = self._slider(f, "Purkinje yoğunluğu",
                                         0.00, 1.50, 0.50, 0.05)
        self.p_hale      = self._slider(f, "Hale yoğunluğu",
                                         0.00, 1.00, 0.25, 0.05)
        self.p_gurultu   = self._slider(f, "Gürültü oranı",
                                         0.00, 0.10, 0.02, 0.005)

        tk.Frame(f, bg=BG3, height=1).pack(fill="x", pady=(6, 6))

        self.btn_don = tk.Button(f, text="▶  Uygula",
                                  command=self.uygula,
                                  bg=YESIL, fg="#000",
                                  font=("Helvetica", 11, "bold"),
                                  relief="flat", cursor="hand2",
                                  state="disabled")
        self.btn_don.pack(fill="x", ipady=7, pady=(0, 4))

        self.btn_kyt = tk.Button(f, text="💾  Sonucu Kaydet",
                                  command=self.kaydet,
                                  bg=BG3, fg=YAZI,
                                  font=("Helvetica", 10),
                                  relief="flat", cursor="hand2",
                                  state="disabled")
        self.btn_kyt.pack(fill="x", ipady=4, pady=(0, 4))

        tk.Frame(f, bg=BG3, height=1).pack(fill="x", pady=(0, 6))

        self.lbl_durum = tk.Label(f, text="Görüntü yükleyin",
                                   bg=BG2, fg=SARI,
                                   font=("Helvetica", 9), wraplength=230)
        self.lbl_durum.pack(anchor="w")

    def _slider(self, f, metin, mn, mx, bas, adim):
        tk.Label(f, text=metin, bg=BG2, fg=YAZI2,
                 font=("Helvetica", 8)).pack(anchor="w", pady=(4, 0))
        var = tk.DoubleVar(value=bas)
        tk.Scale(f, variable=var, from_=mn, to=mx,
                 resolution=adim, orient="horizontal",
                 showvalue=True, length=220,
                 bg=BG2, fg=YAZI, troughcolor=BG3,
                 highlightthickness=0, font=("Helvetica", 8)
                 ).pack(fill="x", pady=(0, 2))
        return var

    # ── Sağ: Görüntü panelleri ───────────────────
    def _goruntu_alani(self, f):
        ust = tk.Frame(f, bg=BG)
        ust.pack(fill="x", pady=(0, 8))
        basliklar = tk.Frame(ust, bg=BG)
        basliklar.pack(side="left", fill="x", expand=True)
        self.lbl_sahne_baslik = tk.Label(
            basliklar, text="Çalışma Sahnesi",
            font=("Helvetica", 14, "bold"), bg=BG, fg=MAVI)
        self.lbl_sahne_baslik.pack(anchor="w")
        self.lbl_sahne_alt = tk.Label(
            basliklar, text="Fotoğraf yükleyin, işlem sonucunu burada izleyin.",
            font=("Helvetica", 9), bg=BG, fg=YAZI2)
        self.lbl_sahne_alt.pack(anchor="w", pady=(2, 0))

        araclar = tk.Frame(ust, bg=BG)
        araclar.pack(side="right")
        self.btn_giris_gor = tk.Button(
            araclar, text="Giriş", command=lambda: self._sahne_gorunum("giris"),
            bg=BG3, fg=YAZI, font=("Helvetica", 9, "bold"),
            relief="flat", cursor="hand2", state="disabled")
        self.btn_giris_gor.pack(side="left", padx=(0, 6), ipadx=10, ipady=4)
        self.btn_sonuc_gor = tk.Button(
            araclar, text="Çıktı", command=lambda: self._sahne_gorunum("sonuc"),
            bg=YESIL, fg="#06120b", font=("Helvetica", 9, "bold"),
            relief="flat", cursor="hand2", state="disabled")
        self.btn_sonuc_gor.pack(side="left", ipadx=10, ipady=4)
        self.btn_sahne_kaydet = tk.Button(
            araclar, text="Kaydet", command=self.kaydet,
            bg=SARI, fg="#1f1600", font=("Helvetica", 9, "bold"),
            relief="flat", cursor="hand2", state="disabled")
        self.btn_sahne_kaydet.pack(side="left", padx=(6, 0), ipadx=10, ipady=4)

        self.canvas_cerceve = tk.Frame(f, bg="#07101f",
                                       highlightthickness=1,
                                       highlightbackground=BG3)
        self.canvas_cerceve.pack(fill="both", expand=True)

        self.cv_sag = tk.Canvas(self.canvas_cerceve,
                                bg="#070b14",
                                highlightthickness=0)
        self.cv_sag.pack(fill="both", expand=True, padx=0, pady=0)

        self.giris_rozet = tk.Frame(self.canvas_cerceve, bg=BG2,
                                    highlightthickness=1,
                                    highlightbackground=MAVI)
        tk.Label(self.giris_rozet, text="Giriş fotoğrafı",
                 bg=BG2, fg=MAVI,
                 font=("Helvetica", 8, "bold")).pack(anchor="w",
                                                     padx=8, pady=(6, 2))
        self.cv_sol = tk.Canvas(self.giris_rozet,
                                width=170, height=112,
                                bg="#0d0d1a",
                                highlightthickness=0)
        self.cv_sol.pack(padx=8, pady=(0, 8))
        self.giris_rozet.place_forget()

        self.akis_panel = tk.Frame(f, bg=BG)
        self.akis_panel.pack(fill="x", pady=(8, 0))
        self.akis_adimlari = []
        for metin in ["Yüklendi", "Sunucuya gitti", "İşleniyor", "Çıktı geldi"]:
            lbl = tk.Label(self.akis_panel, text=metin,
                           bg=BG2, fg=YAZI2,
                           font=("Helvetica", 8, "bold"),
                           padx=10, pady=5)
            lbl.pack(side="left", padx=(0, 6))
            self.akis_adimlari.append(lbl)

        self.ozet_panel = tk.Frame(f, bg=BG2,
                                   highlightthickness=1,
                                   highlightbackground=BG3)
        self.ozet_panel.pack(fill="x", pady=(8, 0))
        self.lbl_ozet_baslik = tk.Label(
            self.ozet_panel, text="Değişim özeti",
            bg=BG2, fg=MAVI, font=("Helvetica", 10, "bold"))
        self.lbl_ozet_baslik.pack(anchor="w", padx=10, pady=(8, 2))
        ozet_satir = tk.Frame(self.ozet_panel, bg=BG2)
        ozet_satir.pack(fill="x", padx=10, pady=(0, 8))
        self.lbl_ozet = tk.Label(
            ozet_satir, text="Henüz çıktı yok.",
            bg=BG2, fg=YAZI2, font=("Helvetica", 9), justify="left")
        self.lbl_ozet.pack(side="left", anchor="w", fill="x", expand=True)
        self.degisim_canvas = tk.Canvas(
            ozet_satir, width=170, height=48,
            bg="#0b1020", highlightthickness=0)
        self.degisim_canvas.pack(side="right", padx=(10, 0))
        self._degisim_cubugu(0)

        self.hist_kutu = tk.Frame(f, bg=BG2,
                                  highlightthickness=1,
                                  highlightbackground=BG3)
        hist_ust = tk.Frame(self.hist_kutu, bg=BG2)
        hist_ust.pack(fill="x", padx=10, pady=(8, 0))
        self.hist_baslik = tk.Label(hist_ust, text="Histogram",
                                    font=("Helvetica", 10, "bold"),
                                    bg=BG2, fg=MAVI)
        self.hist_baslik.pack(side="left")
        self.hist_aciklama = tk.Label(hist_ust, text="",
                                      font=("Helvetica", 8),
                                      bg=BG2, fg=YAZI2)
        self.hist_aciklama.pack(side="right")
        self.hist_canvas = tk.Canvas(self.hist_kutu,
                                     height=170,
                                     bg="#0b1020",
                                     highlightthickness=0)
        self.hist_canvas.pack(fill="x", expand=False, padx=10, pady=8)
        self.hist_kutu.pack_forget()

        self._placeholder(self.cv_sag, "Fotoğraf yükleyin")

    def _placeholder(self, cv, metin):
        cv.update_idletasks()
        w = cv.winfo_width()  or 400
        h = cv.winfo_height() or 400
        cv.delete("all")
        cv.create_text(w//2, h//2, text=metin,
                       fill=YAZI2, font=("Helvetica", 13))

    def _panel_boyutu(self, canvas=None, goruntu=None):
        self.root.update_idletasks()
        canvas = canvas or self.cv_sag
        cw = canvas.winfo_width() or 400
        ch = canvas.winfo_height() or 300
        if canvas == self.cv_sol:
            maks_w = max(10, cw - 14)
            maks_h = max(10, ch - 14)
        else:
            maks_w = max(10, cw - 44)
            maks_h = max(10, ch - 44)

        kaynak = goruntu if goruntu is not None else self.orijinal
        if kaynak is None:
            return maks_w, maks_h
        boy, en = kaynak.shape[:2]
        oran = en / max(boy, 1)
        if maks_w / maks_h > oran:
            h = maks_h; w = int(h * oran)
        else:
            w = maks_w; h = int(w / oran)
        return max(w, 10), max(h, 10)

    def _canvas_goster(self, canvas, goruntu):
        w, h = self._panel_boyutu(canvas, goruntu)
        if len(goruntu.shape) == 2:
            g3 = np.stack([goruntu]*3, axis=2)
            img = Image.fromarray(g3.astype(np.uint8))
        else:
            img = Image.fromarray(goruntu.astype(np.uint8))
        img = img.resize((w, h), Image.LANCZOS)
        ph  = ImageTk.PhotoImage(img)
        cw  = canvas.winfo_width()  or w
        ch  = canvas.winfo_height() or h
        canvas.delete("all")
        canvas.create_image(cw//2, ch//2, anchor="center", image=ph)
        canvas.image = ph

    def _akis_guncelle(self, aktif=-1):
        for i, lbl in enumerate(self.akis_adimlari):
            if i < aktif:
                lbl.config(bg="#123524", fg=YESIL)
            elif i == aktif:
                lbl.config(bg=BG3, fg=MAVI)
            else:
                lbl.config(bg=BG2, fg=YAZI2)

    def _degisim_cubugu(self, oran):
        oran = max(0.0, min(1.0, oran))
        cv = self.degisim_canvas
        cv.delete("all")
        w = max(cv.winfo_width(), 170)
        h = max(cv.winfo_height(), 48)
        cv.create_rectangle(8, 20, w - 8, 30, fill="#17233a", outline="")
        dolu = 8 + (w - 16) * oran
        cv.create_rectangle(8, 20, dolu, 30, fill=MAVI, outline="")
        cv.create_text(8, 10, anchor="w", text="fark yoğunluğu",
                       fill=YAZI2, font=("Helvetica", 8))
        cv.create_text(w - 8, 40, anchor="e", text=f"%{int(oran * 100)}",
                       fill=YAZI, font=("Helvetica", 8, "bold"))

    def _degisim_ozeti(self, once, sonra, islem, sure):
        if once is None or sonra is None:
            return

        o = once
        s = sonra
        if len(o.shape) == 2:
            o = np.stack([o]*3, axis=2)
        if len(s.shape) == 2:
            s = np.stack([s]*3, axis=2)

        h = min(o.shape[0], s.shape[0])
        w = min(o.shape[1], s.shape[1])
        o = o[:h, :w].astype(np.float64)
        s = s[:h, :w].astype(np.float64)
        fark = np.abs(o - s)
        ort_fark = float(fark.mean())
        parlak_once = float(o.mean())
        parlak_sonra = float(s.mean())
        kontrast_once = float(o.std())
        kontrast_sonra = float(s.std())
        fark_oran = min(1.0, ort_fark / 90.0)

        self.lbl_ozet.config(
            text=(f"İşlem: {islem}  |  Süre: {sure:.2f} sn\n"
                  f"Boyut: {once.shape[1]}×{once.shape[0]} → "
                  f"{sonra.shape[1]}×{sonra.shape[0]}\n"
                  f"Ortalama fark: {ort_fark:.1f}  |  "
                  f"Parlaklık: {parlak_once:.1f} → {parlak_sonra:.1f}  |  "
                  f"Kontrast: {kontrast_once:.1f} → {kontrast_sonra:.1f}"))
        self._degisim_cubugu(fark_oran)

    def _sahne_gorunum(self, mod):
        if mod == "giris" and self.orijinal is not None:
            self.sahne_modu = "giris"
            self.lbl_sahne_baslik.config(text="Giriş Fotoğrafı")
            self.lbl_sahne_alt.config(
                text="İşleme gönderilen ana görüntü burada.")
            self.giris_rozet.place_forget()
            self._canvas_goster(self.cv_sag, self.orijinal)
            self.btn_giris_gor.config(bg=MAVI, fg="#001018")
            self.btn_sonuc_gor.config(bg=BG3, fg=YAZI)
        elif mod == "sonuc" and self.sonuc is not None:
            self.sahne_modu = "sonuc"
            self.lbl_sahne_baslik.config(text="İşlenmiş Çıktı")
            self.lbl_sahne_alt.config(
                text="Giriş fotoğrafı sol üstte referans olarak tutuluyor.")
            self._canvas_goster(self.cv_sag, self.sonuc)
            self._giris_rozet_goster()
            self.btn_giris_gor.config(bg=BG3, fg=YAZI)
            self.btn_sonuc_gor.config(bg=YESIL, fg="#06120b")

    def _giris_rozet_goster(self):
        if self.orijinal is None:
            return
        self.giris_rozet.place(x=18, y=18)
        self.giris_rozet.lift()
        self.root.update_idletasks()
        self._canvas_goster(self.cv_sol, self.orijinal)

    def _histogram_serileri_olustur(self, histlar, renkler=None,
                                    isimler=None, dash=None, width=2):
        if isinstance(histlar, np.ndarray):
            return [{
                "hist": histlar,
                "color": (renkler or ["#cbd5e1"])[0],
                "label": (isimler or ["Gri"])[0],
                "dash": dash,
                "width": width,
            }]

        renkler = renkler or ["#ff5f75", "#63e686", "#5aa7ff"]
        isimler = isimler or ["R", "G", "B"]
        seriler = []
        for hist, renk, isim in zip(histlar, renkler, isimler):
            seriler.append({
                "hist": hist,
                "color": renk,
                "label": isim,
                "dash": dash,
                "width": width,
            })
        return seriler

    def _histogram_gizle(self):
        if self.hist_animasyon_id is not None:
            try:
                self.root.after_cancel(self.hist_animasyon_id)
            except Exception:
                pass
            self.hist_animasyon_id = None
        if hasattr(self, "hist_kutu") and self.hist_kutu.winfo_ismapped():
            self.hist_kutu.pack_forget()

    def _histogram_panel_goster(self, baslik, seriler, esikler=None,
                                aciklama=""):
        if self.hist_animasyon_id is not None:
            try:
                self.root.after_cancel(self.hist_animasyon_id)
            except Exception:
                pass
        self.hist_serileri = seriler
        self.hist_esikler = esikler or []
        self.hist_baslik.config(text=baslik)
        self.hist_aciklama.config(text=aciklama)
        if not self.hist_kutu.winfo_ismapped():
            self.hist_kutu.pack(fill="x", pady=(8, 0))
        self.root.update_idletasks()
        self._histogram_animasyon(0)

    def _histogram_animasyon(self, kare):
        toplam_kare = 30
        oran = min(1.0, kare / toplam_kare)
        yumusak = 1 - (1 - oran) ** 3
        self._histogram_ciz(yumusak)
        if kare < toplam_kare:
            self.hist_animasyon_id = self.root.after(
                18, lambda: self._histogram_animasyon(kare + 1))
        else:
            self.hist_animasyon_id = None

    def _histogram_ciz(self, ilerleme=1.0):
        cv = self.hist_canvas
        cv.update_idletasks()
        w = max(cv.winfo_width(), 700)
        h = max(cv.winfo_height(), 170)
        cv.delete("all")

        sol, sag = 44, 18
        ust, alt = 22, 34
        x0, y0 = sol, ust
        x1, y1 = w - sag, h - alt
        gen = max(10, x1 - x0)
        yuk = max(10, y1 - y0)

        for i in range(7):
            renk = "#0d1830" if i % 2 == 0 else "#0b1428"
            yy0 = y0 + (i * yuk / 7)
            yy1 = y0 + ((i + 1) * yuk / 7)
            cv.create_rectangle(x0, yy0, x1, yy1, fill=renk, outline="")

        for i in range(5):
            y = y0 + i * yuk / 4
            cv.create_line(x0, y, x1, y, fill="#1d3153")
        for deger in (0, 64, 128, 192, 255):
            x = x0 + deger / 255 * gen
            cv.create_line(x, y0, x, y1, fill="#13233f")

        cv.create_line(x0, y1, x1, y1, fill="#53627d", width=1)
        cv.create_line(x0, y0, x0, y1, fill="#53627d", width=1)
        for deger in (0, 128, 255):
            x = x0 + deger / 255 * gen
            cv.create_text(x, y1 + 17, text=str(deger),
                           fill=YAZI2, font=("Helvetica", 8))
        cv.create_text(x0 + 4, y0 + 10, text="adet",
                       anchor="w", fill=YAZI2, font=("Helvetica", 8))

        donusmus = []
        maksimum = 1.0
        for seri in self.hist_serileri:
            hist = np.asarray(seri["hist"], dtype=np.float64)[:256]
            hist = np.log1p(hist)
            donusmus.append((seri, hist))
            maksimum = max(maksimum, float(hist.max()))

        sinir = max(1, int(255 * ilerleme))
        gorulen_etiketler = set()
        for seri, hist in donusmus:
            noktalar = []
            for i in range(sinir + 1):
                x = x0 + i / 255 * gen
                y = y1 - (hist[i] / maksimum) * yuk * 0.94
                noktalar.extend([x, y])
            if len(noktalar) >= 4:
                ayarlar = {
                    "fill": seri["color"],
                    "width": seri.get("width", 2),
                    "smooth": True,
                }
                if seri.get("dash"):
                    ayarlar["dash"] = seri["dash"]
                cv.create_line(noktalar, **ayarlar)
                cv.create_oval(noktalar[-2] - 3, noktalar[-1] - 3,
                               noktalar[-2] + 3, noktalar[-1] + 3,
                               fill=seri["color"], outline="")

            etiket = seri.get("label", "")
            if etiket and etiket not in gorulen_etiketler:
                lx = x0 + 12 + len(gorulen_etiketler) * 48
                ly = y0 - 10
                cv.create_line(lx, ly, lx + 16, ly,
                               fill=seri["color"], width=3)
                cv.create_text(lx + 24, ly, text=etiket, anchor="w",
                               fill=YAZI, font=("Helvetica", 8, "bold"))
                gorulen_etiketler.add(etiket)

        tarama_x = x0 + sinir / 255 * gen
        cv.create_line(tarama_x, y0, tarama_x, y1,
                       fill=MAVI, width=1, dash=(3, 5))

        for esik in self.hist_esikler:
            konum = esik.get("x", 0)
            if ilerleme >= konum / 255:
                x = x0 + konum / 255 * gen
                cv.create_line(x, y0, x, y1,
                               fill=esik.get("color", KIRMIZI),
                               width=2, dash=(6, 4))
                cv.create_text(x + 5, y0 + 10,
                               text=esik.get("label", str(konum)),
                               anchor="w", fill=esik.get("color", KIRMIZI),
                               font=("Helvetica", 8, "bold"))

    def _yeniden_boyutlandir(self, event=None):
        if self.sahne_modu == "sonuc" and self.sonuc is not None:
            self._canvas_goster(self.cv_sag, self.sonuc)
            self._giris_rozet_goster()
        elif self.orijinal is not None:
            self._canvas_goster(self.cv_sag, self.orijinal)

    # ── Yükle ────────────────────────────────────
    def yukle(self):
        yol = filedialog.askopenfilename(
            title="Görüntü Seç",
            filetypes=[("Görüntü","*.jpg *.jpeg *.png *.bmp")])
        if not yol:
            return
        self.orijinal = goruntu_oku(yol)
        self.dosya_yolu = yol
        self.img_boy, self.img_en = self.orijinal.shape[:2]
        self.sonuc = None
        self.lbl_dosya.config(text=os.path.basename(yol))
        self.btn_don.config(state="normal")
        self.btn_kyt.config(state="disabled")
        self.btn_sahne_kaydet.config(state="disabled")
        self.btn_giris_gor.config(state="normal")
        self.btn_sonuc_gor.config(state="disabled")
        self.lbl_durum.config(text="✅ Yüklendi", fg=YESIL)
        self.lbl_ozet.config(
            text=(f"Giriş hazır: {self.img_en}×{self.img_boy}\n"
                  "Bir işlem seçip Uygula'ya basınca çıktı burada oluşacak."))
        self._degisim_cubugu(0)
        self._akis_guncelle(0)
        self.root.update_idletasks()
        self._sahne_gorunum("giris")
        self._histogram_gizle()

    # ── Uygula ───────────────────────────────────
    def uygula(self):
        if self.orijinal is None:
            return
        self.lbl_durum.config(text="⏳ Hesaplanıyor...", fg=SARI)
        self.btn_don.config(state="disabled")
        self.btn_sonuc_gor.config(state="disabled")
        self._akis_guncelle(1)
        self.root.update()
        self._histogram_gizle()

        try:
            islem = self.secili.get()
            park  = self.p_parlaklik.get()
            purk  = self.p_purkinje.get()
            hale  = self.p_hale.get()
            gur   = self.p_gurultu.get()
            img   = self.orijinal
            baslangic = time.perf_counter()
            self.lbl_durum.config(text="📤 İstek sunucuya gönderildi...", fg=MAVI)
            self.root.update()
            self._akis_guncelle(2)

            # DÖNÜŞÜM
            if islem == "🌇 Gündüz → Gece":
                sonuc  = gece_donusumu(img, parlaklik=park,
                                        purkinje_kuvvet=purk)
                binary = isik_kaynaklarini_tespit(img)
                sonuc  = hale_ekle_hizli(sonuc, binary, yogunluk=hale)

            elif islem == "🌅 Gece → Gündüz":
                sonuc = gunduz_donusumu(img, parlaklik=park*5+0.5)

            # TEMEL
            elif islem == "⬛ Gri Dönüşüm":
                sonuc = gri_donusum(img)

            elif islem == "🔲 Binary Dönüşüm":
                sonuc = binary_donusum(gri_donusum(img), esik=127)

            elif islem == "🔄 Görüntü Döndürme (15°)":
                self.lbl_durum.config(
                    text="⏳ Döndürülüyor (bekle)...", fg=SARI)
                self.root.update()
                kucuk = goruntu_zoom(img, 0.4)
                sonuc = goruntu_zoom(goruntu_dondur(kucuk, 15), 2.5)

            elif islem == "🔄 Görüntü Döndürme (45°)":
                self.lbl_durum.config(
                    text="⏳ Döndürülüyor (bekle)...", fg=SARI)
                self.root.update()
                kucuk = goruntu_zoom(img, 0.4)
                sonuc = goruntu_zoom(goruntu_dondur(kucuk, 45), 2.5)

            elif islem == "✂️ Görüntü Kırpma":
                h, w  = img.shape[:2]
                sonuc = goruntu_kirp(img,
                                      int(h*0.1), int(h*0.9),
                                      int(w*0.1), int(w*0.9))

            elif islem == "🔍 Zoom x0.5":
                self.lbl_durum.config(text="⏳ Küçültülüyor...", fg=SARI)
                self.root.update()
                
                # 0.5 kat küçültme algoritmasını çalıştır
                kucuk_img = goruntu_zoom(img, 0.5)
                
                # Küçüldüğünü anlamak için orijinal boyutlu siyah bir tuval oluştur
                h_o, w_o = img.shape[:2]
                h_k, w_k = kucuk_img.shape[:2]
                
                if len(img.shape) == 3:
                    sonuc = np.zeros((h_o, w_o, 3), dtype=np.uint8)
                else:
                    sonuc = np.zeros((h_o, w_o), dtype=np.uint8)
                
                # Küçülen görüntüyü merkeze yerleştir
                y_off = (h_o - h_k) // 2
                x_off = (w_o - w_k) // 2
                sonuc[y_off:y_off+h_k, x_off:x_off+w_k] = kucuk_img

            elif islem == "🔍 Zoom x1.5":
                self.lbl_durum.config(text="⏳ Zoom uygulanıyor...", fg=SARI)
                self.root.update()
                
                # Algoritmayı çalıştır
                buyuk_img = goruntu_zoom(img, 1.5)
                
                # Zoom'un belli olması için merkezden orijinal boyut kadar bir kesit alalım
                # Böylece 'yakınlaşmış' etkisi oluşur
                h_b, w_b = buyuk_img.shape[:2]
                h_o, w_o = img.shape[:2]
                
                y_bas = (h_b - h_o) // 2
                x_bas = (w_b - w_o) // 2
                
                # Eğer büyütülen görüntü orijinalden büyükse kesit al, değilse direkt göster
                if h_b > h_o and w_b > w_o:
                    sonuc = buyuk_img[y_bas:y_bas+h_o, x_bas:x_bas+w_o]
                else:
                    sonuc = buyuk_img
            
            # RENK
            elif islem == "🎨 HSV Dönüşümü":
                sonuc = hsv_to_rgb(rgb_to_hsv(img))

            elif islem == "📈 Giriş Histogramı":

                import matplotlib.pyplot as plt
                from modules.histogram import histogram_hesapla

                fig, axs = plt.subplots(1, 2, figsize=(12, 4))
                fig.suptitle("Giriş Görüntüsü Histogramı", fontsize=13, fontweight="bold")

                axs[0].imshow(img)
                axs[0].set_title("Giriş Görüntüsü")
                axs[0].axis("off")

                renkler = ["red", "green", "blue"]
                isimler = ["R", "G", "B"]
                histlar = histogram_hesapla(img)
                self._histogram_panel_goster(
                    "Giriş Görüntüsü Histogramı",
                    self._histogram_serileri_olustur(histlar),
                    aciklama="RGB dağılımı canlı çiziliyor")
                for hist, renk, isim in zip(histlar, renkler, isimler):
                    axs[1].plot(hist, color=renk, linewidth=0.8, label=isim)
                    axs[1].fill_between(range(256), hist, alpha=0.15, color=renk)
                axs[1].set_title("RGB Histogram")
                axs[1].set_xlabel("Piksel Değeri (0-255)")
                axs[1].set_ylabel("Piksel Sayısı")
                axs[1].set_xlim([0, 255])
                axs[1].legend()

                plt.tight_layout()
                os.makedirs("output", exist_ok=True)
                plt.savefig("output/giris_histogram.png", dpi=150, bbox_inches="tight")
                plt.close(fig)
                sonuc = img.copy()

            elif islem == "📊 Histogram Germe":
                import matplotlib.pyplot as plt
                from modules.histogram import histogram_hesapla

                sonuc = histogram_germe(img)

                # Histogram grafikleri
                fig, axs = plt.subplots(2, 2, figsize=(12, 8))
                fig.suptitle("Histogram Germe — Önce / Sonra", fontsize=14, fontweight="bold")

                renkler = ["red", "green", "blue"]
                isimler = ["R", "G", "B"]

                # Orijinal görüntü histogramı
                axs[0, 0].imshow(img)
                axs[0, 0].set_title("Orijinal Görüntü")
                axs[0, 0].axis("off")

                hist_orig = histogram_hesapla(img)
                hist_sonuc = histogram_hesapla(sonuc)
                eski_renkler = ["#7f2f3d", "#2f7049", "#2f5d8f"]
                yeni_renkler = ["#ff5f75", "#63e686", "#5aa7ff"]
                seriler = []
                seriler.extend(self._histogram_serileri_olustur(
                    hist_orig, eski_renkler, isimler, dash=(5, 4), width=1))
                seriler.extend(self._histogram_serileri_olustur(
                    hist_sonuc, yeni_renkler, isimler, width=2))
                self._histogram_panel_goster(
                    "Histogram Germe — Önce / Sonra",
                    seriler,
                    aciklama="Kesik: önce | canlı: sonra")
                for hist, renk, isim in zip(hist_orig, renkler, isimler):
                    axs[0, 1].plot(hist, color=renk, linewidth=0.8, label=isim)
                    axs[0, 1].fill_between(range(256), hist, alpha=0.15, color=renk)
                axs[0, 1].set_title("Orijinal Histogram")
                axs[0, 1].set_xlabel("Piksel Değeri (0-255)")
                axs[0, 1].set_ylabel("Piksel Sayısı")
                axs[0, 1].set_xlim([0, 255])
                axs[0, 1].legend()

                # Gerilmiş görüntü histogramı
                axs[1, 0].imshow(sonuc)
                axs[1, 0].set_title("Histogram Gerilmiş Görüntü")
                axs[1, 0].axis("off")

                for hist, renk, isim in zip(hist_sonuc, renkler, isimler):
                    axs[1, 1].plot(hist, color=renk, linewidth=0.8, label=isim)
                    axs[1, 1].fill_between(range(256), hist, alpha=0.15, color=renk)
                axs[1, 1].set_title("Gerilmiş Histogram")
                axs[1, 1].set_xlabel("Piksel Değeri (0-255)")
                axs[1, 1].set_ylabel("Piksel Sayısı")
                axs[1, 1].set_xlim([0, 255])
                axs[1, 1].legend()

                plt.tight_layout()
                os.makedirs("output", exist_ok=True)
                plt.savefig("output/histogram_raporu.png", dpi=150, bbox_inches="tight")
                plt.close(fig)

            elif islem == "💡 Kontrast Artırma":
                sonuc = kontrast_artir(img, alfa=park+0.5, beta=10)

            # ARİTMETİK
            elif islem == "➕ Aritmetik: Toplama":
                g2    = goruntu_zoom(img, 1.0)
                sonuc = goruntu_topla(img, g2, 0.6, 0.4)

            elif islem == "➗ Aritmetik: Bölme":
                bulanik = mean_filtre(img, pencere=5)
                sonuc   = goruntu_bol(img, bulanik)

            elif islem == "↔️ Aritmetik: Fark":
                gece  = gece_donusumu(img, parlaklik=0.3)
                sonuc = goruntu_fark(img, gece)

            # ANALİZ
            elif islem == "🔳 Prewitt Kenar":
                self.lbl_durum.config(
                    text="⏳ Prewitt hesaplanıyor...", fg=SARI)
                self.root.update()
                kucuk = goruntu_zoom(img, 0.4)
                sonuc = prewitt_kenar(gri_donusum(kucuk))

            elif islem == "🔲 Konvolüsyon (Mean)":
                sonuc = mean_konvolusyon(gri_donusum(img), pencere=5)

            elif islem == "⬜ Tek Eşikleme (Manuel)":
                import matplotlib.pyplot as plt
                gri    = gri_donusum(img)
                # Slider parlaklık değerini eşik olarak kullan (0-2 arası → 0-255)
                esik   = int(park * 127)
                esik   = max(1, min(254, esik))
                binary = np.zeros_like(gri)
                binary[gri >= esik] = 255
                sonuc  = binary

                # Histogram + eşik çizgisi göster
                fig, axs = plt.subplots(1, 2, figsize=(11, 4))
                fig.suptitle(f"Tek Eşikleme — Manuel Eşik: {esik}", fontsize=13, fontweight="bold")

                from modules.histogram import histogram_hesapla
                hist = histogram_hesapla(gri)
                self._histogram_panel_goster(
                    "Manuel Eşik Histogramı",
                    self._histogram_serileri_olustur(
                        hist, ["#cbd5e1"], ["Gri"], width=2),
                    esikler=[{
                        "x": esik,
                        "label": f"Eşik {esik}",
                        "color": KIRMIZI,
                    }],
                    aciklama="Kırmızı çizgi seçilen eşik")
                axs[0].plot(hist, color="gray", linewidth=0.8)
                axs[0].fill_between(range(256), hist, alpha=0.3, color="gray")
                axs[0].axvline(x=esik, color="red", linewidth=2,
                               linestyle="--", label=f"Eşik = {esik}")
                axs[0].set_title("Gri Histogram + Eşik")
                axs[0].set_xlabel("Piksel Değeri (0-255)")
                axs[0].set_ylabel("Piksel Sayısı")
                axs[0].legend()

                axs[1].imshow(binary, cmap="gray")
                axs[1].set_title(f"Binary Sonuç (eşik={esik})")
                axs[1].axis("off")

                plt.tight_layout()
                os.makedirs("output", exist_ok=True)
                plt.savefig("output/tek_esikleme_manuel.png", dpi=150, bbox_inches="tight")
                plt.close(fig)
                self.lbl_durum.config(text=f"✅ Manuel eşik: {esik}", fg=YESIL)

            elif islem == "⬜ Tek Eşikleme (Otsu)":
                import matplotlib.pyplot as plt
                gri       = gri_donusum(img)
                sonuc, e  = tek_esikleme(gri)

                # Histogram + otsu eşiği göster
                fig, axs = plt.subplots(1, 2, figsize=(11, 4))
                fig.suptitle(f"Tek Eşikleme — Otsu Eşiği: {e}", fontsize=13, fontweight="bold")

                from modules.histogram import histogram_hesapla
                hist = histogram_hesapla(gri)
                self._histogram_panel_goster(
                    "Otsu Eşik Histogramı",
                    self._histogram_serileri_olustur(
                        hist, ["#cbd5e1"], ["Gri"], width=2),
                    esikler=[{
                        "x": e,
                        "label": f"Otsu {e}",
                        "color": KIRMIZI,
                    }],
                    aciklama="Kırmızı çizgi Otsu eşiği")
                axs[0].plot(hist, color="gray", linewidth=0.8)
                axs[0].fill_between(range(256), hist, alpha=0.3, color="gray")
                axs[0].axvline(x=e, color="red", linewidth=2,
                               linestyle="--", label=f"Otsu Eşiği = {e}")
                axs[0].set_title("Gri Histogram + Otsu Eşiği")
                axs[0].set_xlabel("Piksel Değeri (0-255)")
                axs[0].set_ylabel("Piksel Sayısı")
                axs[0].legend()

                axs[1].imshow(sonuc, cmap="gray")
                axs[1].set_title(f"Binary Sonuç (Otsu eşik={e})")
                axs[1].axis("off")

                plt.tight_layout()
                os.makedirs("output", exist_ok=True)
                plt.savefig("output/tek_esikleme_otsu.png", dpi=150, bbox_inches="tight")
                plt.close(fig)
                self.lbl_durum.config(text=f"✅ Otsu eşiği: {e}", fg=YESIL)

           # MORFOLOJİ (Işık Kaynağı Odaklı Test Bloğu)
           # MORFOLOJİ (Hatasız ve Adaptif Versiyon)
            elif islem == "⬛ Morfoloji: Genişleme":
                bin_isik = isik_kaynaklarini_tespit(img) # Parametreyi sildik
                sonuc = genisleme(bin_isik, boyut=3)

            elif islem == "⬛ Morfoloji: Aşındırma":
                bin_isik = isik_kaynaklarini_tespit(img)
                sonuc = asindirma(bin_isik, boyut=3)

            elif islem == "⬛ Morfoloji: Açma":
                bin_isik = isik_kaynaklarini_tespit(img)
                sonuc = acma(bin_isik, boyut=3)

            elif islem == "⬛ Morfoloji: Kapama":
                bin_isik = isik_kaynaklarini_tespit(img)
                sonuc = kapama(bin_isik, boyut=3)

            # GÜRÜLTÜ / FİLTRE
            elif islem == "🌫️ Salt&Pepper Gürültü":
                sonuc = salt_pepper_gurultu(img, oran=max(gur, 0.01))

            elif islem == "🧹 Mean Filtre":
                gurultulu = salt_pepper_gurultu(img, oran=max(gur, 0.02))
                sonuc     = mean_filtre(gurultulu, pencere=3)

            elif islem == "🧹 Median Filtre":
                gurultulu = salt_pepper_gurultu(img, oran=max(gur, 0.02))
                sonuc     = median_filtre(gurultulu, pencere=3)

            elif islem == "✨ Unsharp Filtre":
                sonuc = unsharp_filtre(img, kuvvet=park+0.3)

            else:
                sonuc = img.copy()

            sure = time.perf_counter() - baslangic
            self.sonuc = sonuc
            self.btn_sonuc_gor.config(state="normal")
            self.btn_sahne_kaydet.config(state="normal")
            self._akis_guncelle(3)
            self._sahne_gorunum("sonuc")
            self._degisim_ozeti(img, sonuc, islem, sure)
            self.btn_kyt.config(state="normal")
            if "Eşikleme" not in islem:
                self.lbl_durum.config(text="✅ Çıktı geldi ve sahne güncellendi!", fg=YESIL)

        except Exception as e:
            self.lbl_durum.config(text=f"❌ {str(e)[:60]}", fg=KIRMIZI)
            import traceback; traceback.print_exc()
        finally:
            self.btn_don.config(state="normal")

    # ── Kaydet ───────────────────────────────────
    def kaydet(self):
        if self.sonuc is None:
            return
        yol = filedialog.asksaveasfilename(
            defaultextension=".jpg",
            filetypes=[("JPEG","*.jpg"),("PNG","*.png")],
            initialfile="sonuc.jpg")
        if yol:
            os.makedirs(os.path.dirname(yol) or ".", exist_ok=True)
            s = self.sonuc
            if len(s.shape) == 2:
                s = np.stack([s]*3, axis=2)
            goruntu_kaydet(s, yol)
            self.lbl_durum.config(text="💾 Kaydedildi!", fg=YESIL)


if __name__ == "__main__":
    if not PIL_VAR:
        print("pip3 install pillow")
        sys.exit(1)
    root = tk.Tk()
    App(root)
    root.mainloop()
