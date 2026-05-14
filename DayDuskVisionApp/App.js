import React, { useState, useRef } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity,
  Image, SafeAreaView, Dimensions, StatusBar, Platform,
  ActivityIndicator, Modal, TextInput, Alert, FlatList
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';

const { width } = Dimensions.get('window');
const CONTENT_WIDTH = width - 40;
const API_URL = 'http://172.20.10.8:5000/process';

// ─────────────────────────────────────────────
// ARAÇLAR: Kategorilere göre düzenlenmiş
// ─────────────────────────────────────────────
const TOOL_GROUPS = [
  {
    title: '🎨 Renk Uzayı',
    color: '#b44dff',
    tools: [
      { id: 'hsv',    name: 'HSV Dönüşümü',      icon: 'palette',       action: 'HSV Dönüşümü' },
      { id: 'ycbcr',  name: 'YCbCr Dönüşümü',    icon: 'color-lens',    action: 'YCbCr Dönüşümü' },
      { id: 'hkan',   name: 'H Kanalı',           icon: 'gradient',      action: 'Yalnızca H Kanalı' },
      { id: 'skan',   name: 'S Kanalı',           icon: 'water-drop',    action: 'Yalnızca S Kanalı' },
      { id: 'vkan',   name: 'V Kanalı',           icon: 'brightness-6',  action: 'Yalnızca V Kanalı' },
    ]
  },
  {
    title: '📊 Histogram',
    color: '#00dbe9',
    tools: [
      { id: 'hist',   name: 'Histogram Göster',   icon: 'bar-chart',     action: 'Histogram Göster' },
      { id: 'histg',  name: 'Histogram Germe',    icon: 'open-in-full',  action: 'Histogram Germe' },
    ]
  },
  {
    title: '➕ Aritmetik',
    color: '#ffd485',
    tools: [
      { id: 'topla',  name: 'Görüntü Toplama',    icon: 'add-circle',    action: 'Görüntü Toplama' },
      { id: 'bol',    name: 'Görüntü Bölme',      icon: 'remove-circle', action: 'Görüntü Bölme' },
    ]
  },
  {
    title: '🔆 Kontrast & Filtreler',
    color: '#ff7c5c',
    tools: [
      { id: 'kontr',  name: 'Kontrast Artırma',   icon: 'tune',          action: 'Kontrast Artırma',
        params: [{key:'alfa', label:'Alfa (1-3)', default:'1.5'}, {key:'beta', label:'Beta (0-50)', default:'10'}] },
      { id: 'mean',   name: 'Mean Konvolüsyon',   icon: 'blur-circular', action: 'Mean Konvolüsyon',
        params: [{key:'pencere', label:'Pencere (3/5/7)', default:'5'}] },
      { id: 'unsh',   name: 'Unsharp Filtre',     icon: 'hdr-strong',    action: 'Unsharp Filtre',
        params: [{key:'kuvvet', label:'Kuvvet (0.5-3)', default:'1.5'}] },
    ]
  },
  {
    title: '⬛ Eşikleme',
    color: '#c8ff72',
    tools: [
      { id: 'esik',   name: 'Tek Eşikleme',       icon: 'tonality',      action: 'Tek Eşikleme',
        params: [{key:'esik', label:'Eşik (0-255, boş=Otsu)', default:''}] },
    ]
  },
  {
    title: '🔍 Kenar Bulma',
    color: '#ff4d6d',
    tools: [
      { id: 'prew',   name: 'Prewitt Kenar',      icon: 'polyline',      action: 'Prewitt Kenar' },
    ]
  },
  {
    title: '🌧️ Gürültü',
    color: '#849495',
    tools: [
      { id: 'sp',     name: 'Salt & Pepper',      icon: 'grain',         action: 'Salt Pepper Gürültü',
        params: [{key:'oran', label:'Oran (0.01-0.3)', default:'0.05'}] },
      { id: 'meanf',  name: 'Mean Temizleme',     icon: 'blur-on',       action: 'Mean Filtre (Gürültü)',
        params: [{key:'oran', label:'Gürültü Oranı', default:'0.05'}, {key:'pencere', label:'Pencere (3/5)', default:'3'}] },
      { id: 'medf',   name: 'Median Temizleme',   icon: 'filter-center-focus', action: 'Median Filtre (Gürültü)',
        params: [{key:'oran', label:'Gürültü Oranı', default:'0.05'}, {key:'pencere', label:'Pencere (3/5)', default:'3'}] },
    ]
  },
  {
    title: '🧱 Morfoloji',
    color: '#4db8ff',
    tools: [
      { id: 'genl',   name: 'Genişleme',          icon: 'zoom-out-map',  action: 'Morfolojik Genişleme',
        params: [{key:'esik', label:'Eşik (0-255)', default:'127'}, {key:'boyut', label:'Yapı El. Boyutu', default:'3'}] },
      { id: 'asin',   name: 'Aşınma',             icon: 'zoom-in-map',   action: 'Morfolojik Aşınma',
        params: [{key:'esik', label:'Eşik (0-255)', default:'127'}, {key:'boyut', label:'Yapı El. Boyutu', default:'3'}] },
      { id: 'acma',   name: 'Açma',               icon: 'open-in-new',   action: 'Morfolojik Açma',
        params: [{key:'esik', label:'Eşik (0-255)', default:'127'}, {key:'boyut', label:'Yapı El. Boyutu', default:'3'}] },
      { id: 'kap',    name: 'Kapama',             icon: 'close-fullscreen', action: 'Morfolojik Kapama',
        params: [{key:'esik', label:'Eşik (0-255)', default:'127'}, {key:'boyut', label:'Yapı El. Boyutu', default:'3'}] },
    ]
  },
  {
    title: '⚙️ Diğer',
    color: '#e9ddff',
    tools: [
      { id: 'gri',    name: 'Gri Tonlama',        icon: 'contrast',      action: 'Gri Dönüşüm' },
      { id: 'bin',    name: 'Binary',             icon: 'circle',        action: 'Binary Dönüşüm' },
    ]
  },
];

