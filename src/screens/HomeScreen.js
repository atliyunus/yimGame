import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet, Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { checkUserIdentity } from '../utils/sudokuLogic'; // Kimlik oluşturucu

export default function HomeScreen({ navigation }) {
  const [nickname, setNickname] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [tempName, setTempName] = useState('');
  
  // Oyunların Günlük Tamamlanma Durumu
  const [gameStatus, setGameStatus] = useState({
    Sudoku: false,
    Tango: false,
    Queen: false,
    WordIt: false,
    Zip: false,
    Minesweeper: false,
    Merge: false
  });

  // Uygulama ilk açıldığında çalışır
  useEffect(() => { 
    initializeUser(); 
  }, []);

  // Ekran her odaklandığında (Geri gelindiğinde) durumları güncelle
  useFocusEffect(
    useCallback(() => {
      checkDailyCompletions();
    }, [])
  );

  const initializeUser = async () => {
    // 1. UUID kontrolü
    await checkUserIdentity();

    // 2. İsim kontrolü
    const savedName = await AsyncStorage.getItem('user_nickname');
    if (savedName) {
      setNickname(savedName);
    } else {
      setModalVisible(true);
    }
  };

  const getDailyCycleID = () => {
    const now = new Date();
    const todayNoon = new Date();
    todayNoon.setHours(12, 0, 0, 0);
    let cycleDate = new Date(now);
    if (now < todayNoon) cycleDate.setDate(cycleDate.getDate() - 1);
    return cycleDate.toISOString().split('T')[0];
  };

  const checkDailyCompletions = async () => {
    try {
      const todayID = getDailyCycleID();
      const keys = [
        { key: 'daily_sudoku_state', name: 'Sudoku' },
        { key: 'daily_tango_state', name: 'Tango' },
        { key: 'daily_queen_state', name: 'Queen' },
        { key: 'daily_wordit_state', name: 'WordIt' },
        { key: 'daily_zip_state', name: 'Zip' } ,
        { key: 'daily_minesweeper_state', name: 'Minesweeper' },
        { key: 'daily_merge_state', name: 'Merge' }
      ];

      const statusUpdate = {};

      for (const item of keys) {
        const data = await AsyncStorage.getItem(item.key);
        if (data) {
          const parsed = JSON.parse(data);
          // ID bugünse VE isCompleted true ise
          statusUpdate[item.name] = (parsed.cycleID === todayID && parsed.isCompleted);
        } else {
          statusUpdate[item.name] = false;
        }
      }

      setGameStatus(prev => ({ ...prev, ...statusUpdate }));
    } catch (e) {
      console.error("Status Check Error:", e);
    }
  };

  const saveNickname = async () => {
    if (tempName.trim().length < 3) {
      Alert.alert("Hata", "İsim en az 3 karakter olmalı!");
      return;
    }
    await AsyncStorage.setItem('user_nickname', tempName.trim());
    setNickname(tempName.trim());
    setModalVisible(false);
  };

  const handleDevReset = async () => {
    Alert.alert("DEV MODU", "Tüm veriler (skorlar, isim, ilerleme) silinecek.", [
        { text: "Vazgeç", style: "cancel" },
        { text: "SİL", style: 'destructive', onPress: async () => { 
            await AsyncStorage.clear(); 
            Alert.alert("Sıfırlandı", "Uygulamayı yeniden başlat."); 
        }}
    ]);
  };

  // Oyun Listesi Tanımları
  const games = [
    { id: 1, name: 'Sudoku', color: '#6C5CE7', icon: '🔢', screen: 'Sudoku', completed: gameStatus.Sudoku },
    { id: 2, name: 'Tango', color: '#F39C12', icon: '🌗', screen: 'Tango', completed: gameStatus.Tango },
    { id: 3, name: 'Queen', color: '#FF7675', icon: '👑', screen: 'Queen', completed: gameStatus.Queen },
    { id: 4, name: 'WordIt', color: '#00B894', icon: '🔤', screen: 'WordIt', completed: gameStatus.WordIt },
    { id: 5, name: 'Zip', color: '#FFA502', icon: '⚡', screen: 'Zip', completed: gameStatus.Zip }, 
    { id: 6, name: 'MineField', color: '#0984e3', icon: '💣', screen: 'Minesweeper', completed: gameStatus.Minesweeper },
    { id: 7, name: 'Merge', color: '#8E44AD', icon: '🚀', screen: 'Merge', completed: gameStatus.Merge },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.title}>Oyun Kutusu 🎮</Text>
        <Text style={styles.subtitle}>Merhaba, {nickname || 'Misafir'}! 👋</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        
        {/* LEADERBOARD BANNER 
        <TouchableOpacity style={styles.leaderboardBanner} activeOpacity={0.9} onPress={() => navigation.navigate('Leaderboard')}>
          <View style={styles.bannerLeft}>
            <View style={styles.iconContainer}><Text style={{fontSize: 24}}>🏆</Text></View>
            <View>
                <Text style={styles.bannerTitle}>Liderlik Tablosu</Text>
                <Text style={styles.bannerSub}>Şampiyonları Gör</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#6C5CE7" />
        </TouchableOpacity>  */}

        {/* OYUN KARTLARI GRID */}
        <View style={styles.grid}>
          {games.map((game) => (
            <TouchableOpacity 
                key={game.id} 
                style={[styles.card, { backgroundColor: game.color }]} 
                onPress={() => navigation.navigate(game.screen)}
                activeOpacity={0.9}
            >
              {/* Tamamlandı Rozeti */}
              {game.completed && (
                  <View style={styles.completedBadge}>
                      <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                  </View>
              )}
              
              <Text style={styles.cardIcon}>{game.icon}</Text>
              <Text style={styles.cardTitle}>{game.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* DEV TOOLS */}
        <TouchableOpacity style={styles.devButton} onPress={handleDevReset}>
          <Text style={styles.devText}>⚠️ DEV MODE: TEMİZLE & SIFIRLA</Text>
        </TouchableOpacity>
        <View style={{height: 30}} />
      </ScrollView>

      {/* İSİM GİRİŞ MODALI */}
      <Modal visible={modalVisible} transparent={true} animationType="slide" onRequestClose={() => {}}> 
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalEmoji}>👋</Text>
            <Text style={styles.modalTitle}>Hoş Geldin!</Text>
            <Text style={styles.modalSub}>Liderlik tablosunda görünmek için bir isim seçmelisin.</Text>
            <TextInput 
                style={styles.input} 
                placeholder="Örn: ÇılgınOyuncu" 
                value={tempName} 
                onChangeText={setTempName}
                autoCorrect={false}
                maxLength={12}
            />
            <TouchableOpacity style={styles.saveBtn} onPress={saveNickname}>
                <Text style={styles.saveBtnText}>BAŞLA 🚀</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FD', paddingTop: 60, paddingHorizontal: 20 },
  
  header: { marginBottom: 20 },
  title: { fontSize: 32, fontWeight: 'bold', color: '#2D3436' },
  subtitle: { fontSize: 18, color: '#636E72', marginTop: 5 },
  
  leaderboardBanner: { backgroundColor: '#FFF', borderRadius: 20, padding: 15, marginBottom: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  bannerLeft: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: { width: 50, height: 50, borderRadius: 15, backgroundColor: '#F1F2F6', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  bannerTitle: { fontSize: 16, fontWeight: 'bold', color: '#2D3436' },
  bannerSub: { fontSize: 13, color: '#636E72', marginTop: 2 },
  
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: 10 },
  card: { width: '47%', height: 160, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 20, elevation: 4, shadowColor: "#000", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.1, shadowRadius: 10, position: 'relative' },
  cardIcon: { fontSize: 45, marginBottom: 10 },
  cardTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  
  completedBadge: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 12, padding: 2 },

  devButton: { backgroundColor: '#FFE5E5', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 20, borderWidth: 1, borderColor: '#FF7675', borderStyle: 'dashed' },
  devText: { color: '#D63031', fontWeight: 'bold', fontSize: 12 },
  
  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(45, 52, 54, 0.9)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', backgroundColor: '#fff', padding: 30, borderRadius: 24, alignItems: 'center', elevation: 10 },
  modalEmoji: { fontSize: 50, marginBottom: 10 },
  modalTitle: { fontSize: 24, fontWeight: 'bold', color: '#2D3436', marginBottom: 10 },
  modalSub: { textAlign: 'center', color: '#636E72', marginBottom: 20, lineHeight: 20 },
  input: { width: '100%', borderWidth: 1, borderColor: '#DFE6E9', backgroundColor: '#F8F9FD', borderRadius: 16, padding: 16, marginBottom: 20, fontSize: 16, color: '#2D3436' },
  saveBtn: { backgroundColor: '#6C5CE7', paddingVertical: 16, borderRadius: 16, width: '100%', alignItems: 'center', shadowColor: '#6C5CE7', shadowOpacity: 0.3, shadowOffset: {width:0, height:4} },
  saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 }
});