# 🚀 GiX Projesi Başlatma Rehberi

Bu dosya, projeyi her açtığınızda hem backend (Python) hem de frontend (React Native) tarafını nasıl sorunsuz şekilde ayağa kaldıracağınızı açıklar.

## 🛠️ Adım 1: Backend (Python API) Başlatma
Öncelikle görüntü işleme motorunu çalıştırmanız gerekir.

1. Yeni bir terminal açın.
2. Proje ana dizininde olduğunuzdan emin olun.
3. Şu komutu çalıştırın:
   ```powershell
   cd gece_gunduz
   py server.py
   ```
   *(Eğer `py` komutu çalışmazsa `python server.py` deneyebilirsiniz.)*

> [!TIP]
> Sunucu başarıyla çalıştığında `* Running on http://127.0.0.1:5000` çıktısını görmelisiniz.

---

## 🌉 Adım 2: Bağlantı Köprüsü (ADB Reverse)
Android Emülatörün bilgisayarınızdaki sunucuya erişebilmesi için bu adım **kritiktir**.

1. Başka bir terminal açın veya mevcut terminalde yeni bir sekme kullanın.
2. Şu komutu çalıştırın:
   ```powershell
   adb reverse tcp:5000 tcp:5000
   ```
   *Bu komut, emülatörün `localhost:5000` adresini bilgisayarınızın `5000` portuna bağlar.*

---

## 📱 Adım 3: Frontend (React Native / Expo) Başlatma
Şimdi mobil arayüzü çalıştırabiliriz.

1. Yeni bir terminal açın (veya `DayDuskVisionApp` dizinine gidin).
2. Şu komutu çalıştırın:
   ```powershell
   cd DayDuskVisionApp
   npx expo start
   ```
3. Terminalde klavyeden **`a`** tuşuna basarak uygulamayı Android Emülatörde başlatın.

---

## ✅ Desteklenen İşlemler

### 🌙 Gece / Gündüz Dönüşümü
| İşlem | Açıklama |
|---|---|
| Gece Dönüşümü | Gündüz görüntüsünü gerçekçi gece moduna dönüştürür (Purkinje + Hale efekti) |
| Gündüz Dönüşümü | Gece görüntüsünü gündüz moduna dönüştürür (parlaklık + histogram germe) |

### 🎨 Renk Uzayı Dönüşümleri
| İşlem | Açıklama |
|---|---|
| HSV Dönüşümü | RGB → HSV renk uzayına dönüşür |
| YCbCr Dönüşümü | RGB → YCbCr (parlaklık + renk farkı) |
| H / S / V Kanalı | Sadece ilgili kanalı gösterir |

### 📊 Histogram
| İşlem | Açıklama |
|---|---|
| Histogram Göster | Gri ve RGB histogramlarını modal olarak gösterir |
| Histogram Germe | Min-max normalizasyonu ile kontrast artırır; önce/sonra histogramları karşılaştırır |

### ➕ Aritmetik İşlemler
| İşlem | Açıklama |
|---|---|
| Görüntü Toplama | İki görüntüyü ağırlıklı topar (tek görüntüde: kendi ile karıştırır) |
| Görüntü Bölme | İki görüntüyü piksel bazında böler |

### 🔆 Kontrast & Filtreler
| İşlem | Parametreler |
|---|---|
| Kontrast Artırma | Alfa (çarpan), Beta (parlaklık ofseti) |
| Mean Konvolüsyon | Pencere boyutu (3/5/7) |
| Unsharp Filtre | Kuvvet (netlik artırma şiddeti) |

### ⬛ Eşikleme
| İşlem | Açıklama |
|---|---|
| Tek Eşikleme | Manuel eşik değeri girin veya boş bırakın → Otsu otomatik hesaplar |

### 🔍 Kenar Bulma
| İşlem | Açıklama |
|---|---|
| Prewitt Kenar | Prewitt operatörü ile kenar tespiti (gri dönüşüm otomatik) |

### 🌧️ Gürültü
| İşlem | Parametreler |
|---|---|
| Salt & Pepper | Gürültü oranı (örn. 0.05 = %5) |
| Mean Temizleme | Gürültü oranı + Pencere boyutu |
| Median Temizleme | Gürültü oranı + Pencere boyutu |

### 🧱 Morfolojik İşlemler
| İşlem | Parametreler |
|---|---|
| Genişleme (Dilation) | Eşik değeri + Yapı elemanı boyutu |
| Aşınma (Erosion) | Eşik değeri + Yapı elemanı boyutu |
| Açma (Opening) | Eşik değeri + Yapı elemanı boyutu |
| Kapama (Closing) | Eşik değeri + Yapı elemanı boyutu |

> [!NOTE]
> Morfolojik işlemler binary görüntü üzerinde çalışır. Eşik değeri önce gri görüntüye uygulanır.

---

## 🛑 Durdurma
Terminalleri kapatmak için her terminalde `CTRL + C` tuş kombinasyonunu kullanabilirsiniz.
