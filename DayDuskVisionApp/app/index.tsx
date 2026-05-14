import React, { useRef, useState } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, Image,
  Dimensions, StatusBar, Platform, ActivityIndicator,
  Modal, TextInput, KeyboardAvoidingView, Alert
} from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';

const { width } = Dimensions.get('window');

// ─── Responsive Ölçekleme ─────────────────────────────────────────────────
// Tasarım referansı: 375px genişlik (standart iPhone)
const BASE_WIDTH = 375;
const scale = (size: number): number => (width / BASE_WIDTH) * size;
const moderateScale = (size: number, factor = 0.5): number => size + (scale(size) - size) * factor;

const SPACING = scale(12);
const SIDE_PAD = scale(20);
const numCols = width > 400 ? 4 : 3;
const TOOL_CARD_WIDTH = (width - SIDE_PAD * 2 - ((numCols - 1) * SPACING)) / numCols;

const CATEGORIES = ["Tümü", "Temel", "Renk", "Filtreler", "Morfoloji"];
const ZOOM_PRESETS = [0.5, 0.8, 1, 1.5, 2];
const CONTRAST_PRESETS = [
  { id: "soft", label: "Yumuşak", icon: "tonality", alfa: 1.2, beta: 4 },
  { id: "balanced", label: "Dengeli", icon: "tune", alfa: 1.45, beta: 8 },
  { id: "vivid", label: "Canlı", icon: "auto-awesome", alfa: 1.75, beta: 12 },
  { id: "strong", label: "Güçlü", icon: "hdr-strong", alfa: 2.1, beta: 16 },
];
const BLUR_PRESETS = [
  { id: "soft", label: "Hafif", icon: "blur-on", pencere: 3 },
  { id: "balanced", label: "Orta", icon: "blur-circular", pencere: 5 },
  { id: "smooth", label: "Yumuşak", icon: "gradient", pencere: 7 },
  { id: "strong", label: "Güçlü", icon: "lens-blur", pencere: 9 },
];
const DEFAULT_CROP_RECT = { x: 0.12, y: 0.12, w: 0.76, h: 0.76 };
const MIN_CROP_SIZE = 0.08;
const PROCESSING_MAX_DIM = 300;
const API_PORT = '5000';
const CONNECTION_TIMEOUT_MS = 3500;
const PROCESSING_TIMEOUT_MS = 120000;

const TOOLS = [
  { id: 1,  name: "Gri Dönüşüm", icon: "contrast", cat: "Renk" },
  { id: 2,  name: "Binary Dönüşüm", icon: "tonality", cat: "Renk" },
  { id: 3,  name: "Görüntü Döndürme", icon: "rotate-right", cat: "Temel" },
  { id: 4,  name: "Görüntü Kırpma", icon: "crop", cat: "Temel" },
  { id: 5,  name: "Yaklaştır / Uzaklaştır", icon: "zoom-in", cat: "Temel" },
  
  { id: 7,  name: "Renk Uzayı Dönüşümleri", icon: "palette", cat: "Renk" },
  { id: 8,  name: "Histogram Germe", icon: "bar-chart", cat: "Renk" },
  { id: 9,  name: "Aritmetik İşlemler (Ekle/Böl)", icon: "layers", cat: "Temel" },
  { id: 10, name: "Kontrast Artırma", icon: "tune", cat: "Renk" },
  { id: 11, name: "Konvolüsyon (Mean)", icon: "blur-circular", cat: "Filtreler" },
  
  { id: 12, name: "Eşikleme (Tek Eşikleme)", icon: "settings-input-component", cat: "Filtreler" },
  { id: 13, name: "Kenar Bulma (Prewitt)", icon: "polyline", cat: "Filtreler" },
  { id: 14, name: "Gürültü Ekle/Sil (Mean/Median)", icon: "grain", cat: "Filtreler" },
  { id: 15, name: "Unsharp Filtre Uygula", icon: "hdr-strong", cat: "Filtreler" },
  { id: 16, name: "Morfolojik İşlemler", icon: "architecture", cat: "Morfoloji" },
];

// ─── Araçların parametre panel konfigürasyonu ─────────────────────────────────
const PARAM_CONFIG = {
  "Görüntü Döndürme": {
    title: "Görüntü Döndür",
    icon: "rotate-right",
    color: "#7c3aed",
    fields: [
      { key: "angle", label: "Döndürme Açısı (°)", placeholder: "90", keyboardType: "numeric",
        hint: "0–360 arası değer girin. Saat yönünde döner." }
    ]
  },
  "Görüntü Kırpma": {
    title: "Görüntü Kırp",
    icon: "crop",
    color: "#059669",
    control: "crop",
    fields: []
  },
  "Görüntü Yaklaştırma/Uzaklaştırma": {
    title: "Yakınlaştır / Uzaklaştır",
    icon: "zoom-in",
    color: "#0ea5e9",
    fields: [
      {
        key: "scale",
        label: "Ölçek Faktörü",
        placeholder: "1.5",
        control: "slider",
        min: 0.1,
        max: 2,
        step: 0.1,
        precision: 1,
        presets: ZOOM_PRESETS,
        hint: "1x orijinal boyuttur. 1'in altı uzaklaştırır, 1'in üstü yakınlaştırır."
      }
    ]
  },
  "Kontrast Artırma": {
    title: "Kontrast Ayarları", icon: "tune", color: "#f59e0b",
    control: "contrast",
    fields: []
  },
  "Mean Konvolüsyon": {
    title: "Mean Konvolüsyon", icon: "blur-circular", color: "#6366f1",
    control: "blur",
    fields: []
  },
  "Tek Eşikleme": {
    title: "Eşikleme Ayarı", icon: "settings-input-component", color: "#ef4444",
    control: "threshold",
    fields: []
  },
  "Unsharp Filtre": {
    title: "Keskinleştirme", icon: "hdr-strong", color: "#14b8a6",
    fields: [
      { key: "kuvvet", label: "Keskinlik Kuvveti", placeholder: "1.5", keyboardType: "numeric", hint: "1.0=hafif, 2.0+=güçlü." }
    ]
  },
  "Görüntü Toplama": {
    title: "İki Görüntüyü Topla", icon: "add-circle", color: "#10b981",
    needsSecondImage: true,
    fields: [
      { key: "agirlik1", label: "1. Görüntü Ağırlığı", placeholder: "0.5", keyboardType: "numeric" },
      { key: "agirlik2", label: "2. Görüntü Ağırlığı", placeholder: "0.5", keyboardType: "numeric",
        hint: "Toplama ve bölme için ikinci resim zorunludur." }
    ]
  },
  "Görüntü Bölme": {
    title: "İki Görüntüyü Böl", icon: "remove-circle", color: "#22c55e",
    needsSecondImage: true,
    fields: [
      { key: "epsilon", label: "Sıfır Koruma Değeri", placeholder: "1", keyboardType: "numeric",
        hint: "Bölme G1 / (G2 + değer) olarak yapılır. Genelde 1 güvenlidir." }
    ]
  },
  "Salt Pepper Gürültü": {
    title: "Salt & Pepper Gürültü", icon: "grain", color: "#8b5cf6",
    fields: [
      { key: "oran", label: "Gürültü Oranı", placeholder: "0.05", keyboardType: "numeric", hint: "0.30 = %30 piksel bozulur. Virgüllü değerler de kabul edilir." }
    ]
  },
  "Mean Filtre (Gürültü)": {
    title: "Mean Filtre Temizle", icon: "blur-on", color: "#06b6d4",
    fields: [
      { key: "oran", label: "Gürültü Oranı", placeholder: "0.05", keyboardType: "numeric" },
      { key: "pencere", label: "Filtre Penceresi", placeholder: "3", keyboardType: "numeric", hint: "Önce gürültü eklenir, sonra temizlenir." }
    ]
  },
  "Median Filtre (Gürültü)": {
    title: "Median Filtre Temizle", icon: "blur-circular", color: "#0891b2",
    fields: [
      { key: "oran", label: "Gürültü Oranı", placeholder: "0.05", keyboardType: "numeric" },
      { key: "pencere", label: "Filtre Penceresi", placeholder: "3", keyboardType: "numeric", hint: "Önce gürültü eklenir, sonra temizlenir." }
    ]
  },
  "Morfolojik Genişleme": {
    title: "Genişleme (Dilation)", icon: "open-in-full", color: "#d946ef",
    fields: [
      { key: "esik", label: "Binary Eşik", placeholder: "127", keyboardType: "numeric" },
      { key: "boyut", label: "Yapı Elemanı Boyutu", placeholder: "3", keyboardType: "numeric", hint: "Tek sayı. Büyük=güçlü genişleme." }
    ]
  },
  "Morfolojik Aşınma": {
    title: "Aşınma (Erosion)", icon: "close-fullscreen", color: "#d946ef",
    fields: [
      { key: "esik", label: "Binary Eşik", placeholder: "127", keyboardType: "numeric" },
      { key: "boyut", label: "Yapı Elemanı Boyutu", placeholder: "3", keyboardType: "numeric", hint: "Tek sayı. Büyük=güçlü aşınma." }
    ]
  },
  "Morfolojik Açma": {
    title: "Açma (Opening)", icon: "lock-open", color: "#d946ef",
    fields: [
      { key: "esik", label: "Binary Eşik", placeholder: "127", keyboardType: "numeric" },
      { key: "boyut", label: "Yapı Elemanı Boyutu", placeholder: "3", keyboardType: "numeric", hint: "Aşınma→Genişleme. Küçük gürültü temizler." }
    ]
  },
  "Morfolojik Kapama": {
    title: "Kapama (Closing)", icon: "lock", color: "#d946ef",
    fields: [
      { key: "esik", label: "Binary Eşik", placeholder: "127", keyboardType: "numeric" },
      { key: "boyut", label: "Yapı Elemanı Boyutu", placeholder: "3", keyboardType: "numeric", hint: "Genişleme→Aşınma. Küçük delikleri kapatır." }
    ]
  }
};

