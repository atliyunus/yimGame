import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Dimensions,
  PanResponder,
  StatusBar,
  StyleSheet, Text,
  TouchableOpacity,
  View
} from 'react-native';

import { updateUserScore } from '../utils/userModel';
import { generateZip } from '../utils/zipGenerator';
import { calculateZipScore, checkUserIdentity, checkZipCompletion } from '../utils/zipLogic';

const windowWidth = Dimensions.get('window').width;
const BOARD_SIZE = windowWidth - 30;

const THEME = {
  bg: '#F8F9FD',
  surface: '#FFFFFF',
  primary: '#FFA502', // Turuncu Tema
  lineColor: '#FFA502',
  fixedColor: '#2D3436',
  textLight: '#636E72',
  textDark: '#2D3436',
  gold: '#FFD700'
};

export default function ZipScreen({ navigation }) {
  const [size, setSize] = useState(7);
  const [fixedNumbers, setFixedNumbers] = useState({}); // { "0-0": 1, "2-3": 5 }
  const [maxNumber, setMaxNumber] = useState(0);
  
  // userPath: Array of {r, c, val} -> Çizilen yol
  const [userPath, setUserPath] = useState([]); 
  
  const [timer, setTimer] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [score, setScore] = useState(0);
  const [currentCycleID, setCurrentCycleID] = useState('');

  const CELL_SIZE = BOARD_SIZE / size;

  // --- BAŞLANGIÇ ---
  useEffect(() => { checkDailyGameStatus(); }, []);

  // --- TIMER ---
  useEffect(() => {
    let interval = null;
    if (!isCompleted && !isLoading && userPath.length > 0) {
      interval = setInterval(() => setTimer(p => p + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isCompleted, isLoading, userPath]);

  // --- SAVE ---
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        if (!isCompleted && userPath.length > 0) saveGameData();
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, [userPath, isCompleted]);

  const getDailyCycleID = () => {
    const now = new Date();
    const todayNoon = new Date(); todayNoon.setHours(12, 0, 0, 0);
    let cycleDate = new Date(now); 
    if (now < todayNoon) cycleDate.setDate(cycleDate.getDate() - 1);
    return cycleDate.toISOString().split('T')[0];
  };

  const checkDailyGameStatus = async () => {
    try {
      const todayID = getDailyCycleID(); 
      setCurrentCycleID(todayID);
      const savedData = await AsyncStorage.getItem('daily_zip_state');
      
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed.cycleID !== todayID) {
            startDailyGame(todayID);
        } else {
            setFixedNumbers(parsed.fixedNumbers);
            setMaxNumber(parsed.maxNumber);
            setUserPath(parsed.userPath);
            setTimer(parsed.timer);
            if (parsed.isCompleted) {
                setScore(parsed.score);
                setIsCompleted(true);
            }
            setIsLoading(false);
        }
      } else {
        startDailyGame(todayID);
      }
    } catch (e) { startDailyGame(getDailyCycleID()); }
  };

  const startDailyGame = (cycleID) => {
    setIsLoading(true);
    setTimeout(() => {
        const data = generateZip(cycleID);
        setFixedNumbers(data.initialFixed);
        setMaxNumber(data.maxNumber);
        
        // İlk sayıyı userPath'e ekle (Otomatik başlangıç)
        // Fixed numbers içindeki '1'i bul
        let startPoint = null;
        Object.keys(data.initialFixed).forEach(key => {
            if (data.initialFixed[key] === 1) {
                const [r, c] = key.split('-').map(Number);
                startPoint = { r, c, val: 1 };
            }
        });

        setUserPath(startPoint ? [startPoint] : []);
        setTimer(0);
        setScore(0);
        setIsCompleted(false);
        setIsLoading(false);
        
        saveGameData(cycleID, data.initialFixed, data.maxNumber, startPoint ? [startPoint] : [], 0, false, 0);
    }, 100);
  };

  const saveGameData = async (cID=currentCycleID, fn=fixedNumbers, mn=maxNumber, up=userPath, t=timer, ic=isCompleted, sc=score) => {
    const gameState = { cycleID: cID, fixedNumbers: fn, maxNumber: mn, userPath: up, timer: t, isCompleted: ic, score: sc };
    await AsyncStorage.setItem('daily_zip_state', JSON.stringify(gameState));
  };

  // --- DOKUNMATİK MANTIĞI (CORE LOGIC) ---
  const panResponder = useMemo(() => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      
      onPanResponderGrant: (evt) => handleTouch(evt),
      onPanResponderMove: (evt) => handleTouch(evt),
    }), 
    [userPath, fixedNumbers, isCompleted]
  );

  const handleTouch = (evt) => {
      if (isCompleted || userPath.length === 0) return;

      const { locationX, locationY } = evt.nativeEvent;
      const col = Math.floor(locationX / CELL_SIZE);
      const row = Math.floor(locationY / CELL_SIZE);

      if (row < 0 || row >= size || col < 0 || col >= size) return;

      const lastNode = userPath[userPath.length - 1];
      
      // 1. Aynı karedeysek işlem yapma
      if (row === lastNode.r && col === lastNode.c) return;

      // 2. Geri Alma (Undo) Kontrolü
      // Eğer bir önceki kareye geri döndüysek, son adımı sil
      if (userPath.length > 1) {
          const prevNode = userPath[userPath.length - 2];
          if (row === prevNode.r && col === prevNode.c) {
              const newPath = userPath.slice(0, -1);
              setUserPath(newPath);
              return;
          }
      }

      // 3. Geçerli Komşu mu? (Sadece yukarı, aşağı, sağ, sol)
      const isNeighbor = Math.abs(row - lastNode.r) + Math.abs(col - lastNode.c) === 1;
      if (!isNeighbor) return;

      // 4. Doluluk Kontrolü
      // Zaten yolda var mı? (Geri alma dışında kendi üstüne basamaz)
      const alreadyInPath = userPath.some(p => p.r === row && p.c === col);
      if (alreadyInPath) return;

      // 5. Sabit Sayı Kontrolü
      const cellKey = `${row}-${col}`;
      const fixedVal = fixedNumbers[cellKey];
      const nextVal = lastNode.val + 1;

      if (fixedVal !== undefined) {
          // Eğer sabit sayı varsa, tam olarak sıradaki sayı olmalı
          if (fixedVal === nextVal) {
              addStep(row, col, nextVal);
              
              // OYUN BİTTİ Mİ?
              if (fixedVal === maxNumber) {
                  handleWin([...userPath, { r: row, c: col, val: nextVal }]);
              }
          }
          // Değilse (örn: 1'den gelip 5'e basmaya çalışıyorsa) engelle
      } else {
          // Boş kare, ilerle
          addStep(row, col, nextVal);
      }
  };

  const addStep = (r, c, val) => {
      setUserPath(prev => [...prev, { r, c, val }]);
  };

  const handleWin = async (finalPath) => {
      setIsCompleted(true);
      setUserPath(finalPath); // Son adımı da state'e işle
      
      const { isFullGrid } = checkZipCompletion(finalPath, maxNumber, size);
      const finalScore = calculateZipScore(timer, isFullGrid);
      setScore(finalScore);

      await saveGameData(currentCycleID, fixedNumbers, maxNumber, finalPath, timer, true, finalScore);
      await updateUserScore(finalScore);
      
      saveLeaderboard(finalScore);
  };

  const saveLeaderboard = async (finalScore) => {
    try {
        const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
        const userID = await checkUserIdentity();
        const newEntry = { id: Date.now(), user_id: userID, name: nickname, score: finalScore, time: formatTime(timer), rawTime: timer, date: new Date().toLocaleDateString() };
        
        const existing = await AsyncStorage.getItem('leaderboard_zip');
        let scores = existing ? JSON.parse(existing) : [];
        scores.push(newEntry);
        scores.sort((a, b) => b.score - a.score);
        if(scores.length > 50) scores = scores.slice(0, 50);
        await AsyncStorage.setItem('leaderboard_zip', JSON.stringify(scores));
    } catch(e) {}
  };

  const handleReset = () => {
      // Sadece path'i temizle ama başlangıç noktasını (1) koru
      const startPoint = userPath.length > 0 ? userPath[0] : null;
      if (startPoint && startPoint.val === 1) {
          setUserPath([startPoint]);
      } else {
          // Güvenlik: Baştan bul
          let s = null;
          Object.keys(fixedNumbers).forEach(k => {
              if (fixedNumbers[k] === 1) {
                  const [r, c] = k.split('-').map(Number);
                  s = { r, c, val: 1 };
              }
          });
          setUserPath(s ? [s] : []);
      }
  };

  const formatTime = (s) => `${Math.floor(s/60)<10?'0':''}${Math.floor(s/60)}:${s%60<10?'0':''}${s%60}`;

  // --- RENDER ---
  const renderCell = (r, c) => {
      const cellKey = `${r}-${c}`;
      const fixedVal = fixedNumbers[cellKey];
      
      // Bu hücre path'in içinde mi?
      const pathIndex = userPath.findIndex(p => p.r === r && p.c === c);
      const inPath = pathIndex !== -1;
      const pathVal = inPath ? userPath[pathIndex].val : null;

      // Çizgi Bağlantısı (Görsel Güzellik)
      // Eğer bu hücre yoldaysa ve bir sonraki adımı varsa, o yöne çizgi çiz
      // Basitlik için sadece arka plan rengi ve numara gösteriyoruz
      
      let bgColor = THEME.surface;
      let textColor = THEME.textDark;
      let borderColor = '#E2E8F0';

      if (inPath) {
          bgColor = THEME.primary;
          textColor = '#FFF';
          borderColor = THEME.primary;
      } else if (fixedVal) {
          // Hedef ama henüz ulaşılmamış
          bgColor = '#FFEAA7';
          borderColor = '#FDCB6E';
      }

      // Sabit sayılar için stil (Daire)
      const isFixed = fixedVal !== undefined;

      return (
          <View key={cellKey} style={[styles.cell, { width: CELL_SIZE, height: CELL_SIZE, backgroundColor: bgColor, borderColor }]}>
              {/* Sayıyı Göster: Ya sabit sayıdır ya da kullanıcının çizdiği sıradır */}
              {(isFixed || inPath) && (
                  <Text style={[styles.cellText, inPath && { color: '#FFF' }, isFixed && !inPath && { color: THEME.textDark }]}>
                      {isFixed ? fixedVal : pathVal}
                  </Text>
              )}
              {/* Sabit sayı işareti */}
              {isFixed && !inPath && <View style={styles.dot} />}
          </View>
      );
  };

  if (isLoading) return <View style={styles.center}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      
      <View style={styles.header}>
        <View>
            <Text style={styles.title}>Zip</Text>
            <Text style={styles.subtitle}>Sayıları Bağla: 1 ➔ {maxNumber}</Text>
        </View>
        <View style={styles.statsContainer}>
            <View style={styles.statBox}>
                <Ionicons name="time" size={16} color="#555"/>
                <Text style={styles.statText}>{formatTime(timer)}</Text>
            </View>
        </View>
      </View>

      <View style={styles.boardContainer}>
          <View 
            style={{ width: BOARD_SIZE, height: BOARD_SIZE, flexDirection: 'row', flexWrap: 'wrap' }}
            {...panResponder.panHandlers}
          >
              {Array(size).fill().map((_, r) => (
                  Array(size).fill().map((_, c) => renderCell(r, c))
              ))}
          </View>
      </View>

      <View style={styles.controls}>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
            <Ionicons name="refresh" size={20} color={THEME.primary} />
            <Text style={styles.resetText}>Yolu Temizle</Text>
          </TouchableOpacity>
      </View>

      {/* MODAL (ÖZET EKRANI) */}
      {isCompleted && (
        <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
            <View style={[styles.modalContent, {borderTopWidth:5, borderTopColor:THEME.gold}]}>
                <Text style={{fontSize:60, marginBottom:10}}>⚡</Text>
                <Text style={styles.modalTitle}>Müthiş!</Text>
                <Text style={styles.modalSubtitle}>Akış tamamlandı.</Text>
                
                <View style={styles.resultCard}>
                    <View style={styles.resultItem}>
                        <Text style={styles.resultLabel}>HEDEF</Text>
                        <Text style={styles.resultValue}>{maxNumber}</Text>
                    </View>
                    <View style={styles.resultDivider} />
                    <View style={styles.resultItem}>
                        <Text style={styles.resultLabel}>SÜRE</Text>
                        <Text style={styles.resultValue}>{formatTime(timer)}</Text>
                    </View>
                </View>

                <Text style={styles.scoreLabelMini}>TOPLAM PUAN</Text>
                <Text style={styles.modalScore}>{score}</Text>

                <View style={styles.modalActions}>
                    <TouchableOpacity 
                        style={[styles.modalBtn, {backgroundColor: THEME.primary}]} 
                        onPress={()=>navigation.navigate('Leaderboard', { game: 'Zip' })}>
                        <Ionicons name="trophy-outline" size={20} color="#FFF" style={{marginRight:5}} />
                        <Text style={styles.modalBtnText}>Sıralama</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                        style={[styles.modalBtn, {backgroundColor: THEME.fixedColor}]} 
                        onPress={()=>navigation.popToTop()}>
                        <Ionicons name="home-outline" size={20} color="#FFF" style={{marginRight:5}} />
                        <Text style={styles.modalBtnText}>Anasayfa</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </BlurView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: THEME.bg, alignItems: 'center', paddingTop: 40 },
    center: { flex: 1, justifyContent: 'center' },
    
    header: { width: BOARD_SIZE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    title: { fontSize: 32, fontWeight: '800', color: THEME.textDark },
    subtitle: { fontSize: 14, color: THEME.textLight, marginTop: 4, fontWeight: '600' },
    
    statsContainer: { flexDirection: 'row' },
    statBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth:1, borderColor:'#E5E7EB' },
    statText: { marginLeft: 5, fontWeight: 'bold', fontFamily: 'monospace', fontSize: 16, color: THEME.textDark },

    boardContainer: { 
        width: BOARD_SIZE, height: BOARD_SIZE,
        backgroundColor: '#FFF', borderRadius: 8, overflow: 'hidden',
        borderWidth: 2, borderColor: '#2D3436',
        shadowColor: "#000", shadowOffset: {width:0, height:4}, shadowOpacity:0.1, shadowRadius:5, elevation:5
    },
    cell: { borderWidth: 0.5, borderColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center' },
    cellText: { fontWeight: 'bold', fontSize: 18 },
    dot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: THEME.textDark },

    controls: { marginTop: 30 },
    resetBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingVertical: 12, paddingHorizontal: 25, borderRadius: 20, borderWidth:1, borderColor: THEME.primary },
    resetText: { marginLeft: 8, fontWeight: 'bold', color: THEME.primary },

    // Modal Styles
    overlayContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 999 },
    modalContent: { width: '85%', backgroundColor: '#FFF', borderRadius: 24, padding: 30, alignItems: 'center', elevation: 20 },
    modalTitle: { fontSize: 24, fontWeight: '800', color: THEME.textDark, marginBottom: 5 },
    modalSubtitle: { fontSize: 14, color: THEME.textLight, textAlign: 'center', marginBottom: 20 },
    resultCard: { flexDirection: 'row', backgroundColor: '#F8F9FD', borderRadius: 16, padding: 15, width: '100%', marginBottom: 20, borderWidth:1, borderColor:'#E2E8F0' },
    resultItem: { flex: 1, alignItems: 'center' },
    resultLabel: { fontSize: 11, color: THEME.textLight, marginBottom: 4, fontWeight:'bold', letterSpacing:0.5 },
    resultValue: { fontSize: 16, fontWeight: '800', color: THEME.textDark },
    resultDivider: { width: 1, backgroundColor: '#CBD5E1', height:'80%' },
    scoreLabelMini: { fontSize: 12, color: THEME.textLight, letterSpacing:1, fontWeight:'bold' },
    modalScore: { fontSize: 36, fontWeight: 'bold', color: THEME.primary, fontFamily: 'monospace', marginBottom: 25 },
    modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
    modalBtn: { flex: 1, flexDirection:'row', paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    modalBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 }
});