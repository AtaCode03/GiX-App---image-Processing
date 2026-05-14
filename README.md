# GiX - Görüntü İşleme Projesi (Night & Day Vision)

Bu proje, gündüz çekilmiş fotoğrafları gece moduna, gece çekilmiş fotoğrafları ise gündüz moduna çeviren ve çeşitli görüntü işleme algoritmalarını (eşikleme, morfoloji, filtreler vb.) içeren bir mobil uygulamadır.

## 🚀 Proje Yapısı
- **gece_gunduz/**: Flask (Python) tabanlı görüntü işleme backend sunucusu.
- **DayDuskVisionApp/**: React Native (Expo) tabanlı mobil uygulama.

---

## 🛠️ Kurulum Rehberi

Arkadaşlarınızın projeyi kendi bilgisayarlarında çalıştırması için şu adımları izlemeleri gerekir:

### 1. Projeyi Klonlayın
```bash
git clone https://github.com/AtaCode03/GiX-App---image-Processing.git
cd GiX-App---image-Processing
```

### 2. Backend Kurulumu (Python)
Önce Python bağımlılıklarını yükleyin:
```bash
cd gece_gunduz
pip install -r requirements.txt
```
Sunucuyu başlatın:
```bash
python server.py
```
*Sunucu varsayılan olarak `http://127.0.0.1:5000` adresinde çalışacaktır.*

### 3. Frontend Kurulumu (React Native)
Yeni bir terminal açın ve mobil uygulama bağımlılıklarını yükleyin:
```bash
cd DayDuskVisionApp
npm install
```
Uygulamayı başlatın:
```bash
npx expo start
```

---

## 📱 Çalıştırma ve Bağlantı (ÖNEMLİ)

### Android Emülatör Kullanıyorsanız:
Emülatörün bilgisayarınızdaki sunucuya erişebilmesi için şu komutu çalıştırın:
```bash
adb reverse tcp:5000 tcp:5000
```
*Bu komut sayesinde uygulama içindeki `10.0.2.2` veya `127.0.0.1` adresleri sunucuya yönlendirilir.*

### Gerçek Telefon Kullanıyorsanız:
1. Telefonunuz ve bilgisayarınız **aynı Wi-Fi** ağına bağlı olmalıdır.
2. Backend sunucusu açık olmalıdır:
```powershell
cd gece_gunduz
py server.py
```
3. Uygulama Expo'nun IP adresini otomatik dener. Gerekirse elle IP vermek için mobil uygulamayı şöyle başlatabilirsiniz:
```powershell
cd DayDuskVisionApp
$env:EXPO_PUBLIC_API_HOST="192.168.1.10"
npx expo start
```
4. Hala bağlanmıyorsa Windows Güvenlik Duvarı'nda Python/5000 portuna izin verin.

---

## ✅ Özellikler
- **Gece Modu**: Gündüz fotoğraflarını Purkinje efekti ve ışık haleleriyle geceye çevirir.
- **Gündüz Modu**: Gece çekimlerini parlatır ve detayları belirginleştirir.
- **Özel Algoritmalar**:
  - Renk Uzayı Dönüşümleri (RGB, HSV, LAB vb.)
  - Histogram Germe ve Analizi
  - Kenar Bulma (Prewitt, Sobel vb.)
  - Morfolojik İşlemler (Aşınma, Genişleme vb.)
  - Gürültü Ekleme/Temizleme (Mean, Median)