const SUB_OPTIONS = {
  "Renk Uzayı Dönüşümleri": {
    title: "Renk Uzayı Seçin", icon: "palette", color: "#e040fb",
    options: [
      { label: "HSV Dönüşümü", action: "HSV Dönüşümü", icon: "color-lens" },
      { label: "YCbCr Dönüşümü", action: "YCbCr Dönüşümü", icon: "gradient" },
      { label: "H Kanalı", action: "Yalnızca H Kanalı", icon: "looks-one" },
      { label: "S Kanalı", action: "Yalnızca S Kanalı", icon: "looks-two" },
      { label: "V Kanalı", action: "Yalnızca V Kanalı", icon: "looks-3" },
    ]
  },
  "Histogram Germe": {
    title: "Histogram İşlemi", icon: "bar-chart", color: "#f59e0b",
    options: [
      { label: "Histogram Göster", action: "Histogram Göster", icon: "bar-chart" },
      { label: "Histogram Germe", action: "Histogram Germe", icon: "trending-up" },
    ]
  },
  "Aritmetik İşlemler (Ekle/Böl)": {
    title: "Aritmetik İşlem", icon: "layers", color: "#10b981",
    options: [
      { label: "Görüntü Toplama", action: "Görüntü Toplama", icon: "add-circle" },
      { label: "Görüntü Bölme", action: "Görüntü Bölme", icon: "remove-circle" },
    ]
  },
  "Gürültü Ekle/Sil (Mean/Median)": {
    title: "Gürültü İşlemi", icon: "grain", color: "#8b5cf6",
    options: [
      { label: "Salt & Pepper Ekle", action: "Salt Pepper Gürültü", icon: "grain" },
      { label: "Mean Filtre (Temizle)", action: "Mean Filtre (Gürültü)", icon: "blur-on" },
      { label: "Median Filtre (Temizle)", action: "Median Filtre (Gürültü)", icon: "blur-circular" },
    ]
  },
  "Morfolojik İşlemler": {
    title: "Morfoloji İşlemi", icon: "architecture", color: "#d946ef",
    options: [
      { label: "Genişleme (Dilation)", action: "Morfolojik Genişleme", icon: "open-in-full" },
      { label: "Aşınma (Erosion)", action: "Morfolojik Aşınma", icon: "close-fullscreen" },
      { label: "Açma (Opening)", action: "Morfolojik Açma", icon: "lock-open" },
      { label: "Kapama (Closing)", action: "Morfolojik Kapama", icon: "lock" },
    ]
  },
};

const TOOL_TO_ACTION: Record<string, string> = {
  "Yaklaştır / Uzaklaştır": "Görüntü Yaklaştırma/Uzaklaştırma",
  "Konvolüsyon (Mean)": "Mean Konvolüsyon",
  "Eşikleme (Tek Eşikleme)": "Tek Eşikleme",
  "Unsharp Filtre Uygula": "Unsharp Filtre",
  "Kenar Bulma (Prewitt)": "Prewitt Kenar",
};

const ARITHMETIC_ACTIONS = ["Görüntü Toplama", "Görüntü Bölme"];

const isArithmeticAction = (action?: string | null) =>
  !!action && ARITHMETIC_ACTIONS.includes(action);

const normalizeParamValue = (value: any) =>
  typeof value === 'string' ? value.trim().replace(',', '.') : value;

const clampNumber = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const numericParamValue = (value: any, fallback: number) => {
  const parsed = Number(normalizeParamValue(value));
  return Number.isFinite(parsed) ? parsed : fallback;
};

const steppedValue = (value: number, min: number, max: number, step: number, precision: number) => {
  const rounded = Math.round(value / step) * step;
  return Number(clampNumber(rounded, min, max).toFixed(precision));
};

const formatScaleLabel = (value: number, precision = 1) => {
  const label = Number(value.toFixed(precision));
  return `${label}x`;
};

type ImageSize = { width: number; height: number };
type CropRect = { x: number; y: number; w: number; h: number };
type CropDragMode = 'move' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';
type CropDragState = {
  mode: CropDragMode;
  startX: number;
  startY: number;
  startRect: CropRect;
};

const cropRectToEdges = (rect: CropRect) => ({
  left: rect.x,
  top: rect.y,
  right: rect.x + rect.w,
  bottom: rect.y + rect.h,
});

const cropEdgesToRect = (left: number, top: number, right: number, bottom: number): CropRect => ({
  x: clampNumber(left, 0, 1 - MIN_CROP_SIZE),
  y: clampNumber(top, 0, 1 - MIN_CROP_SIZE),
  w: clampNumber(right - left, MIN_CROP_SIZE, 1),
  h: clampNumber(bottom - top, MIN_CROP_SIZE, 1),
});

const processingSizeForImage = (size: ImageSize, maxDim = PROCESSING_MAX_DIM) => {
  const ratio = Math.max(size.width, size.height) > maxDim
    ? maxDim / Math.max(size.width, size.height)
    : 1;

  return {
    width: Math.max(1, Math.round(size.width * ratio)),
    height: Math.max(1, Math.round(size.height * ratio)),
  };
};

const hostFromExpo = () => {
  const constants = Constants as any;
  const hostUri =
    constants.expoConfig?.hostUri ||
    constants.manifest?.debuggerHost ||
    constants.manifest2?.extra?.expoClient?.hostUri;

  if (!hostUri) return null;

  const hostText = String(hostUri).replace(/^https?:\/\//, '');
  return hostText.split(':')[0] || null;
};

const configuredApiHost = () => {
  const fromExpoExtra = (Constants as any).expoConfig?.extra?.apiHost;
  const fromEnv = process.env.EXPO_PUBLIC_API_HOST;
  const value = fromExpoExtra || fromEnv;
  if (!value) return null;

  return String(value)
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0] || null;
};

const resolveApiHost = () => {
  const configuredHost = configuredApiHost();
  if (configuredHost) return configuredHost;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.hostname || 'localhost';
  }

  const expoHost = hostFromExpo();
  if (expoHost && !['localhost', '127.0.0.1', '::1'].includes(expoHost)) {
    return expoHost;
  }

  return Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
};

const resolveApiHosts = () => {
  const expoHost = hostFromExpo();
  const candidates = Platform.OS === 'android'
    ? [
        configuredApiHost(),
        expoHost,
        resolveApiHost(),
        // adb reverse tcp:5000 tcp:5000 ile Expo Go'da en sorunsuz yol.
        '127.0.0.1',
        'localhost',
        // Android emülatörün bilgisayardaki localhost'a özel köprüsü.
        '10.0.2.2',
        expoHost,
        resolveApiHost(),
      ]
    : [
        resolveApiHost(),
        expoHost,
        'localhost',
        '127.0.0.1',
      ];

  return Array.from(new Set(candidates.filter(Boolean) as string[]));
};

const apiUrlForHost = (host: string, path = '/process') =>
  `http://${host}:${API_PORT}${path}`;

const fetchWithTimeout = async (
  url: string,
  init: RequestInit = {},
  timeoutMs = PROCESSING_TIMEOUT_MS
) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
};

const findReachableApiHost = async (hosts: string[]) => {
  for (const host of hosts) {
    try {
      await fetchWithTimeout(apiUrlForHost(host, '/health'), { method: 'GET' }, CONNECTION_TIMEOUT_MS);
      return host;
    } catch {
      // Try the next candidate.
    }
  }

  return null;
};

const connectionHelpText = (hosts: string[]) =>
  [
    `Denenen adresler: ${hosts.join(', ')}`,
    '',
    'Backend acik olmali: cd gece_gunduz; py server.py',
    'Gercek telefonda bilgisayar ve telefon ayni Wi-Fi aginda olmali; Windows Guvenlik Duvari Python/5000 izni isteyebilir.',
    'Android emulator icin gerekirse: adb reverse tcp:5000 tcp:5000',
  ].join('\n');