const ALL_TOOLS = TOOL_GROUPS.flatMap(g => g.tools);

// ─────────────────────────────────────────────
// ANA BILEŞEN
// ─────────────────────────────────────────────
export default function App() {
  const [image, setImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [activeTool, setActiveTool] = useState(null);
  const [loading, setLoading] = useState(false);
  const [histData, setHistData] = useState(null); // { gray, rgb }
  const [histModal, setHistModal] = useState(false);
  const [paramModal, setParamModal] = useState(false);
  const [pendingTool, setPendingTool] = useState(null);
  const [paramValues, setParamValues] = useState({});
  const [infoText, setInfoText] = useState('');
  const [activeGroup, setActiveGroup] = useState(TOOL_GROUPS[0].title);

  // ──────────────────────────
  // Görüntü seç
  // ──────────────────────────
  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.85,
    });
    if (!result.canceled) {
      setImage(result.assets[0].uri);
      setProcessedImage(null);
      setHistData(null);
      setInfoText('');
      setActiveTool(null);
    }
  };

  // ──────────────────────────
  // Araç seçildiğinde
  // ──────────────────────────
  const handleToolPress = (tool) => {
    if (!image) {
      Alert.alert('Görüntü Gerekli', 'Lütfen önce bir görüntü seçin.');
      return;
    }
    if (tool.params && tool.params.length > 0) {
      // Parametre modalını aç
      const defaults = {};
      tool.params.forEach(p => { defaults[p.key] = p.default; });
      setParamValues(defaults);
      setPendingTool(tool);
      setParamModal(true);
    } else {
      runTool(tool, {});
    }
  };

  // ──────────────────────────
  // İşlemi çalıştır
  // ──────────────────────────
  const runTool = async (tool, params) => {
    setActiveTool(tool.name);
    setLoading(true);
    setHistData(null);
    setInfoText('');

    try {
      const formData = new FormData();
      formData.append('action', tool.action);
      formData.append('image', {
        uri: image,
        name: 'image.jpg',
        type: 'image/jpeg',
      });
      // Parametreleri ekle
      Object.entries(params).forEach(([k, v]) => {
        if (v !== '') formData.append(k, v);
      });

      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const data = await response.json();

      if (data.success) {
        if (data.type === 'histogram') {
          setHistData({ gray: data.histogram_gray, rgb: data.histogram_rgb });
          setProcessedImage(data.original_image);
          setHistModal(true);
        } else {
          setProcessedImage(data.processed_image);
          if (data.histogram_before) {
            setHistData({ before: data.histogram_before, after: data.histogram_after });
          }
          if (data.esik_degeri !== undefined) {
            setInfoText(`Uygulanan Otsu Eşiği: ${data.esik_degeri}`);
          }
        }
      } else {
        Alert.alert('Hata', data.error || 'Bilinmeyen hata');
      }
    } catch (err) {
      Alert.alert('Bağlantı Hatası', `Sunucuya bağlanılamadı.\n${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ──────────────────────────
  // Render: Grup sekmeleri
  // ──────────────────────────
  const activeGroupData = TOOL_GROUPS.find(g => g.title === activeGroup);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0c0f" />

      {/* HEADER */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <MaterialIcons name="auto-fix-high" size={22} color="#00f0ff" style={{ marginRight: 8 }} />
          <Text style={styles.headerTitle}>DAYDUSK VISION</Text>
        </View>
        <TouchableOpacity style={styles.profileAvatar} onPress={pickImage}>
          <MaterialIcons name="add-photo-alternate" size={20} color="#00f0ff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* GÖRÜNTÜ YÜKLEME */}
        <TouchableOpacity style={styles.uploadArea} onPress={pickImage} activeOpacity={0.8}>
          {image ? (
            <Image source={{ uri: image }} style={styles.uploadPreview} />
          ) : (
            <>
              <View style={styles.uploadIconContainer}>
                <MaterialIcons name="cloud-upload" size={36} color="#00dbe9" />
              </View>
              <Text style={styles.uploadTitle}>Görüntü Yükle</Text>
              <Text style={styles.uploadSubtitle}>Galeriden seçmek için dokunun</Text>
            </>
          )}
        </TouchableOpacity>

        {/* ÖNCESİ / SONRASI */}
        <View style={styles.previewContainer}>
          {/* SONRASI (sağ) */}
          <Image
            source={{ uri: processedImage || image || 'https://images.unsplash.com/photo-1506744626753-1fa28f6f5ddc?q=80&w=800' }}
            style={styles.previewImageAfter}
          />
          {/* ÖNCESİ (sol yarı) */}
          <View style={styles.previewHalf}>
            <Image
              source={{ uri: image || 'https://images.unsplash.com/photo-1506744626753-1fa28f6f5ddc?q=80&w=800' }}
              style={[styles.previewImageBefore, { width: CONTENT_WIDTH }]}
            />
          </View>

          <BlurView intensity={80} tint="dark" style={styles.badgeLeft}>
            <Text style={styles.badgeText}>Önce</Text>
          </BlurView>
          <BlurView intensity={80} tint="light" style={styles.badgeRight}>
            <Text style={styles.badgeTextDark}>Sonra</Text>
          </BlurView>

          <View style={styles.sliderCenter}>
            <MaterialIcons name="swap-horiz" size={20} color="#00f0ff" />
          </View>

          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#00f0ff" />
              <Text style={styles.loadingText}>İşleniyor…</Text>
            </View>
          )}

          {activeTool && !loading && (
            <View style={styles.activeToolBadge}>
              <View style={styles.pulseDot} />
              <Text style={styles.activeToolText}>{activeTool}</Text>
            </View>
          )}
        </View>

        {/* BİLGİ METNİ (Otsu eşiği vb.) */}
        {infoText !== '' && (
          <View style={styles.infoBanner}>
            <MaterialIcons name="info-outline" size={16} color="#c8ff72" />
            <Text style={styles.infoText}>{infoText}</Text>
          </View>
        )}

        {/* HİSTOGRAM ÖNCE/SONRA (Germe) */}
        {histData && histData.before && (
          <View style={styles.histRow}>
            <View style={styles.histCard}>
              <Text style={styles.histLabel}>Önce</Text>
              <Image source={{ uri: histData.before }} style={styles.histImg} />
            </View>
            <View style={styles.histCard}>
              <Text style={styles.histLabel}>Sonra</Text>
              <Image source={{ uri: histData.after }} style={styles.histImg} />
            </View>
          </View>
        )}

        {/* KATEGORİ SEKMELERİ */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.groupTabs}>
          {TOOL_GROUPS.map((grp) => {
            const isActive = grp.title === activeGroup;
            return (
              <TouchableOpacity key={grp.title} onPress={() => setActiveGroup(grp.title)} style={styles.groupTabWrap}>
                <View style={[styles.groupTab, isActive && { borderColor: grp.color, backgroundColor: `${grp.color}18` }]}>
                  <Text style={[styles.groupTabText, isActive && { color: grp.color }]}>{grp.title}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ARAÇLAR GRID */}
        {activeGroupData && (
          <View style={styles.toolsGrid}>
            {activeGroupData.tools.map((tool) => {
              const isSel = activeTool === tool.name;
              return (
                <TouchableOpacity
                  key={tool.id}
                  style={[styles.toolCard, isSel && styles.toolCardSelected]}
                  onPress={() => handleToolPress(tool)}
                  activeOpacity={0.75}
                >
                  {isSel && (
                    <LinearGradient
                      colors={[`${activeGroupData.color}22`, 'transparent']}
                      style={StyleSheet.absoluteFillObject}
                    />
                  )}
                  <MaterialIcons
                    name={tool.icon}
                    size={28}
                    color={isSel ? activeGroupData.color : '#b9cacb'}
                  />
                  <Text style={[styles.toolCardTitle, isSel && { color: activeGroupData.color }]}>
                    {tool.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* PARAMETRE MODAL */}
      <Modal visible={paramModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{pendingTool?.name}</Text>
            <Text style={styles.modalSubtitle}>İşlem parametrelerini girin</Text>

            {pendingTool?.params?.map((p) => (
              <View key={p.key} style={styles.inputRow}>
                <Text style={styles.inputLabel}>{p.label}</Text>
                <TextInput
                  style={styles.inputField}
                  value={paramValues[p.key]}
                  onChangeText={(v) => setParamValues(prev => ({ ...prev, [p.key]: v }))}
                  placeholder={p.default || ''}
                  placeholderTextColor="#4a5568"
                  keyboardType="decimal-pad"
                />
              </View>
            ))}

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => setParamModal(false)}
              >
                <Text style={styles.modalBtnText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnOk]}
                onPress={() => {
                  setParamModal(false);
                  runTool(pendingTool, paramValues);
                }}
              >
                <LinearGradient colors={['#00dbe9', '#00f0a0']} style={styles.modalBtnGrad}>
                  <Text style={[styles.modalBtnText, { color: '#0a0c0f', fontWeight: 'bold' }]}>Uygula</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* HİSTOGRAM MODAL */}
      <Modal visible={histModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { paddingBottom: 20 }]}>
            <Text style={styles.modalTitle}>📊 Histogram Görünümü</Text>
            {histData?.gray && (
              <>
                <Text style={styles.histModalLabel}>Gri Tonlama Histogramı</Text>
                <Image source={{ uri: histData.gray }} style={styles.histModalImg} resizeMode="contain" />
              </>
            )}
            {histData?.rgb && (
              <>
                <Text style={styles.histModalLabel}>RGB Histogramı</Text>
                <Image source={{ uri: histData.rgb }} style={styles.histModalImg} resizeMode="contain" />
              </>
            )}
            <TouchableOpacity
              style={[styles.modalBtn, styles.modalBtnOk, { marginTop: 16, alignSelf: 'center' }]}
              onPress={() => setHistModal(false)}
            >
              <LinearGradient colors={['#00dbe9', '#00f0a0']} style={styles.modalBtnGrad}>
                <Text style={[styles.modalBtnText, { color: '#0a0c0f', fontWeight: 'bold' }]}>Kapat</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────
// STİLLER
// ─────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0c0f' },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: Platform.OS === 'android' ? 40 : 16,
    backgroundColor: 'rgba(10,12,15,0.95)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,219,233,0.08)',
  },
  headerTitle: { color: '#dbfcff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  profileAvatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#1a1d22',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(0,240,255,0.2)',
  },

  scrollContent: { paddingHorizontal: 20, paddingTop: 16 },

  uploadArea: {
    height: 160, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(59,73,75,0.4)',
    borderStyle: 'dashed', backgroundColor: '#0d1014',
    alignItems: 'center', justifyContent: 'center', marginBottom: 16, overflow: 'hidden',
  },
  uploadPreview: { width: '100%', height: '100%', resizeMode: 'cover' },
  uploadIconContainer: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: '#1a1d22',
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  uploadTitle: { color: '#00f0ff', fontSize: 16, fontWeight: 'bold' },
  uploadSubtitle: { color: '#849495', fontSize: 12, marginTop: 4 },

  previewContainer: {
    height: 220, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1a1d22',
    marginBottom: 16, position: 'relative',
  },
  previewImageAfter: { width: '100%', height: '100%', resizeMode: 'cover' },
  previewHalf: {
    position: 'absolute', top: 0, left: 0, bottom: 0, width: '50%',
    overflow: 'hidden', borderRightWidth: 2, borderRightColor: '#00f0ff',
  },
  previewImageBefore: { height: '100%', resizeMode: 'cover' },

  badgeLeft: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  badgeRight: { position: 'absolute', top: 10, right: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  badgeTextDark: { color: '#0d0d0d', fontSize: 10, fontWeight: 'bold' },

  sliderCenter: {
    position: 'absolute', top: '50%', left: '50%', width: 32, height: 32,
    backgroundColor: '#1d2023', borderRadius: 16, borderWidth: 2, borderColor: '#00f0ff',
    alignItems: 'center', justifyContent: 'center',
    transform: [{ translateX: -16 }, { translateY: -16 }],
  },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,12,15,0.75)',
    alignItems: 'center', justifyContent: 'center',
  },
  loadingText: { color: '#00f0ff', marginTop: 10, fontWeight: '600' },

  activeToolBadge: {
    position: 'absolute', bottom: 12, alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 20, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,240,255,0.3)',
  },
  pulseDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#00f0ff', marginRight: 7 },
  activeToolText: { color: '#00f0ff', fontSize: 11, fontWeight: '600' },

  infoBanner: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(200,255,114,0.08)',
    borderRadius: 10, padding: 10, marginBottom: 12,
    borderWidth: 1, borderColor: 'rgba(200,255,114,0.2)',
  },
  infoText: { color: '#c8ff72', marginLeft: 8, fontSize: 13 },

  histRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  histCard: {
    flex: 1, backgroundColor: '#111418', borderRadius: 12,
    overflow: 'hidden', padding: 6,
    borderWidth: 1, borderColor: 'rgba(0,219,233,0.1)',
  },
  histLabel: { color: '#849495', fontSize: 10, textAlign: 'center', marginBottom: 4 },
  histImg: { width: '100%', height: 80, resizeMode: 'contain' },

  groupTabs: { marginBottom: 14 },
  groupTabWrap: { marginRight: 8 },
  groupTab: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: 'rgba(100,100,100,0.2)',
    backgroundColor: '#111418',
  },
  groupTabText: { color: '#849495', fontSize: 12, fontWeight: '600' },

  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  toolCard: {
    width: (CONTENT_WIDTH - 20) / 3,
    minHeight: 90, padding: 10, borderRadius: 14,
    backgroundColor: '#111418', alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden', borderWidth: 1, borderColor: 'transparent',
  },
  toolCardSelected: {
    backgroundColor: '#1a1d22', borderColor: 'rgba(0,219,233,0.25)',
  },
  toolCardTitle: { color: '#b9cacb', fontSize: 10, textAlign: 'center', marginTop: 7, fontWeight: '500' },

  // Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center',
  },
  modalBox: {
    width: width - 48, backgroundColor: '#131619', borderRadius: 20,
    padding: 24, borderWidth: 1, borderColor: 'rgba(0,219,233,0.15)',
  },
  modalTitle: { color: '#dbfcff', fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  modalSubtitle: { color: '#849495', fontSize: 13, marginBottom: 20 },

  inputRow: { marginBottom: 14 },
  inputLabel: { color: '#b9cacb', fontSize: 13, marginBottom: 6 },
  inputField: {
    backgroundColor: '#0d1014', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
    color: '#dbfcff', fontSize: 14, borderWidth: 1, borderColor: 'rgba(0,219,233,0.15)',
  },

  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 24 },
  modalBtn: { flex: 1, borderRadius: 12, overflow: 'hidden' },
  modalBtnCancel: {
    backgroundColor: '#1a1d22', padding: 14, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(100,100,100,0.2)',
  },
  modalBtnOk: {},
  modalBtnGrad: { padding: 14, alignItems: 'center' },
  modalBtnText: { color: '#b9cacb', fontWeight: '600', fontSize: 15 },

  histModalLabel: { color: '#849495', fontSize: 12, marginTop: 12, marginBottom: 6, textAlign: 'center' },
  histModalImg: { width: '100%', height: 140, borderRadius: 10, backgroundColor: '#1a1a2e' },
});
