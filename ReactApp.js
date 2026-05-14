import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Image, SafeAreaView, Dimensions, StatusBar, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';

const { width } = Dimensions.get('window');
const CONTENT_WIDTH = width - 40;

const CATEGORIES = ["Temel", "Filtreler", "Renkler", "Morfoloji", "Matematik"];

const TOOLS = [
  { id: 1, name: "Gri Tonlama", icon: "contrast" },
  { id: 2, name: "Binary Dönüşüm", icon: "tonality" },
  { id: 3, name: "Renk Uzayı", icon: "palette" },
  { id: 4, name: "Ortalama (Mean)", icon: "blur-circular" },
  { id: 5, name: "Gürültü Ekle", icon: "grain" },
  { id: 6, name: "Gürültü Temizleme", icon: "blur-on" },
  { id: 7, name: "Keskinleştirme", icon: "hdr-strong" },
  { id: 8, name: "Morfolojik", icon: "architecture" },
  { id: 9, name: "Döndür", icon: "rotate-right" },
  { id: 10, name: "Kırp", icon: "crop" },
  { id: 11, name: "Yakınlaştır", icon: "zoom-in" },
  { id: 12, name: "Histogram", icon: "bar-chart" },
  { id: 13, name: "Ekle/Böl", icon: "layers" },
  { id: 14, name: "Kontrast", icon: "tune" },
  { id: 15, name: "Kenar Belirleme", icon: "polyline" },
];