export default function App() {
  const [activeCategory, setActiveCategory]   = useState("Tümü");
  const [activeTool,     setActiveTool]       = useState<string | null>(null);
  const [image,          setImage]            = useState<string | null>(null);
  const [imageSize,      setImageSize]        = useState<ImageSize | null>(null);
  const [secondImage,    setSecondImage]      = useState<string | null>(null);
  const [processedImage, setProcessedImage]   = useState<string | null>(null);
  const [isProcessing,   setIsProcessing]     = useState(false);

  // Modal kurgu
  const [modalVisible,   setModalVisible]     = useState(false);
  const [modalAction,    setModalAction]      = useState<string | null>(null);
  const [params,         setParams]           = useState<Record<string, string>>({});
  const [sliderWidths,   setSliderWidths]     = useState<Record<string, number>>({});
  const [cropRect,       setCropRect]         = useState<CropRect>(DEFAULT_CROP_RECT);
  const cropDragRef = useRef<CropDragState | null>(null);

  // Sub-options modal
  const [subModalVisible, setSubModalVisible] = useState(false);
  const [subModalConfig,  setSubModalConfig]  = useState<any>(null);

  // Histogram modal
  const [histModalVisible, setHistModalVisible] = useState(false);
  const [histData,         setHistData]         = useState<any>(null);
  const [outputModalVisible, setOutputModalVisible] = useState(false);

  // Android emülatör, gerçek cihaz ve web için ulaşılabilir sunucu adreslerini sırayla dener.
  const API_HOSTS = resolveApiHosts();

  // ─── Resim seç ────────────────────────────────────────────────────────────
  const pickImage = async () => {
    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        setImage(asset.uri);
        if (asset.width && asset.height) {
          setImageSize({ width: asset.width, height: asset.height });
        } else {
          Image.getSize(
            asset.uri,
            (imgWidth, imgHeight) => setImageSize({ width: imgWidth, height: imgHeight }),
            () => setImageSize(null)
          );
        }
        setCropRect(DEFAULT_CROP_RECT);
        setProcessedImage(null);
        setHistData(null);
        setHistModalVisible(false);
        setOutputModalVisible(false);
        setActiveTool(null);
        setSecondImage(null);
      }
    } catch (error) {
      Alert.alert("Hata", "Resim seçilirken bir hata oluştu: " + error);
    }
  };

  const pickSecondImage = async () => {
    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
      });
      if (!result.canceled) {
        setSecondImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Hata", "İkinci resim seçilirken bir hata oluştu: " + error);
    }
  };

  const appendImageToFormData = async (
    formData: FormData,
    fieldName: string,
    uri: string,
    fileName: string
  ) => {
    if (Platform.OS === 'web') {
      const response = await fetch(uri);
      const blob = await response.blob();
      formData.append(fieldName, blob, fileName);
      return;
    }

    if (uri.startsWith('data:')) {
      const payload = uri.split(',')[1]?.trim();
      if (!payload) {
        throw new Error('Görüntü verisi boş geldi. Lütfen resmi tekrar seçin.');
      }
      formData.append(`${fieldName}_base64`, uri);
      return;
    }

    const normalizedUri =
      uri.startsWith('file://') || uri.startsWith('content://') ? uri : `file://${uri}`;
    const base64 = await FileSystem.readAsStringAsync(normalizedUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    if (!base64?.trim()) {
      throw new Error('GÃ¶rÃ¼ntÃ¼ verisi boÅŸ geldi. LÃ¼tfen resmi tekrar seÃ§in.');
    }

    formData.append(`${fieldName}_base64`, `data:image/jpeg;base64,${base64}`);
  };

  const openOutputModal = () => {
    if (!processedImage) return;
    setOutputModalVisible(true);
  };

  const useResultAsInput = () => {
    if (!processedImage) return;
    setImage(processedImage);
    setProcessedImage(null);
    setHistData(null);
    setActiveTool(null);
    setOutputModalVisible(false);
  };

  // ─── Backend'e gönder ─────────────────────────────────────────────────────
  const sendToBackend = async (toolName: string, extraParams: Record<string, any> = {}) => {
    if (isArithmeticAction(toolName) && !secondImage) {
      setActiveTool(toolName);
      Alert.alert("İkinci resim gerekli", "Toplama ve bölme işlemleri için lütfen ikinci bir resim seçin.");
      return;
    }

    setActiveTool(toolName);
    setProcessedImage(null);
    setHistData(null);
    setHistModalVisible(false);
    setOutputModalVisible(false);
    setIsProcessing(true);
    try {
      const buildFormData = async () => {
        const formData = new FormData();
        await appendImageToFormData(formData, 'image', image!, 'image.jpg');
        if (isArithmeticAction(toolName) && secondImage) {
          await appendImageToFormData(formData, 'image2', secondImage, 'image2.jpg');
        }
        formData.append('action', toolName);
        Object.entries(extraParams).forEach(([k, v]) =>
          formData.append(k, String(normalizeParamValue(v)))
        );
        return formData;
      };

      const reachableHost = await findReachableApiHost(API_HOSTS);
      if (!reachableHost) {
        throw new Error(connectionHelpText(API_HOSTS));
      }
      const requestHosts = [reachableHost, ...API_HOSTS.filter(host => host !== reachableHost)];

      let response: Response | null = null;
      let lastError: any = null;
      const triedHosts: string[] = [];

      // Retry mekanizması — gerçek cihaz, emülatör ve web adreslerini sırayla dener.
      hostLoop:
      for (const apiHost of requestHosts) {
        triedHosts.push(apiHost);
        for (let attempt = 0; attempt < 2; attempt++) {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), PROCESSING_TIMEOUT_MS);

          try {
            response = await fetch(apiUrlForHost(apiHost), {
              method: 'POST',
              body: await buildFormData(),
              signal: controller.signal,
            });
            clearTimeout(timeoutId);
            break hostLoop;
          } catch (e) {
            clearTimeout(timeoutId);
            lastError = e;
            if ((e as any)?.name === 'AbortError') break hostLoop;
            if (attempt < 1) {
              await new Promise(r => setTimeout(r, 500));
            }
          }
        }
      }

      if (!response) {
        const message = (lastError as any)?.message || 'Bilinmeyen baglanti hatasi';
        throw new Error(`${message}\n\n${connectionHelpText(triedHosts)}`);
      }

      const responseText = await response.text();
      let data: any = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = { error: responseText || `HTTP ${response.status}` };
      }

      if (!response.ok) {
        Alert.alert("İşlem Hatası", data.error || `Sunucu ${response.status} döndürdü.`);
        return;
      }

      if (data.success) {
        const hasHistogram =
          data.histogram_gray || data.histogram_rgb ||
          data.histogram_before || data.histogram_after;
        if (hasHistogram) {
          setHistData(data);
        }
        if (data.type === 'histogram') {
          setHistModalVisible(true);
          setProcessedImage(data.processed_image || data.original_image || image);
        } else {
          setProcessedImage(data.processed_image);
          if (hasHistogram) {
            setHistModalVisible(true);
          }
        }
      } else {
        Alert.alert("İşlem Hatası", data.error);
      }
    } catch (error) {
      if ((error as any)?.name === 'AbortError') {
        Alert.alert("Zaman Aşımı", "İşlem çok uzun sürdü. Daha küçük bir görüntü deneyin.");
      } else {
        Alert.alert("Bağlantı Hatası", `Sunucuya bağlanılamadı:\n${(error as any)?.message}`);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // ─── Araç butonuna basılınca ──────────────────────────────────────────────
  const handleToolPress = (tool: any) => {
    if (!image) return Alert.alert("Uyarı", "İşlem yapmak için lütfen önce bir görüntü yükleyin!");

    // Sub-options olan araçlar → sub modal aç
    if ((SUB_OPTIONS as any)[tool.name]) {
      setSubModalConfig((SUB_OPTIONS as any)[tool.name]);
      setSubModalVisible(true);
      return;
    }

    // Backend action adını belirle
    const actionName: string = TOOL_TO_ACTION[tool.name] || tool.name;

    // Parametresi olan araçlar → param modal aç
    if ((PARAM_CONFIG as any)[actionName]) {
      const defaults: Record<string, string> = {};
      (PARAM_CONFIG as any)[actionName].fields.forEach((f: any) => { defaults[f.key] = f.placeholder; });
      setParams(defaults);
      setModalAction(actionName);
      setModalVisible(true);
      return;
    }

    // Parametresiz araçlar → direkt gönder
    sendToBackend(actionName);
  };

  // ─── Sub-option seçilince ─────────────────────────────────────────────────
  const handleSubOptionSelect = (option: any) => {
    setSubModalVisible(false);
    if ((PARAM_CONFIG as any)[option.action]) {
      const defaults: Record<string, string> = {};
      (PARAM_CONFIG as any)[option.action].fields.forEach((f: any) => { defaults[f.key] = f.placeholder; });
      setParams(defaults);
      setModalAction(option.action);
      setModalVisible(true);
    } else {
      sendToBackend(option.action);
    }
  };

  const buildCropParams = () => {
    const workingSize = processingSizeForImage(imageSize || { width: PROCESSING_MAX_DIM, height: PROCESSING_MAX_DIM });
    const x = clampNumber(Math.round(cropRect.x * workingSize.width), 0, workingSize.width - 1);
    const y = clampNumber(Math.round(cropRect.y * workingSize.height), 0, workingSize.height - 1);
    const cropW = clampNumber(Math.round(cropRect.w * workingSize.width), 1, workingSize.width - x);
    const cropH = clampNumber(Math.round(cropRect.h * workingSize.height), 1, workingSize.height - y);

    return {
      x,
      y,
      crop_w: cropW,
      crop_h: cropH,
    };
  };

  const buildContrastParams = () => {
    const preset = CONTRAST_PRESETS.find((item) => item.id === params.contrastPreset) || CONTRAST_PRESETS[1];
    return { alfa: preset.alfa, beta: preset.beta };
  };

  const buildBlurParams = () => {
    const preset = BLUR_PRESETS.find((item) => item.id === params.blurPreset) || BLUR_PRESETS[1];
    return { pencere: preset.pencere };
  };

  const buildThresholdParams = () => {
    if (params.thresholdMode !== 'manual') {
      return { esik: '' };
    }

    return {
      esik: Math.round(clampNumber(numericParamValue(params.thresholdValue, 127), 0, 255)),
    };
  };

  // ─── Modal'dan uygula ─────────────────────────────────────────────────────
  const applyModal = () => {
    if (isArithmeticAction(modalAction) && !secondImage) {
      Alert.alert("İkinci resim gerekli", "Bu işlem için ikinci resmi seçmeden devam edemezsiniz.");
      return;
    }

    if (modalAction === "Görüntü Kırpma") {
      setModalVisible(false);
      sendToBackend(modalAction, buildCropParams());
      return;
    }

    if (modalAction === "Kontrast Artırma") {
      setModalVisible(false);
      sendToBackend(modalAction, buildContrastParams());
      return;
    }

    if (modalAction === "Mean Konvolüsyon") {
      setModalVisible(false);
      sendToBackend(modalAction, buildBlurParams());
      return;
    }

    if (modalAction === "Tek Eşikleme") {
      setModalVisible(false);
      sendToBackend(modalAction, buildThresholdParams());
      return;
    }

    const normalizedParams = Object.fromEntries(
      Object.entries(params).map(([k, v]) => [k, normalizeParamValue(v)])
    );
    setModalVisible(false);
    sendToBackend(modalAction!, normalizedParams);
  };

  const filteredTools = activeCategory === "Tümü"
    ? TOOLS
    : TOOLS.filter(t => t.cat === activeCategory);

  const cfg = modalAction ? (PARAM_CONFIG as any)[modalAction] : null;
  const subCfg = subModalConfig;
  const currentStep = !image ? 1 : isProcessing ? 2 : processedImage ? 3 : 2;
  const histogramCards = [
    { key: 'gray', label: 'Gri Histogram', uri: histData?.histogram_gray },
    { key: 'rgb', label: 'RGB Histogram', uri: histData?.histogram_rgb },
    { key: 'before', label: 'Önce', uri: histData?.histogram_before },
    { key: 'after', label: 'Sonra', uri: histData?.histogram_after },
  ].filter((item) => Boolean(item.uri));

  const updateSliderParam = (field: any, locationX: number) => {
    const min = Number(field.min ?? 0);
    const max = Number(field.max ?? 1);
    const step = Number(field.step ?? 0.1);
    const precision = Number(field.precision ?? 1);
    const trackWidth = sliderWidths[field.key] || 1;
    const ratio = clampNumber(locationX / trackWidth, 0, 1);
    const nextValue = steppedValue(min + ratio * (max - min), min, max, step, precision);
    setParams((prev) => ({ ...prev, [field.key]: nextValue.toFixed(precision) }));
  };

  const renderSliderField = (field: any) => {
    const min = Number(field.min ?? 0);
    const max = Number(field.max ?? 1);
    const step = Number(field.step ?? 0.1);
    const precision = Number(field.precision ?? 1);
    const fallback = numericParamValue(field.placeholder, min);
    const value = clampNumber(numericParamValue(params[field.key], fallback), min, max);
    const percent = ((value - min) / (max - min)) * 100;
    const neutralPercent = clampNumber(((1 - min) / (max - min)) * 100, 0, 100);
    const modeIcon = value < 1 ? 'zoom-out' : value > 1 ? 'zoom-in' : 'center-focus-strong';
    const modeText = value < 1 ? 'Uzaklaştırma' : value > 1 ? 'Yakınlaştırma' : 'Orijinal';
    const presets = field.presets || ZOOM_PRESETS;

    return (
      <View key={field.key} style={styles.fieldGroup}>
        <View style={styles.zoomControlHeader}>
          <Text style={styles.fieldLabel}>{field.label}</Text>
          <View style={[styles.zoomValuePill, { borderColor: (cfg?.color || '#00f0ff') + '55' }]}>
            <MaterialIcons name={modeIcon as any} size={Math.round(scale(15))} color={cfg?.color || '#00f0ff'} />
            <Text style={styles.zoomModeText}>{modeText}</Text>
            <Text style={[styles.zoomValueText, { color: cfg?.color || '#00f0ff' }]}>
              {formatScaleLabel(value, precision)}
            </Text>
          </View>
        </View>

        <View
          style={styles.zoomTrack}
          onLayout={(event) => {
            const nextWidth = event.nativeEvent.layout.width;
            if (sliderWidths[field.key] !== nextWidth) {
              setSliderWidths((prev) => ({ ...prev, [field.key]: nextWidth }));
            }
          }}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(event) => updateSliderParam(field, event.nativeEvent.locationX)}
          onResponderMove={(event) => updateSliderParam(field, event.nativeEvent.locationX)}
        >
          <View pointerEvents="none" style={styles.zoomTrackRail} />
          <View pointerEvents="none" style={[styles.zoomTrackFill, { width: `${percent}%`, backgroundColor: cfg?.color || '#00f0ff' }]} />
          <View pointerEvents="none" style={[styles.zoomNeutralMarker, { left: `${neutralPercent}%` }]} />
          <View pointerEvents="none" style={[styles.zoomThumb, { left: `${percent}%`, borderColor: cfg?.color || '#00f0ff' }]}>
            <Text style={styles.zoomThumbText}>{formatScaleLabel(value, precision)}</Text>
          </View>
        </View>

        <View style={styles.zoomScaleLabels}>
          <Text style={styles.zoomScaleLabel}>{formatScaleLabel(min, precision)}</Text>
          <Text style={styles.zoomScaleLabel}>1x</Text>
          <Text style={styles.zoomScaleLabel}>{formatScaleLabel(max, precision)}</Text>
        </View>

        <View style={styles.zoomPresetRow}>
          {presets.map((preset: number) => {
            const isActive = Math.abs(value - preset) <= step / 2;
            return (
              <TouchableOpacity
                key={preset}
                style={[styles.zoomPresetBtn, isActive && { borderColor: cfg?.color || '#00f0ff', backgroundColor: (cfg?.color || '#00f0ff') + '22' }]}
                onPress={() => setParams((prev) => ({ ...prev, [field.key]: Number(preset).toFixed(precision) }))}
                activeOpacity={0.85}
              >
                <Text style={[styles.zoomPresetText, isActive && { color: cfg?.color || '#00f0ff' }]}>
                  {formatScaleLabel(preset, precision)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {field.hint && <Text style={styles.fieldHint}>{field.hint}</Text>}
      </View>
    );
  };

  const renderParamField = (field: any) => {
    if (field.control === 'slider') {
      return renderSliderField(field);
    }

    return (
      <View key={field.key} style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>{field.label}</Text>
        <TextInput
          style={styles.fieldInput}
          value={String(params[field.key] ?? field.placeholder)}
          onChangeText={(v) => setParams(p => ({ ...p, [field.key]: v }))}
          keyboardType={field.keyboardType || 'default'}
          placeholder={field.placeholder}
          placeholderTextColor="#4a5568"
          selectionColor="#00f0ff"
        />
        {field.hint && <Text style={styles.fieldHint}>{field.hint}</Text>}
      </View>
    );
  };

  const renderPresetCards = (
    items: { id: string; label: string; icon: string }[],
    paramKey: string,
    defaultId: string,
    color: string
  ) => {
    const selectedId = params[paramKey] || defaultId;

    return (
      <View style={styles.choiceGrid}>
        {items.map((item) => {
          const isActive = selectedId === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.choiceCard, isActive && { borderColor: color, backgroundColor: `${color}22` }]}
              onPress={() => setParams((prev) => ({ ...prev, [paramKey]: item.id }))}
              activeOpacity={0.86}
            >
              <MaterialIcons name={item.icon as any} size={Math.round(scale(22))} color={isActive ? color : '#849495'} />
              <Text style={[styles.choiceText, isActive && { color }]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderContrastControl = () => (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>Kontrast Seviyesi</Text>
      {renderPresetCards(CONTRAST_PRESETS, 'contrastPreset', 'balanced', cfg?.color || '#f59e0b')}
    </View>
  );

  const renderBlurControl = () => (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>Yumuşatma Seviyesi</Text>
      {renderPresetCards(BLUR_PRESETS, 'blurPreset', 'balanced', cfg?.color || '#6366f1')}
    </View>
  );

  const updateThresholdParam = (locationX: number) => {
    const trackWidth = sliderWidths.thresholdValue || 1;
    const ratio = clampNumber(locationX / trackWidth, 0, 1);
    const nextValue = Math.round(ratio * 255);
    setParams((prev) => ({
      ...prev,
      thresholdMode: 'manual',
      thresholdValue: String(nextValue),
    }));
  };

  const renderThresholdControl = () => {
    const isManual = params.thresholdMode === 'manual';
    const thresholdValue = Math.round(clampNumber(numericParamValue(params.thresholdValue, 127), 0, 255));
    const percent = (thresholdValue / 255) * 100;
    const color = cfg?.color || '#ef4444';

    return (
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Siyah / Beyaz Ayrımı</Text>
        <View style={styles.thresholdModeRow}>
          <TouchableOpacity
            style={[styles.thresholdModeBtn, !isManual && { borderColor: color, backgroundColor: `${color}22` }]}
            onPress={() => setParams((prev) => ({ ...prev, thresholdMode: 'auto' }))}
            activeOpacity={0.86}
          >
            <MaterialIcons name="auto-awesome" size={Math.round(scale(18))} color={!isManual ? color : '#849495'} />
            <Text style={[styles.thresholdModeText, !isManual && { color }]}>Otomatik</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.thresholdModeBtn, isManual && { borderColor: color, backgroundColor: `${color}22` }]}
            onPress={() => setParams((prev) => ({ ...prev, thresholdMode: 'manual', thresholdValue: String(thresholdValue) }))}
            activeOpacity={0.86}
          >
            <MaterialIcons name="tune" size={Math.round(scale(18))} color={isManual ? color : '#849495'} />
            <Text style={[styles.thresholdModeText, isManual && { color }]}>Elle Ayarla</Text>
          </TouchableOpacity>
        </View>

        {isManual ? (
          <>
            <View
              style={styles.thresholdTrack}
              onLayout={(event) => {
                const nextWidth = event.nativeEvent.layout.width;
                if (sliderWidths.thresholdValue !== nextWidth) {
                  setSliderWidths((prev) => ({ ...prev, thresholdValue: nextWidth }));
                }
              }}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={(event) => updateThresholdParam(event.nativeEvent.locationX)}
              onResponderMove={(event) => updateThresholdParam(event.nativeEvent.locationX)}
            >
              <LinearGradient
                colors={['#050608', '#f8fafc']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.thresholdGradient}
              />
              <View pointerEvents="none" style={[styles.thresholdThumb, { left: `${percent}%`, borderColor: color }]}>
                <Text style={styles.thresholdThumbText}>{thresholdValue}</Text>
              </View>
            </View>
            <View style={styles.thresholdScaleRow}>
              <Text style={styles.thresholdScaleText}>Koyu</Text>
              <Text style={styles.thresholdScaleText}>Açık</Text>
            </View>
          </>
        ) : (
          <View style={styles.autoThresholdPanel}>
            <MaterialIcons name="auto-awesome" size={Math.round(scale(20))} color={color} />
            <Text style={styles.autoThresholdText}>Otomatik seçim</Text>
          </View>
        )}
      </View>
    );
  };

  const renderModalControls = () => {
    if (cfg?.control === 'crop') return renderCropSelector();
    if (cfg?.control === 'contrast') return renderContrastControl();
    if (cfg?.control === 'blur') return renderBlurControl();
    if (cfg?.control === 'threshold') return renderThresholdControl();
    return (
      <ScrollView style={{ maxHeight: scale(320) }} showsVerticalScrollIndicator={false}>
        {cfg?.fields.map(renderParamField)}
      </ScrollView>
    );
  };

  const selectCropDragMode = (touchX: number, touchY: number, stageWidth: number, stageHeight: number): CropDragMode => {
    const rectLeft = cropRect.x * stageWidth;
    const rectTop = cropRect.y * stageHeight;
    const rectRight = (cropRect.x + cropRect.w) * stageWidth;
    const rectBottom = (cropRect.y + cropRect.h) * stageHeight;
    const corners = [
      { mode: 'topLeft' as CropDragMode, x: rectLeft, y: rectTop },
      { mode: 'topRight' as CropDragMode, x: rectRight, y: rectTop },
      { mode: 'bottomLeft' as CropDragMode, x: rectLeft, y: rectBottom },
      { mode: 'bottomRight' as CropDragMode, x: rectRight, y: rectBottom },
    ].map((corner) => ({
      ...corner,
      distance: Math.hypot(touchX - corner.x, touchY - corner.y),
    })).sort((a, b) => a.distance - b.distance);

    const insideSelection =
      touchX >= rectLeft && touchX <= rectRight && touchY >= rectTop && touchY <= rectBottom;

    if (insideSelection && corners[0].distance > scale(30)) {
      return 'move';
    }

    return corners[0].mode;
  };

  const updateCropGesture = (event: GestureResponderEvent, stageWidth: number, stageHeight: number) => {
    const drag = cropDragRef.current;
    if (!drag) return;

    const nextX = clampNumber(event.nativeEvent.locationX / stageWidth, 0, 1);
    const nextY = clampNumber(event.nativeEvent.locationY / stageHeight, 0, 1);
    const deltaX = nextX - drag.startX;
    const deltaY = nextY - drag.startY;

    if (drag.mode === 'move') {
      setCropRect({
        ...drag.startRect,
        x: clampNumber(drag.startRect.x + deltaX, 0, 1 - drag.startRect.w),
        y: clampNumber(drag.startRect.y + deltaY, 0, 1 - drag.startRect.h),
      });
      return;
    }

    let { left, top, right, bottom } = cropRectToEdges(drag.startRect);

    if (drag.mode === 'topLeft' || drag.mode === 'bottomLeft') {
      left = clampNumber(nextX, 0, right - MIN_CROP_SIZE);
    }
    if (drag.mode === 'topRight' || drag.mode === 'bottomRight') {
      right = clampNumber(nextX, left + MIN_CROP_SIZE, 1);
    }
    if (drag.mode === 'topLeft' || drag.mode === 'topRight') {
      top = clampNumber(nextY, 0, bottom - MIN_CROP_SIZE);
    }
    if (drag.mode === 'bottomLeft' || drag.mode === 'bottomRight') {
      bottom = clampNumber(nextY, top + MIN_CROP_SIZE, 1);
    }

    setCropRect(cropEdgesToRect(left, top, right, bottom));
  };

  const startCropGesture = (event: GestureResponderEvent, stageWidth: number, stageHeight: number) => {
    const nextX = clampNumber(event.nativeEvent.locationX, 0, stageWidth);
    const nextY = clampNumber(event.nativeEvent.locationY, 0, stageHeight);
    cropDragRef.current = {
      mode: selectCropDragMode(nextX, nextY, stageWidth, stageHeight),
      startX: nextX / stageWidth,
      startY: nextY / stageHeight,
      startRect: cropRect,
    };
    updateCropGesture(event, stageWidth, stageHeight);
  };

  const renderCropSelector = () => {
    const safeImageSize = imageSize || { width: 4, height: 3 };
    const imageRatio = safeImageSize.width / Math.max(1, safeImageSize.height);
    const maxStageWidth = width - scale(48);
    const maxStageHeight = scale(310);
    let stageWidth = maxStageWidth;
    let stageHeight = stageWidth / imageRatio;

    if (stageHeight > maxStageHeight) {
      stageHeight = maxStageHeight;
      stageWidth = stageHeight * imageRatio;
    }

    const cropLeft = cropRect.x * stageWidth;
    const cropTop = cropRect.y * stageHeight;
    const cropWidth = cropRect.w * stageWidth;
    const cropHeight = cropRect.h * stageHeight;
    const workingSize = processingSizeForImage(safeImageSize);
    const selectedWidth = Math.round(cropRect.w * workingSize.width);
    const selectedHeight = Math.round(cropRect.h * workingSize.height);

    return (
      <View style={styles.cropFieldGroup}>
        <View style={styles.cropHeaderRow}>
          <Text style={styles.fieldLabel}>Kırpılacak Alan</Text>
          <TouchableOpacity
            style={styles.cropResetBtn}
            onPress={() => setCropRect(DEFAULT_CROP_RECT)}
            activeOpacity={0.85}
          >
            <MaterialIcons name="restart-alt" size={Math.round(scale(16))} color="#d7fff0" />
            <Text style={styles.cropResetText}>Sıfırla</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.cropStageShell}>
          <View
            style={[styles.cropStage, { width: stageWidth, height: stageHeight }]}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(event) => startCropGesture(event, stageWidth, stageHeight)}
            onResponderMove={(event) => updateCropGesture(event, stageWidth, stageHeight)}
            onResponderRelease={() => { cropDragRef.current = null; }}
            onResponderTerminate={() => { cropDragRef.current = null; }}
          >
            {image && <Image source={{ uri: image }} style={styles.cropImage} resizeMode="stretch" />}

            <View pointerEvents="none" style={[styles.cropDimmer, { left: 0, top: 0, width: stageWidth, height: cropTop }]} />
            <View pointerEvents="none" style={[styles.cropDimmer, { left: 0, top: cropTop + cropHeight, width: stageWidth, height: stageHeight - cropTop - cropHeight }]} />
            <View pointerEvents="none" style={[styles.cropDimmer, { left: 0, top: cropTop, width: cropLeft, height: cropHeight }]} />
            <View pointerEvents="none" style={[styles.cropDimmer, { left: cropLeft + cropWidth, top: cropTop, width: stageWidth - cropLeft - cropWidth, height: cropHeight }]} />

            <View pointerEvents="none" style={[styles.cropBox, { left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight }]}>
              <View style={[styles.cropGridLineVertical, { left: '33.33%' }]} />
              <View style={[styles.cropGridLineVertical, { left: '66.66%' }]} />
              <View style={[styles.cropGridLineHorizontal, { top: '33.33%' }]} />
              <View style={[styles.cropGridLineHorizontal, { top: '66.66%' }]} />
              <View style={[styles.cropHandle, styles.cropHandleTopLeft]} />
              <View style={[styles.cropHandle, styles.cropHandleTopRight]} />
              <View style={[styles.cropHandle, styles.cropHandleBottomLeft]} />
              <View style={[styles.cropHandle, styles.cropHandleBottomRight]} />
            </View>
          </View>
        </View>

        <View style={styles.cropMetaRow}>
          <View style={styles.cropMetaPill}>
            <MaterialIcons name="crop" size={Math.round(scale(14))} color="#10b981" />
            <Text style={styles.cropMetaText}>{selectedWidth} x {selectedHeight} px</Text>
          </View>
          <Text style={styles.fieldHint}>Köşeleri sürükleyin; kutunun içinden tutunca alan taşınır.</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#111417" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MaterialIcons name="lens-blur" size={Math.round(scale(26))} color="#00f0ff" style={styles.logoIcon} />
          <Text style={styles.headerTitle}>GiX</Text>
        </View>
        <TouchableOpacity style={styles.profileAvatar}>
          <MaterialIcons name="person" size={Math.round(scale(20))} color="#00f0ff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        <View style={styles.paddedSection}>
          <View style={styles.workflowShell}>
            <View style={styles.workflowSteps}>
              {[
                { no: 1, label: 'Görsel' },
                { no: 2, label: 'İşlem' },
                { no: 3, label: 'Sonuç' },
              ].map((step, idx) => {
                const isActive = currentStep === step.no;
                const isDone = currentStep > step.no;
                return (
                  <View key={step.no} style={styles.stepItem}>
                    <View style={[styles.stepCircle, (isActive || isDone) && styles.stepCircleActive]}>
                      {isDone ? (
                        <MaterialIcons name="check" size={Math.round(scale(13))} color="#062326" />
                      ) : (
                        <Text style={[styles.stepNumber, isActive && styles.stepNumberActive]}>{step.no}</Text>
                      )}
                    </View>
                    <Text style={[styles.stepLabel, isActive && styles.stepLabelActive]}>{step.label}</Text>
                    {idx < 2 && <View style={[styles.stepConnector, isDone && styles.stepConnectorActive]} />}
                  </View>
                );
              })}
            </View>

            {!image ? (
              <TouchableOpacity style={styles.uploadArea} onPress={pickImage} activeOpacity={0.8}>
                <LinearGradient colors={['rgba(27,32,36,0.9)', 'rgba(11,14,17,0.9)']} style={StyleSheet.absoluteFillObject} />
                <View style={styles.uploadIconContainer}>
                  <MaterialIcons name="add-photo-alternate" size={Math.round(scale(34))} color="#00dbe9" />
                </View>
                <Text style={styles.uploadTitle}>İşlenecek Görseli Ekle</Text>
                <Text style={styles.uploadSubtitle}>Galeriden JPG veya PNG seçin</Text>
              </TouchableOpacity>
            ) : (
              <>
                <View style={styles.imageBoard}>
                  <TouchableOpacity
                    style={[styles.imageSlot, styles.inputSlot, (processedImage || isProcessing) && styles.inputSlotCompact]}
                    onPress={pickImage}
                    activeOpacity={0.82}
                  >
                    <Image source={{ uri: image }} style={styles.slotImage} />
                    <LinearGradient colors={['transparent', 'rgba(0,0,0,0.76)']} style={styles.slotShade} />
                    <View style={styles.slotBadge}>
                      <MaterialIcons name="image" size={Math.round(scale(12))} color="#00f0ff" />
                      <Text style={styles.slotBadgeText}>Giriş</Text>
                    </View>
                    <View style={styles.slotMeta}>
                      <Text style={styles.slotTitle} numberOfLines={1}>Ana görsel</Text>
                      <Text style={styles.slotSub} numberOfLines={1}>Değiştirmek için dokun</Text>
                    </View>
                  </TouchableOpacity>

                  <View style={[styles.imageSlot, styles.outputSlot, (processedImage || isProcessing) && styles.outputSlotExpanded]}>
                    {isProcessing ? (
                      <View style={styles.outputState}>
                        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject} />
                        <ActivityIndicator size="large" color="#00f0ff" />
                        <Text style={styles.outputTitle}>İşleniyor</Text>
                        <Text style={styles.outputText} numberOfLines={2}>Çıktı ikinci kutuda hazırlanıyor.</Text>
                      </View>
                    ) : processedImage ? (
                      <>
                        <Image source={{ uri: processedImage }} style={styles.slotImage} />
                        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={styles.slotShade} />
                        <View style={[styles.slotBadge, styles.slotBadgeRight]}>
                          <MaterialIcons name="auto-fix-high" size={Math.round(scale(12))} color="#c8ff72" />
                          <Text style={[styles.slotBadgeText, styles.slotBadgeTextGreen]}>Çıktı</Text>
                        </View>
                        <View style={styles.slotMeta}>
                          <Text style={styles.slotTitle} numberOfLines={1}>{activeTool || 'Sonuç görseli'}</Text>
                          <Text style={styles.slotSub} numberOfLines={1}>Büyük görmek için açın</Text>
                        </View>
                        <View style={styles.outputActions}>
                          <TouchableOpacity style={styles.outputIconBtn} onPress={useResultAsInput}>
                            <MaterialIcons name="reply" size={Math.round(scale(18))} color="#00f0ff" />
                            <Text style={[styles.outputExpandText, { color: '#00f0ff', marginLeft: scale(4) }]}>Kullan</Text>
                          </TouchableOpacity>
                          <TouchableOpacity style={[styles.outputIconBtn, styles.outputExpandBtn]} onPress={openOutputModal}>
                            <MaterialIcons name="open-in-full" size={Math.round(scale(15))} color="#062326" />
                            <Text style={styles.outputExpandText}>Büyüt</Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    ) : (
                      <View style={styles.outputState}>
                        <View style={styles.outputIconCircle}>
                          <MaterialIcons name="auto-fix-high" size={Math.round(scale(24))} color="#00f0ff" />
                        </View>
                        <Text style={styles.outputTitle}>Çıktı kutusu hazır</Text>
                        <Text style={styles.outputText} numberOfLines={2}>Aşağıdan bir işlem seçin.</Text>
                      </View>
                    )}
                  </View>
                </View>

                {histogramCards.length > 0 && (
                  <View style={styles.histogramPanel}>
                    <View style={styles.histogramHeader}>
                      <View style={styles.histogramTitleRow}>
                        <MaterialIcons name="bar-chart" size={Math.round(scale(18))} color="#f59e0b" />
                        <Text style={styles.histogramTitle}>Histogram Grafikleri</Text>
                      </View>
                      <TouchableOpacity style={styles.histogramOpenBtn} onPress={() => setHistModalVisible(true)}>
                        <Text style={styles.histogramOpenText}>Büyüt</Text>
                      </TouchableOpacity>
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.histogramList}>
                      {histogramCards.map((item) => (
                        <View key={item.key} style={styles.histogramCard}>
                          <Text style={styles.histogramLabel}>{item.label}</Text>
                          <Image source={{ uri: item.uri }} style={styles.histogramImage} resizeMode="contain" />
                        </View>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* ── Upload / Preview ── */}
        <View style={styles.legacyPreviewHidden}>
          {!image ? (
            <TouchableOpacity style={styles.uploadArea} onPress={pickImage} activeOpacity={0.8}>
              <LinearGradient colors={['rgba(27,32,36,0.9)', 'rgba(11,14,17,0.9)']} style={StyleSheet.absoluteFillObject} />
              <View style={styles.uploadIconContainer}>
                <MaterialIcons name="cloud-download" size={Math.round(scale(34))} color="#00dbe9" />
              </View>
              <Text style={styles.uploadTitle}>İşlenecek Görüntüyü Seç</Text>
              <Text style={styles.uploadSubtitle}>Mobil Galerinizden / JPG, PNG</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.previewContainer}>
              <Image source={{ uri: processedImage || image }} style={styles.previewImageAfter} />
              <View style={styles.previewHalf}>
                <Image source={{ uri: image }} style={[styles.previewImageBefore, { width: width - SIDE_PAD * 2 }]} />
              </View>

              {isProcessing && (
                <View style={styles.loadingOverlay}>
                  <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFillObject} />
                  <ActivityIndicator size="large" color="#00f0ff" />
                  <Text style={styles.loadingText}>İşleniyor...</Text>
                </View>
              )}

              <View style={styles.badgeLeft}><Text style={styles.badgeText}>Öncesi</Text></View>
              <View style={styles.badgeRight}><Text style={styles.badgeTextDark}>Sonrası</Text></View>

              {/* ── Alt buton grubu ── */}
              <View style={styles.previewButtons}>
                {/* Yeniden yükle */}
                <TouchableOpacity style={styles.previewBtn} onPress={pickImage}>
                  <MaterialIcons name="photo-camera" size={Math.round(scale(16))} color="#fff" />
                </TouchableOpacity>

                {/* Büyüt */}
                <TouchableOpacity
                  style={[styles.previewBtn, styles.downloadBtn]}
                  onPress={openOutputModal}
                >
                  <MaterialIcons name="open-in-full" size={Math.round(scale(16))} color="#fff" />
                  <Text style={styles.downloadBtnText}>Büyüt</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.sliderCenter}>
                <MaterialIcons name="swap-horiz" size={Math.round(scale(18))} color="#00f0ff" />
              </View>
            </View>
          )}
        </View>

        {/* ── Akıllı Dönüşüm ── */}
        <View style={styles.paddedSection}>
          <Text style={styles.sectionTitle}>Akıllı Dönüşüm</Text>
          <View style={styles.specialToolsRow}>
            <TouchableOpacity style={[styles.specialCard, styles.nightCard]} activeOpacity={0.9}
              onPress={() => {
                if (!image) return Alert.alert("Uyarı", "İşlem yapmak için lütfen önce bir görüntü yükleyin!");
                sendToBackend("Gece Dönüşümü");
              }}>
              <LinearGradient colors={['rgba(87,0,201,0.25)', 'transparent']} style={[StyleSheet.absoluteFillObject, { borderRadius: scale(16) }]} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale(8) }}>
                <MaterialIcons name="dark-mode" size={Math.round(scale(26))} color="#e9ddff" />
                <Text style={styles.specialCardText}>Gece Modu</Text>
              </View>
              <Text style={styles.specialCardSub}>Gerçekçi gece aydınlatması oluştur.</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.specialCard, styles.dayCard]} activeOpacity={0.9}
              onPress={() => {
                if (!image) return Alert.alert("Uyarı", "İşlem yapmak için lütfen önce bir görüntü yükleyin!");
                sendToBackend("Gündüz Dönüşümü");
              }}>
              <LinearGradient colors={['rgba(255,165,0,0.2)', 'transparent']} style={[StyleSheet.absoluteFillObject, { borderRadius: scale(16) }]} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale(8) }}>
                <MaterialIcons name="wb-sunny" size={Math.round(scale(26))} color="#ffd485" />
                <Text style={styles.specialCardTextDay}>Gündüz Modu</Text>
              </View>
              <Text style={styles.specialCardSub}>Gece çekimlerini parlatır, aydınlatır.</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Kategori filtre ── */}
        <View style={[styles.paddedSection, { paddingBottom: scale(8) }]}>
          <Text style={styles.sectionTitle}>Özel Algoritmalar</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryListContent} style={styles.categoryList}>
          {CATEGORIES.map((cat, idx) => {
            const isActive = activeCategory === cat;
            return (
              <TouchableOpacity key={idx} onPress={() => setActiveCategory(cat)}>
                <LinearGradient
                  colors={isActive ? ['rgba(0,240,255,0.2)', 'rgba(0,240,255,0.02)'] : ['#272a2e', '#1d2023']}
                  style={[styles.categoryBtn, isActive && styles.categoryBtnActive]}
                >
                  <Text style={[styles.categoryText, isActive && styles.categoryTextActive]}>{cat}</Text>
                </LinearGradient>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── Araç ızgarası ── */}
        <View style={styles.paddedSection}>
          <View style={styles.toolsGrid}>
            {filteredTools.map((tool) => {
              const actionName = TOOL_TO_ACTION[tool.name] || tool.name;
              const isSel = activeTool === actionName || activeTool === tool.name;
              const hasParam = !!(PARAM_CONFIG as any)[actionName] || !!(SUB_OPTIONS as any)[tool.name];
              return (
                <TouchableOpacity
                  key={tool.id}
                  style={[styles.toolCard, { width: TOOL_CARD_WIDTH }, isSel && styles.toolCardSelected]}
                  onPress={() => handleToolPress(tool)}
                  activeOpacity={0.7}
                >
                  {isSel && <LinearGradient colors={['rgba(0,240,255,0.1)', 'transparent']} style={StyleSheet.absoluteFillObject} />}
                  <MaterialIcons name={tool.icon as any} size={Math.round(scale(26))} color={isSel ? '#00f0ff' : '#849495'} />
                  <Text style={[styles.toolCardTitle, isSel && styles.toolCardTitleSelected]} allowFontScaling={false}>
                    {tool.name}
                  </Text>
                  {hasParam && (
                    <View style={styles.paramBadge}>
                      <MaterialIcons name="tune" size={Math.round(scale(9))} color="#00f0ff" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

      </ScrollView>



      {/* ══════════════════════════════════════════════════
          PARAMETRE MODAL
      ══════════════════════════════════════════════════ */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFillObject} />

          <View style={styles.modalCard}>
            {/* Modal başlık */}
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBg, { backgroundColor: cfg?.color + '22' }]}>
                <MaterialIcons name={cfg?.icon || 'tune'} size={Math.round(scale(24))} color={cfg?.color || '#00f0ff'} />
              </View>
              <Text style={styles.modalTitle}>{cfg?.title}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalClose}>
                <MaterialIcons name="close" size={Math.round(scale(22))} color="#849495" />
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            {cfg?.needsSecondImage && (
              <View style={styles.secondImageGroup}>
                <Text style={styles.fieldLabel}>İkinci Resim</Text>
                <TouchableOpacity
                  style={styles.secondImagePicker}
                  onPress={pickSecondImage}
                  activeOpacity={0.85}
                >
                  {secondImage ? (
                    <>
                      <Image source={{ uri: secondImage }} style={styles.secondImagePreview} />
                      <View style={styles.secondImageOverlay}>
                        <MaterialIcons name="image-search" size={Math.round(scale(18))} color="#fff" />
                        <Text style={styles.secondImageText}>Değiştir</Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <MaterialIcons name="add-photo-alternate" size={Math.round(scale(24))} color="#10b981" />
                      <Text style={styles.secondImageEmptyText}>Toplama/Bölme için ikinci resmi seç</Text>
                    </>
                  )}
                </TouchableOpacity>
                <Text style={styles.fieldHint}>
                  İkinci resim otomatik olarak ana resmin boyutuna eşitlenir.
                </Text>
              </View>
            )}

            {/* Parametre alanları */}
            {renderModalControls()}

            {/* Uygula butonu */}
            <TouchableOpacity style={[styles.applyBtn, { backgroundColor: cfg?.color || '#00f0ff' }]} onPress={applyModal} activeOpacity={0.85}>
              <MaterialIcons name="check-circle" size={Math.round(scale(20))} color="#fff" />
              <Text style={styles.applyBtnText}>Uygula</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ══════════════════════════════════════════════════
          ALT SEÇENEKLER MODAL
      ══════════════════════════════════════════════════ */}
      <Modal visible={subModalVisible} transparent animationType="slide" onRequestClose={() => setSubModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalBackdrop}>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFillObject} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBg, { backgroundColor: (subCfg?.color || '#00f0ff') + '22' }]}>
                <MaterialIcons name={subCfg?.icon || 'tune'} size={Math.round(scale(24))} color={subCfg?.color || '#00f0ff'} />
              </View>
              <Text style={styles.modalTitle}>{subCfg?.title}</Text>
              <TouchableOpacity onPress={() => setSubModalVisible(false)} style={styles.modalClose}>
                <MaterialIcons name="close" size={Math.round(scale(22))} color="#849495" />
              </TouchableOpacity>
            </View>
            <View style={styles.divider} />
            <ScrollView style={{ maxHeight: scale(400) }} showsVerticalScrollIndicator={false}>
              {subCfg?.options.map((opt: any, idx: number) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.subOptionBtn}
                  onPress={() => handleSubOptionSelect(opt)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.subOptionIcon, { backgroundColor: (subCfg?.color || '#00f0ff') + '18' }]}>
                    <MaterialIcons name={opt.icon} size={Math.round(scale(22))} color={subCfg?.color || '#00f0ff'} />
                  </View>
                  <Text style={styles.subOptionText}>{opt.label}</Text>
                  <MaterialIcons name="chevron-right" size={Math.round(scale(20))} color="#4a5568" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ══════════════════════════════════════════════════
          HİSTOGRAM MODAL
      ══════════════════════════════════════════════════ */}
      <Modal visible={outputModalVisible} transparent animationType="fade" onRequestClose={() => setOutputModalVisible(false)}>
        <View style={styles.imageModalBackdrop}>
          <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFillObject} />
          <View style={styles.imageModalHeader}>
            <Text style={styles.imageModalTitle} numberOfLines={1}>{activeTool || 'Çıktı'}</Text>
            <View style={{ flexDirection: 'row', gap: scale(8) }}>
              <TouchableOpacity onPress={useResultAsInput} style={[styles.imageModalClose, { backgroundColor: 'rgba(0,240,255,0.15)', borderColor: 'rgba(0,240,255,0.3)', width: 'auto', paddingHorizontal: scale(12) }]} activeOpacity={0.85}>
                <MaterialIcons name="reply" size={Math.round(scale(22))} color="#00f0ff" />
                <Text style={{ color: '#00f0ff', fontWeight: 'bold', marginLeft: scale(6), fontSize: moderateScale(13) }}>Sonucu Kullan</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setOutputModalVisible(false)} style={styles.imageModalClose} activeOpacity={0.85}>
                <MaterialIcons name="close" size={Math.round(scale(24))} color="#f8fafc" />
              </TouchableOpacity>
            </View>
          </View>
          {processedImage && (
            <Image source={{ uri: processedImage }} style={styles.imageModalImage} resizeMode="contain" />
          )}
        </View>
      </Modal>

      <Modal visible={histModalVisible} transparent animationType="fade" onRequestClose={() => setHistModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFillObject} />
          <View style={[styles.modalCard, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBg, { backgroundColor: '#f59e0b22' }]}>
                <MaterialIcons name="bar-chart" size={Math.round(scale(24))} color="#f59e0b" />
              </View>
              <Text style={styles.modalTitle}>Histogram Analizi</Text>
              <TouchableOpacity onPress={() => setHistModalVisible(false)} style={styles.modalClose}>
                <MaterialIcons name="close" size={Math.round(scale(22))} color="#849495" />
              </TouchableOpacity>
            </View>
            <View style={styles.divider} />
            <ScrollView showsVerticalScrollIndicator={false}>
              {histData?.histogram_note && (
                <Text style={styles.histNote}>{histData.histogram_note}</Text>
              )}
              {histData?.histogram_gray && (
                <View style={styles.histSection}>
                  <Text style={styles.histLabel}>Gri Tonlama Histogram</Text>
                  <Image source={{ uri: histData.histogram_gray }} style={styles.histImage} resizeMode="contain" />
                </View>
              )}
              {histData?.histogram_rgb && (
                <View style={styles.histSection}>
                  <Text style={styles.histLabel}>RGB Histogram</Text>
                  <Image source={{ uri: histData.histogram_rgb }} style={styles.histImage} resizeMode="contain" />
                </View>
              )}
              {histData?.histogram_before && (
                <View style={styles.histSection}>
                  <Text style={styles.histLabel}>Önce</Text>
                  <Image source={{ uri: histData.histogram_before }} style={styles.histImage} resizeMode="contain" />
                </View>
              )}
              {histData?.histogram_after && (
                <View style={styles.histSection}>
                  <Text style={styles.histLabel}>{histData.histogram_after_title || 'Sonra'}</Text>
                  <Image source={{ uri: histData.histogram_after }} style={styles.histImage} resizeMode="contain" />
                </View>
              )}
            </ScrollView>
            <TouchableOpacity style={[styles.applyBtn, { backgroundColor: '#f59e0b' }]} onPress={() => setHistModalVisible(false)} activeOpacity={0.85}>
              <MaterialIcons name="check-circle" size={Math.round(scale(20))} color="#fff" />
              <Text style={styles.applyBtnText}>Tamam</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

// ═══════════════════════════════════════════════════════
//  STYLES (Responsive)
// ═══════════════════════════════════════════════════════
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111417' },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SIDE_PAD,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + scale(20) : scale(50),
    paddingBottom: scale(20), backgroundColor: '#111417', zIndex: 10,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  logoIcon: { marginRight: scale(6), elevation: 8, shadowColor: '#00f0ff', shadowOpacity: 0.5, shadowRadius: 10 },
  headerTitle: { color: '#ffffff', fontSize: moderateScale(22), fontWeight: '900', letterSpacing: 1 },
  profileAvatar: {
    width: scale(40), height: scale(40), borderRadius: scale(20), backgroundColor: '#191c1f',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3b494b',
  },

  scrollContent: { paddingBottom: scale(100) },
  paddedSection: { paddingHorizontal: SIDE_PAD },
  sectionTitle: { color: '#fff', fontSize: moderateScale(15), fontWeight: '700', marginBottom: scale(12), marginLeft: scale(2) },
  legacyPreviewHidden: { display: 'none' },

  workflowShell: { marginBottom: scale(22) },
  workflowSteps: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: scale(14), paddingHorizontal: scale(2),
  },
  stepItem: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stepCircle: {
    width: scale(25), height: scale(25), borderRadius: scale(13),
    borderWidth: 1, borderColor: '#323a3f', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#171b1f',
  },
  stepCircleActive: { backgroundColor: '#00f0ff', borderColor: '#00f0ff' },
  stepNumber: { color: '#829092', fontSize: moderateScale(11), fontWeight: '800' },
  stepNumberActive: { color: '#062326' },
  stepLabel: { color: '#718082', fontSize: moderateScale(10), fontWeight: '700', marginLeft: scale(6) },
  stepLabelActive: { color: '#d9feff' },
  stepConnector: { flex: 1, height: 1, backgroundColor: '#283035', marginHorizontal: scale(8) },
  stepConnectorActive: { backgroundColor: '#00f0ff' },

  imageBoard: { flexDirection: 'row', gap: scale(10), alignItems: 'stretch', marginBottom: scale(12) },
  imageSlot: {
    height: scale(178), borderRadius: scale(18), overflow: 'hidden', position: 'relative',
    borderWidth: 1, borderColor: '#273035', backgroundColor: '#171b1f',
  },
  inputSlot: { flex: 0.9 },
  inputSlotCompact: { flex: 0.64 },
  outputSlot: { flex: 1.1, borderColor: 'rgba(0,240,255,0.22)' },
  outputSlotExpanded: { flex: 1.36 },
  slotImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  slotShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  slotBadge: {
    position: 'absolute', top: scale(9), left: scale(9), flexDirection: 'row',
    alignItems: 'center', gap: scale(4), paddingHorizontal: scale(8), paddingVertical: scale(5),
    borderRadius: scale(10), backgroundColor: 'rgba(0,0,0,0.64)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  slotBadgeRight: { left: undefined, right: scale(9), borderColor: 'rgba(200,255,114,0.28)' },
  slotBadgeText: { color: '#e6feff', fontSize: moderateScale(9), fontWeight: '800' },
  slotBadgeTextGreen: { color: '#c8ff72' },
  slotMeta: { position: 'absolute', left: scale(10), right: scale(10), bottom: scale(10) },
  slotTitle: { color: '#ffffff', fontSize: moderateScale(12), fontWeight: '900' },
  slotSub: { color: '#a7b7b8', fontSize: moderateScale(9), marginTop: scale(3), fontWeight: '600' },
  outputState: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: scale(14), backgroundColor: '#15191d',
  },
  outputIconCircle: {
    width: scale(48), height: scale(48), borderRadius: scale(24),
    backgroundColor: 'rgba(0,240,255,0.1)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(0,240,255,0.25)', marginBottom: scale(10),
  },
  outputTitle: { color: '#d9feff', fontSize: moderateScale(13), fontWeight: '900', marginTop: scale(10), textAlign: 'center' },
  outputText: { color: '#7f8d90', fontSize: moderateScale(10), marginTop: scale(5), textAlign: 'center', lineHeight: scale(15) },
  outputActions: { position: 'absolute', right: scale(10), bottom: scale(10), flexDirection: 'row', gap: scale(8) },
  outputIconBtn: {
    minWidth: scale(32), height: scale(32), borderRadius: scale(16), alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', paddingHorizontal: scale(9), backgroundColor: 'rgba(0,0,0,0.62)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  outputExpandBtn: { gap: scale(4), backgroundColor: '#00f0ff', borderColor: '#00f0ff' },
  outputExpandText: { color: '#062326', fontSize: moderateScale(10), fontWeight: '900' },

  histogramPanel: {
    borderRadius: scale(16), backgroundColor: '#171b1f', borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.22)', padding: scale(12), marginTop: scale(2),
  },
  histogramHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: scale(10) },
  histogramTitleRow: { flexDirection: 'row', alignItems: 'center', gap: scale(7), flex: 1 },
  histogramTitle: { color: '#fff6dd', fontSize: moderateScale(13), fontWeight: '900' },
  histogramOpenBtn: {
    paddingHorizontal: scale(10), paddingVertical: scale(6), borderRadius: scale(9),
    backgroundColor: 'rgba(245,158,11,0.13)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.25)',
  },
  histogramOpenText: { color: '#fbbf24', fontSize: moderateScale(10), fontWeight: '800' },
  histogramList: { gap: scale(10), paddingRight: scale(2) },
  histogramCard: {
    width: Math.min(scale(210), width - SIDE_PAD * 3), borderRadius: scale(12),
    padding: scale(8), backgroundColor: '#101317', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  histogramLabel: { color: '#d5dde0', fontSize: moderateScale(10), fontWeight: '800', marginBottom: scale(6) },
  histogramImage: { width: '100%', height: scale(110), borderRadius: scale(9), backgroundColor: '#0b0d10' },

  // ── Upload ──
  uploadArea: {
    height: scale(150), borderRadius: scale(20), borderWidth: 2, borderColor: 'rgba(0,219,233,0.3)',
    borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center',
    marginBottom: scale(24), overflow: 'hidden',
  },
  uploadIconContainer: { marginBottom: scale(10) },
  uploadTitle: { color: '#00f0ff', fontSize: moderateScale(15), fontWeight: 'bold' },
  uploadSubtitle: { color: '#849495', fontSize: moderateScale(11), marginTop: scale(6) },

  // ── Preview ──
  previewContainer: {
    height: scale(240), borderRadius: scale(20), overflow: 'hidden', backgroundColor: '#1d2023',
    marginBottom: scale(24), position: 'relative', borderWidth: 1, borderColor: '#272a2e',
  },
  previewImageAfter: { width: '100%', height: '100%', resizeMode: 'cover' },
  previewHalf: {
    position: 'absolute', top: 0, left: 0, bottom: 0, width: '50%',
    overflow: 'hidden', borderRightWidth: 2, borderRightColor: '#00f0ff',
  },
  previewImageBefore: { height: '100%', resizeMode: 'cover' },
  loadingOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  loadingText: { color: '#00f0ff', fontWeight: 'bold', marginTop: scale(10), fontSize: moderateScale(14), zIndex: 11 },
  badgeLeft: { position: 'absolute', top: scale(12), left: scale(12), paddingHorizontal: scale(12), paddingVertical: scale(6), borderRadius: scale(8), backgroundColor: 'rgba(0,0,0,0.6)' },
  badgeRight: { position: 'absolute', top: scale(12), right: scale(12), paddingHorizontal: scale(12), paddingVertical: scale(6), borderRadius: scale(8), backgroundColor: 'rgba(255,255,255,0.7)' },
  badgeText: { color: '#fff', fontSize: moderateScale(10), fontWeight: '800' },
  badgeTextDark: { color: '#111', fontSize: moderateScale(10), fontWeight: '800' },

  // ── Preview alt buton grubu ──
  previewButtons: {
    position: 'absolute', bottom: scale(12), right: scale(12),
    flexDirection: 'row', gap: scale(8), alignItems: 'center',
  },
  previewBtn: {
    backgroundColor: 'rgba(0,0,0,0.6)', padding: scale(8), borderRadius: scale(20),
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  downloadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: scale(4),
    paddingHorizontal: scale(12), borderRadius: scale(20),
    backgroundColor: 'rgba(0,240,255,0.2)', borderColor: 'rgba(0,240,255,0.5)',
  },
  downloadBtnText: { color: '#00f0ff', fontSize: moderateScale(11), fontWeight: '700' },

  sliderCenter: {
    position: 'absolute', top: '50%', left: '50%', width: scale(36), height: scale(36),
    backgroundColor: '#111417', borderRadius: scale(18), borderWidth: 2, borderColor: '#00f0ff',
    alignItems: 'center', justifyContent: 'center',
    transform: [{ translateX: -scale(18) }, { translateY: -scale(18) }],
  },

  // ── Özel Kartlar ──
  specialToolsRow: { flexDirection: 'column', gap: scale(12), marginBottom: scale(24) },
  specialCard: {
    width: '100%', padding: scale(18), borderRadius: scale(16), overflow: 'hidden',
    borderWidth: 1, justifyContent: 'center',
  },
  nightCard: { borderColor: 'rgba(114,19,255,0.4)', backgroundColor: '#13101c' },
  dayCard:   { borderColor: 'rgba(255,165,0,0.4)', backgroundColor: '#1c160e' },
  specialCardText:    { color: '#e9ddff', fontSize: moderateScale(16), fontWeight: 'bold' },
  specialCardTextDay: { color: '#ffd485', fontSize: moderateScale(16), fontWeight: 'bold' },
  specialCardSub: { color: 'rgba(255,255,255,0.6)', fontSize: moderateScale(12), marginTop: scale(4), marginLeft: scale(36) },

  // ── Kategori ──
  categoryList: { marginBottom: scale(20) },
  categoryListContent: { paddingHorizontal: SIDE_PAD },
  categoryBtn: {
    paddingHorizontal: scale(16), paddingVertical: scale(10), borderRadius: scale(12),
    marginRight: scale(8), borderWidth: 1, borderColor: '#323538', justifyContent: 'center',
  },
  categoryBtnActive: { borderColor: '#00f0ff' },
  categoryText:       { color: '#b9cacb', fontSize: moderateScale(12), fontWeight: '600' },
  categoryTextActive: { color: '#00f0ff', fontWeight: 'bold' },

  // ── Araç kartları ──
  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING },
  toolCard: {
    height: scale(90), padding: scale(10), borderRadius: scale(16), backgroundColor: '#191c1f',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'transparent', overflow: 'hidden',
  },
  toolCardSelected: {
    borderColor: '#00f0ff', backgroundColor: '#161c20', elevation: 10,
    shadowColor: '#00f0ff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.3, shadowRadius: 5,
  },
  toolCardTitle:         { color: '#b9cacb', fontSize: moderateScale(10), textAlign: 'center', marginTop: scale(8), fontWeight: '500' },
  toolCardTitleSelected: { color: '#00f0ff', fontWeight: 'bold' },
  paramBadge: {
    position: 'absolute', top: scale(6), right: scale(6), width: scale(14), height: scale(14), borderRadius: scale(7),
    backgroundColor: 'rgba(0,240,255,0.15)', borderWidth: 1, borderColor: 'rgba(0,240,255,0.4)',
    alignItems: 'center', justifyContent: 'center',
  },


  // ── Parametre Modal ──
  modalBackdrop: {
    flex: 1, justifyContent: 'flex-end',
  },
  imageModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    paddingHorizontal: SIDE_PAD,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + scale(16) : scale(48),
    paddingBottom: scale(26),
  },
  imageModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(12),
    marginBottom: scale(12),
  },
  imageModalTitle: {
    color: '#ffffff',
    fontSize: moderateScale(16),
    fontWeight: '900',
    flex: 1,
  },
  imageModalClose: {
    width: scale(40),
    height: scale(40),
    borderRadius: scale(20),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  imageModalImage: {
    flex: 1,
    width: '100%',
    borderRadius: scale(14),
    backgroundColor: '#050608',
  },
  modalCard: {
    backgroundColor: '#18191d', borderTopLeftRadius: scale(28), borderTopRightRadius: scale(28),
    paddingHorizontal: scale(24), paddingTop: scale(20), paddingBottom: scale(36),
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
    shadowColor: '#000', shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.6, shadowRadius: 20,
  },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', gap: scale(12), marginBottom: scale(16),
  },
  modalIconBg: {
    width: scale(46), height: scale(46), borderRadius: scale(14), alignItems: 'center', justifyContent: 'center',
  },
  modalTitle: { color: '#fff', fontSize: moderateScale(16), fontWeight: '800', flex: 1 },
  modalClose: { padding: scale(4) },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginBottom: scale(20) },

  fieldGroup: { marginBottom: scale(18) },
  fieldLabel: { color: '#8899a6', fontSize: moderateScale(11), fontWeight: '600', marginBottom: scale(8), textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldInput: {
    backgroundColor: '#0e0f12', borderRadius: scale(14), paddingHorizontal: scale(16), paddingVertical: scale(14),
    color: '#fff', fontSize: moderateScale(14), borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    fontWeight: '500',
  },
  fieldHint: { color: '#4a5568', fontSize: moderateScale(10), marginTop: scale(6), lineHeight: scale(16) },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: scale(9) },
  choiceCard: {
    width: '48%', minHeight: scale(76), borderRadius: scale(14),
    backgroundColor: '#0e0f12', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center', justifyContent: 'center', padding: scale(10), gap: scale(7),
  },
  choiceText: { color: '#b9cacb', fontSize: moderateScale(12), fontWeight: '900', textAlign: 'center' },
  thresholdModeRow: { flexDirection: 'row', gap: scale(9), marginBottom: scale(14) },
  thresholdModeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: scale(6), paddingVertical: scale(11), borderRadius: scale(13),
    backgroundColor: '#0e0f12', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  thresholdModeText: { color: '#b9cacb', fontSize: moderateScale(11), fontWeight: '900' },
  thresholdTrack: {
    height: scale(40), justifyContent: 'center', marginTop: scale(2), marginBottom: scale(4),
  },
  thresholdGradient: {
    position: 'absolute', left: 0, right: 0, top: '50%', height: scale(10), marginTop: -scale(5),
    borderRadius: scale(5), borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  thresholdThumb: {
    position: 'absolute', top: '50%', width: scale(42), height: scale(30), marginTop: -scale(15),
    marginLeft: -scale(21), borderRadius: scale(15), backgroundColor: '#18191d', borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  thresholdThumbText: { color: '#fff', fontSize: moderateScale(10), fontWeight: '900' },
  thresholdScaleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  thresholdScaleText: { color: '#5f6d72', fontSize: moderateScale(10), fontWeight: '800' },
  autoThresholdPanel: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scale(7),
    minHeight: scale(60), borderRadius: scale(14), backgroundColor: '#0e0f12',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  autoThresholdText: { color: '#d5dde0', fontSize: moderateScale(12), fontWeight: '900' },
  cropFieldGroup: { marginBottom: scale(18) },
  cropHeaderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: scale(10), marginBottom: scale(10),
  },
  cropResetBtn: {
    flexDirection: 'row', alignItems: 'center', gap: scale(5),
    paddingHorizontal: scale(10), paddingVertical: scale(7), borderRadius: scale(11),
    backgroundColor: 'rgba(16,185,129,0.12)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.26)',
  },
  cropResetText: { color: '#d7fff0', fontSize: moderateScale(10), fontWeight: '900' },
  cropStageShell: {
    alignItems: 'center', justifyContent: 'center', paddingVertical: scale(10),
    borderRadius: scale(16), backgroundColor: '#0e0f12',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', overflow: 'hidden',
  },
  cropStage: {
    position: 'relative', overflow: 'hidden', backgroundColor: '#050608',
    borderRadius: scale(12), borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  cropImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  cropDimmer: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)' },
  cropBox: {
    position: 'absolute', borderWidth: 2, borderColor: '#10b981',
    backgroundColor: 'rgba(16,185,129,0.08)',
  },
  cropGridLineVertical: {
    position: 'absolute', top: 0, bottom: 0, width: 1,
    backgroundColor: 'rgba(255,255,255,0.36)',
  },
  cropGridLineHorizontal: {
    position: 'absolute', left: 0, right: 0, height: 1,
    backgroundColor: 'rgba(255,255,255,0.36)',
  },
  cropHandle: {
    position: 'absolute', width: scale(18), height: scale(18), borderRadius: scale(9),
    backgroundColor: '#10b981', borderWidth: 2, borderColor: '#eafff7',
  },
  cropHandleTopLeft: { left: -scale(9), top: -scale(9) },
  cropHandleTopRight: { right: -scale(9), top: -scale(9) },
  cropHandleBottomLeft: { left: -scale(9), bottom: -scale(9) },
  cropHandleBottomRight: { right: -scale(9), bottom: -scale(9) },
  cropMetaRow: { marginTop: scale(10) },
  cropMetaPill: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: scale(5),
    paddingHorizontal: scale(10), paddingVertical: scale(7), borderRadius: scale(11),
    backgroundColor: 'rgba(16,185,129,0.12)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.24)',
  },
  cropMetaText: { color: '#d7fff0', fontSize: moderateScale(11), fontWeight: '900' },
  zoomControlHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: scale(10), marginBottom: scale(10),
  },
  zoomValuePill: {
    flexDirection: 'row', alignItems: 'center', gap: scale(5),
    paddingHorizontal: scale(9), paddingVertical: scale(6),
    borderRadius: scale(12), backgroundColor: '#0e0f12', borderWidth: 1,
  },
  zoomModeText: { color: '#b9cacb', fontSize: moderateScale(10), fontWeight: '800' },
  zoomValueText: { fontSize: moderateScale(12), fontWeight: '900' },
  zoomTrack: {
    height: scale(38), justifyContent: 'center', marginTop: scale(2), marginBottom: scale(2),
  },
  zoomTrackRail: {
    position: 'absolute', left: 0, right: 0, top: '50%', height: scale(8), marginTop: -scale(4),
    borderRadius: scale(4), backgroundColor: '#0e0f12', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  zoomTrackFill: {
    position: 'absolute', left: 0, top: '50%', height: scale(8), marginTop: -scale(4),
    borderRadius: scale(4),
  },
  zoomNeutralMarker: {
    position: 'absolute', top: scale(7), width: 2, height: scale(24),
    marginLeft: -1, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.45)',
  },
  zoomThumb: {
    position: 'absolute', top: '50%', width: scale(40), height: scale(30), marginTop: -scale(15),
    marginLeft: -scale(20), borderRadius: scale(15), backgroundColor: '#18191d', borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 8,
  },
  zoomThumbText: { color: '#ffffff', fontSize: moderateScale(10), fontWeight: '900' },
  zoomScaleLabels: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: scale(10),
  },
  zoomScaleLabel: { color: '#5f6d72', fontSize: moderateScale(10), fontWeight: '800' },
  zoomPresetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: scale(8), marginTop: scale(2) },
  zoomPresetBtn: {
    minWidth: scale(48), flexGrow: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: scale(10), paddingVertical: scale(9), borderRadius: scale(12),
    backgroundColor: '#0e0f12', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  zoomPresetText: { color: '#b9cacb', fontSize: moderateScale(11), fontWeight: '900' },
  secondImageGroup: { marginBottom: scale(18) },
  secondImagePicker: {
    height: scale(108), borderRadius: scale(14), overflow: 'hidden',
    borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(16,185,129,0.55)',
    backgroundColor: '#0e0f12', alignItems: 'center', justifyContent: 'center',
  },
  secondImagePreview: { width: '100%', height: '100%', resizeMode: 'cover' },
  secondImageOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center', justifyContent: 'center', gap: scale(5),
  },
  secondImageText: { color: '#fff', fontSize: moderateScale(12), fontWeight: '800' },
  secondImageEmptyText: {
    color: '#d7fff0', fontSize: moderateScale(12), fontWeight: '700',
    marginTop: scale(8), textAlign: 'center',
  },

  applyBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: scale(8), paddingVertical: scale(16), borderRadius: scale(18), marginTop: scale(8),
  },
  applyBtnText: { color: '#fff', fontSize: moderateScale(14), fontWeight: '800' },

  // ── Sub-options Modal ──
  subOptionBtn: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: scale(14), paddingHorizontal: scale(4),
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  subOptionIcon: {
    width: scale(42), height: scale(42), borderRadius: scale(12), alignItems: 'center', justifyContent: 'center', marginRight: scale(14),
  },
  subOptionText: { color: '#e0e0e0', fontSize: moderateScale(14), fontWeight: '600', flex: 1 },

  // ── Histogram Modal ──
  histNote: {
    color: '#d5dde0', fontSize: moderateScale(11), lineHeight: scale(17),
    marginBottom: scale(14), padding: scale(10), borderRadius: scale(10),
    backgroundColor: 'rgba(245,158,11,0.1)', borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.2)',
  },
  histSection: { marginBottom: scale(16) },
  histLabel: { color: '#8899a6', fontSize: moderateScale(11), fontWeight: '700', marginBottom: scale(8), textTransform: 'uppercase', letterSpacing: 0.5 },
  histImage: { width: '100%', height: scale(160), borderRadius: scale(12), backgroundColor: '#1a1a2e' },
});