export default function App() {
  const [activeCategory, setActiveCategory] = useState("Temel");
  const [activeTool, setActiveTool] = useState(null);
  const [image, setImage] = useState(null);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const handleToolPress = (toolName) => {
    setActiveTool(toolName);
    console.log(`${toolName} işlemi seçildi.`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#111417" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity>
          <MaterialIcons name="menu" size={28} color="#dbfcff" style={{ opacity: 0.6 }} />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <MaterialIcons name="auto-fix-high" size={24} color="#00f0ff" style={{ marginRight: 8 }} />
            <Text style={styles.headerTitle}>DAYDUSK VISION</Text>
        </View>
        <View style={styles.profileAvatar}>
          <MaterialIcons name="person" size={20} color="#00f0ff" />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Yükleme Alanı */}
        <TouchableOpacity style={styles.uploadArea} onPress={pickImage} activeOpacity={0.8}>
          <View style={styles.uploadIconContainer}>
             <MaterialIcons name="cloud-upload" size={36} color="#00dbe9" />
          </View>
          <Text style={styles.uploadTitle}>Görüntü Yükle</Text>
          <Text style={styles.uploadSubtitle}>Galeriden seçmek için dokunun</Text>
        </TouchableOpacity>

        {/* Before / After Önizleme */}
        <View style={styles.previewContainer}>
          <Image 
             source={{ uri: image || 'https://images.unsplash.com/photo-1506744626753-1fa28f6f5ddc?q=80&w=1470&auto=format&fit=crop' }} 
             style={styles.previewImageAfter} 
          />
          <View style={styles.previewHalf}>
            <Image 
              source={{ uri: image || 'https://images.unsplash.com/photo-1506744626753-1fa28f6f5ddc?q=80&w=1470&auto=format&fit=crop&grayscale=true' }} 
              style={[styles.previewImageBefore, { width: CONTENT_WIDTH }]}
              blurRadius={image ? 0 : 5}
            />
          </View>

          <BlurView intensity={80} tint="dark" style={styles.badgeLeft}><Text style={styles.badgeText}>Öncesi</Text></BlurView>
          <BlurView intensity={80} tint="light" style={styles.badgeRight}><Text style={styles.badgeTextDark}>Sonrası</Text></BlurView>

          {activeTool && (
            <View style={styles.activeToolBadge}>
               <View style={styles.pulseDot} />
               <Text style={styles.activeToolText}>Uygulanan: {activeTool}</Text>
            </View>
          )}

          <View style={styles.sliderCenter}>
            <MaterialIcons name="swap-horiz" size={20} color="#00f0ff" />
          </View>
        </View>

        {/* Kategoriler */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryList}>
          {CATEGORIES.map((cat, idx) => {
            const isActive = activeCategory === cat;
            return (
              <TouchableOpacity key={idx} onPress={() => setActiveCategory(cat)}>
                <LinearGradient 
                  colors={isActive ? ['rgba(182,0,248,0.2)', 'rgba(182,0,248,0.05)'] : ['#272a2e', '#272a2e']}
                  style={[styles.categoryBtn, isActive && styles.categoryBtnActive]}
                >
                  <Text style={[styles.categoryText, isActive && styles.categoryTextActive]}>{cat}</Text>
                </LinearGradient>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Gece / Gündüz Özel Butonları */}
        <View style={styles.specialToolsRow}>
            <TouchableOpacity style={[styles.specialCard, styles.nightCard]} onPress={() => handleToolPress("Gece Dönüşümü")} activeOpacity={0.8}>
                <LinearGradient colors={['rgba(87, 0, 201, 0.3)', 'transparent']} style={StyleSheet.absoluteFillObject} />
                <MaterialIcons name="dark-mode" size={36} color="#e9ddff" />
                <Text style={styles.specialCardText}>Gece</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.specialCard, styles.dayCard]} onPress={() => handleToolPress("Gündüz Dönüşümü")} activeOpacity={0.8}>
                <LinearGradient colors={['rgba(255, 165, 0, 0.2)', 'transparent']} style={StyleSheet.absoluteFillObject} />
                <MaterialIcons name="light-mode" size={36} color="#ffd485" />
                <Text style={styles.specialCardTextDay}>Gündüz</Text>
            </TouchableOpacity>
        </View>

        {/* İşlem Grid (Diğer Araçlar) */}
        <View style={styles.toolsGrid}>
          {TOOLS.map((tool) => {
             const isSel = activeTool === tool.name;
             return (
              <TouchableOpacity 
                key={tool.id} 
                style={[styles.toolCard, isSel && styles.toolCardSelected]}
                onPress={() => handleToolPress(tool.name)}
                activeOpacity={0.7}
              >
                {isSel && <LinearGradient colors={['rgba(0,219,233,0.1)','transparent']} style={StyleSheet.absoluteFillObject} />}
                <MaterialIcons name={tool.icon} size={30} color={isSel ? '#00f0ff' : '#b9cacb'} />
                <Text style={[styles.toolCardTitle, isSel && styles.toolCardTitleSelected]}>{tool.name}</Text>
              </TouchableOpacity>
             )
          })}
        </View>

      </ScrollView>

      {/* Alt Menü (Bottom Navigation) */}
      <BlurView intensity={60} tint="dark" style={styles.bottomNav}>
         <TouchableOpacity style={styles.navItemActive}>
            <MaterialIcons name="home" size={24} color="#00f0ff" />
            <Text style={styles.navTextActive}>ANA SAYFA</Text>
         </TouchableOpacity>
         <TouchableOpacity style={styles.navItem}>
            <MaterialIcons name="history" size={24} color="#849495" />
            <Text style={styles.navText}>GEÇMİŞ</Text>
         </TouchableOpacity>
         <TouchableOpacity style={styles.navItem}>
            <MaterialIcons name="settings" size={24} color="#849495" />
            <Text style={styles.navText}>AYARLAR</Text>
         </TouchableOpacity>
      </BlurView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111417' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: Platform.OS === 'android' ? 40 : 16, backgroundColor: 'rgba(17, 20, 23, 0.9)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,219,233,0.05)',
  },
  headerTitle: { color: '#dbfcff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  profileAvatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#272a2e',
    alignItems: 'center', justifyContent: 'center'
  },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120, paddingTop: 10 },
  
  uploadArea: {
    height: 180, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(59, 73, 75, 0.4)',
    borderStyle: 'dashed', backgroundColor: '#0b0e11',
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  uploadIconContainer: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: '#272a2e',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  uploadTitle: { color: '#00f0ff', fontSize: 18, fontWeight: 'bold' },
  uploadSubtitle: { color: '#849495', fontSize: 12, marginTop: 4 },

  previewContainer: {
    height: 250, borderRadius: 16, overflow: 'hidden', backgroundColor: '#272a2e',
    marginBottom: 20, position: 'relative'
  },
  previewImageAfter: { width: '100%', height: '100%', resizeMode: 'cover' },
  previewHalf: {
    position: 'absolute', top: 0, left: 0, bottom: 0, width: '50%',
    overflow: 'hidden', borderRightWidth: 2, borderRightColor: '#00f0ff'
  },
  previewImageBefore: { height: '100%', resizeMode: 'cover', opacity: 0.8 },
  
  badgeLeft: { position: 'absolute', top: 12, left: 12, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, overflow: 'hidden'},
  badgeRight: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, overflow: 'hidden'},
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  badgeTextDark: { color: '#0d0d0d', fontSize: 10, fontWeight: 'bold' },

  activeToolBadge: {
    position: 'absolute', bottom: 16, alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 16, paddingVertical: 6,
    borderRadius: 20, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,240,255,0.3)'
  },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00f0ff', marginRight: 8 },
  activeToolText: { color: '#00f0ff', fontSize: 12, fontWeight: '600' },

  sliderCenter: {
    position: 'absolute', top: '50%', left: '50%', width: 32, height: 32,
    backgroundColor: '#1d2023', borderRadius: 16, borderWidth: 2, borderColor: '#00f0ff',
    alignItems: 'center', justifyContent: 'center', transform: [{ translateX: -16 }, { translateY: -16 }]
  },

  categoryList: { marginBottom: 20, flexDirection: 'row' },
  categoryBtn: {
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20,
    marginRight: 10, borderWidth: 1, borderColor: 'transparent',
  },
  categoryBtnActive: { borderColor: 'rgba(182,0,248,0.5)' },
  categoryText: { color: '#b9cacb', fontSize: 14, fontWeight: '600' },
  categoryTextActive: { color: '#00f0ff' },

  specialToolsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  specialCard: {
    flex: 1, height: 100, borderRadius: 16, alignItems: 'center', justifyContent: 'center', 
    overflow: 'hidden', borderWidth: 1
  },
  nightCard: { borderColor: 'rgba(114, 19, 255, 0.4)', backgroundColor: '#161921' },
  dayCard: { borderColor: 'rgba(255, 165, 0, 0.4)', backgroundColor: '#211c11' },
  specialCardText: { color: '#e9ddff', fontSize: 16, fontWeight: 'bold', marginTop: 8 },
  specialCardTextDay: { color: '#ffd485', fontSize: 16, fontWeight: 'bold', marginTop: 8 },

  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  toolCard: {
    width: (CONTENT_WIDTH - 24) / 3, // Her satıra 3 adet (boşlukları hesaba katarak)
    height: 100, padding: 10, borderRadius: 16,
    backgroundColor: '#191c1f', alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden'
  },
  toolCardSelected: {
    backgroundColor: '#272a2e',
    borderColor: 'rgba(0,219,233,0.3)', borderWidth: 1
  },
  toolCardTitle: { color: '#b9cacb', fontSize: 11, textAlign: 'center', marginTop: 8, fontWeight: '500' },
  toolCardTitleSelected: { color: '#00f0ff', fontWeight: 'bold' },

  bottomNav: {
    position: 'absolute', bottom: 20, alignSelf: 'center', width: '85%',
    flexDirection: 'row', padding: 10, borderRadius: 30, justifyContent: 'space-around',
    overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)'
  },
  navItem: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  navItemActive: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, backgroundColor: 'rgba(0,240,255,0.1)', borderRadius: 20 },
  navText: { color: '#849495', fontSize: 10, fontWeight: 'bold', marginTop: 4 },
  navTextActive: { color: '#00f0ff', fontSize: 10, fontWeight: 'bold', marginTop: 4 },
});
