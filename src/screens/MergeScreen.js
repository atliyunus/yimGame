import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    AppState,
    Dimensions,
    PanResponder,
    StatusBar,
    StyleSheet, Text,
    TouchableOpacity,
    View
} from 'react-native';

// GÜNCELLENMİŞ LOGIC IMPORT
import { addRandomTile, calculateFinalMergeScore, checkGameOver, generateMerge, moveBoard, TILE_COLORS } from '../utils/mergeLogic';
import { checkUserIdentity } from '../utils/sudokuLogic';
import { updateUserScore } from '../utils/userModel';

const windowWidth = Dimensions.get('window').width;
const BOARD_SIZE = windowWidth - 40;
const CELL_SIZE = (BOARD_SIZE - 50) / 4;

const THEME = {
  bg: '#FAF8EF',
  boardBg: '#BBADA0',
  textDark: '#776E65',
  gold: '#EDC22E',
  primary: '#8E44AD',
  lose: '#776E65'
};

export default function MergeScreen({ navigation }) {
  const [board, setBoard] = useState([]);
  const [score, setScore] = useState(0);
  
  // Oyun Durumları
  const [isCompleted, setIsCompleted] = useState(false); // KAZANDI (2048)
  const [isGameOver, setIsGameOver] = useState(false);   // KAYBETTİ (Yer yok)
  
  const [isLoading, setIsLoading] = useState(true);
  const [timer, setTimer] = useState(0);
  const [currentCycleID, setCurrentCycleID] = useState('');

  // --- BAŞLANGIÇ ---
  useEffect(() => { checkDailyGameStatus(); }, []);

  // --- TIMER ---
  // Oyun bitmediyse ve kaybedilmediyse sayar
  useEffect(() => {
    let interval = null;
    if (!isCompleted && !isGameOver && !isLoading && board.length > 0) {
      interval = setInterval(() => setTimer(p => p + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isCompleted, isGameOver, isLoading, board]);

  // --- KAYIT ---
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        if (board.length > 0 && !isCompleted && !isGameOver) saveGameData();
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, [board, score, isCompleted, isGameOver]);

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
      const savedData = await AsyncStorage.getItem('daily_merge_state');
      
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed.cycleID !== todayID) {
            startDailyGame(todayID);
        } else {
            setBoard(parsed.board);
            setScore(parsed.score);
            setIsCompleted(parsed.isCompleted);
            setIsGameOver(parsed.isGameOver);
            setTimer(parsed.timer || 0);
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
        const data = generateMerge(cycleID);
        setBoard(data.board);
        setScore(0);
        setTimer(0);
        setIsCompleted(false);
        setIsGameOver(false);
        setIsLoading(false);
        saveGameData(cycleID, data.board, 0, false, false, 0);
    }, 100);
  };

  const saveGameData = async (cID=currentCycleID, b=board, sc=score, ic=isCompleted, go=isGameOver, t=timer) => {
    const gameState = { cycleID: cID, board: b, score: sc, isCompleted: ic, isGameOver: go, timer: t };
    await AsyncStorage.setItem('daily_merge_state', JSON.stringify(gameState));
  };

  // --- HAREKET ALGILAMA ---
  const panResponder = useMemo(() => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (evt, gestureState) => {
          if (isCompleted || isGameOver) return; // Oyun bittiyse hareket etme

          const { dx, dy } = gestureState;
          const minSwipeDistance = 50;

          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > minSwipeDistance) {
              if (dx > 0) handleMove('RIGHT');
              else handleMove('LEFT');
          } else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > minSwipeDistance) {
              if (dy > 0) handleMove('DOWN');
              else handleMove('UP');
          }
      }
  }), [board, isCompleted, isGameOver]);

  const handleMove = (direction) => {
      const result = moveBoard(board, direction);
      
      if (result.moved) {
          const newBoard = addRandomTile(result.board);
          const newScore = score + result.score;
          
          setBoard(newBoard);
          setScore(newScore);

          // 1. KAZANMA KONTROLÜ (2048 VAR MI?)
          const has2048 = newBoard.some(row => row.includes(2048));
          if (has2048) {
              handleWin(newScore);
              return;
          }

          // 2. KAYBETME KONTROLÜ (HAMLE VAR MI?)
          if (checkGameOver(newBoard)) {
              handleGameOver(newScore);
          } else {
              // Devam ediyorsa kaydet
              saveGameData(currentCycleID, newBoard, newScore, false, false, timer);
          }
      }
  };

  // --- SENARYO: KAZANDIN ---
  const handleWin = async (currentScore) => {
      // Puanı hesapla (Oyun içi puan + Süre bonusu + 2048 ödülü)
      const finalScore = calculateFinalMergeScore(currentScore, timer, true);
      
      setScore(finalScore);
      setIsCompleted(true); // Bu, Modalı açar
      
      await updateUserScore(finalScore);
      await saveGameData(currentCycleID, board, finalScore, true, false, timer);
      saveLeaderboard(finalScore);
  };

  // --- SENARYO: KAYBETTİN ---
  const handleGameOver = async (currentScore) => {
      setIsGameOver(true); // Bu, Modalı açar
      
      // Kaybedince bonus yok, sadece topladığı puan
      await saveGameData(currentCycleID, board, currentScore, false, true, timer);
      
      // Kaybedeni leaderboard'a eklemeyebiliriz veya düşük puanla ekleriz.
      // Şimdilik ekleyelim ki emeği boşa gitmesin.
      saveLeaderboard(currentScore);
  };

  const saveLeaderboard = async (finalScore) => {
    try {
        const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
        const userID = await checkUserIdentity();
        const newEntry = { 
            id: Date.now(), 
            user_id: userID, 
            name: nickname, 
            score: finalScore, 
            time: formatTime(timer), 
            rawTime: timer,
            date: new Date().toLocaleDateString() 
        };
        
        const existing = await AsyncStorage.getItem('leaderboard_merge');
        let scores = existing ? JSON.parse(existing) : [];
        scores.push(newEntry);
        scores.sort((a, b) => b.score - a.score);
        if(scores.length > 50) scores = scores.slice(0, 50);
        await AsyncStorage.setItem('leaderboard_merge', JSON.stringify(scores));
    } catch(e) {}
  };

  const handleReset = () => {
      // Sadece kaybedince veya oynarken sıfırlanabilir. Kazanıldıysa günlük görev bitmiştir.
      if (isCompleted) {
          Alert.alert("Tamamlandı", "Bugünün görevini zaten tamamladın!");
          return;
      }
      Alert.alert("Sıfırla", "Puanın sıfırlanacak, emin misin?", [
          { text: "Vazgeç", style: "cancel" },
          { text: "Evet", onPress: () => startDailyGame(currentCycleID) }
      ]);
  };

  const formatTime = (s) => `${Math.floor(s/60)<10?'0':''}${Math.floor(s/60)}:${s%60<10?'0':''}${s%60}`;

  // --- RENDER ---
  const renderTile = (val, r, c) => {
      if (val === 0) return <View key={`${r}-${c}`} style={styles.emptyCell} />;
      
      const colorData = TILE_COLORS[val] || TILE_COLORS.SUPER;
      return (
          <View key={`${r}-${c}`} style={[styles.cell, { backgroundColor: colorData.bg }]}>
              <Text style={[styles.cellText, { color: colorData.text, fontSize: val > 1000 ? 24 : 32 }]}>
                  {val}
              </Text>
          </View>
      );
  };

  if (isLoading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      
      <View style={styles.header}>
          <View>
              <Text style={styles.title}>Merge</Text>
              <Text style={styles.subtitle}>Hedef: 2048 Taşı</Text>
          </View>
          <View style={{flexDirection:'row', gap:10}}>
              <View style={styles.scoreBox}>
                  <Text style={styles.scoreLabel}>SÜRE</Text>
                  <Text style={styles.scoreValue}>{formatTime(timer)}</Text>
              </View>
              <View style={[styles.scoreBox, {backgroundColor: THEME.primary}]}>
                  <Text style={[styles.scoreLabel, {color:'#EEE'}]}>PUAN</Text>
                  <Text style={styles.scoreValue}>{score}</Text>
              </View>
          </View>
      </View>

      <View style={styles.boardContainer}>
          {board.map((row, r) => (
              <View key={r} style={styles.row}>
                  {row.map((val, c) => renderTile(val, r, c))}
              </View>
          ))}
      </View>

      <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
          <Ionicons name="refresh" size={20} color="#776E65" />
          <Text style={styles.resetText}>Yeniden Başla</Text>
      </TouchableOpacity>

      {/* SONUÇ EKRANI (MODAL) */}
      {(isCompleted || isGameOver) && (
        <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
            <View style={[styles.modalContent, { borderTopColor: isCompleted ? THEME.gold : THEME.lose }]}>
                <Text style={{fontSize:60, marginBottom:10}}>{isCompleted ? '🏆' : '🧱'}</Text>
                
                <Text style={styles.modalTitle}>
                    {isCompleted ? 'Başardın!' : 'Oyun Bitti'}
                </Text>
                
                <Text style={styles.modalSubtitle}>
                    {isCompleted 
                        ? '2048 taşına ulaşarak zekanı kanıtladın.' 
                        : 'Hamle yapacak yer kalmadı.'}
                </Text>
                
                <View style={styles.resultCard}>
                    <View style={styles.resultItem}>
                        <Text style={styles.resultLabel}>DURUM</Text>
                        <Text style={[styles.resultValue, {color: isCompleted ? THEME.gold : THEME.lose}]}>
                            {isCompleted ? 'KAZANDIN' : 'KAYBETTİN'}
                        </Text>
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
                        onPress={()=>navigation.navigate('Leaderboard', { game: 'Merge' })}>
                        <Text style={styles.modalBtnText}>Sıralama</Text>
                    </TouchableOpacity>
                    
                    {/* Sadece Kaybettiyse Tekrar Dene Butonu Çıkar */}
                    {isGameOver && (
                        <TouchableOpacity 
                            style={[styles.modalBtn, {backgroundColor: '#776E65'}]} 
                            onPress={()=>startDailyGame(currentCycleID)}>
                            <Text style={styles.modalBtnText}>Tekrar Dene</Text>
                        </TouchableOpacity>
                    )}
                    
                    <TouchableOpacity 
                        style={[styles.modalBtn, {backgroundColor: '#333'}]} 
                        onPress={()=>navigation.popToTop()}>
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
    container: { flex: 1, backgroundColor: THEME.bg, alignItems: 'center', paddingTop: 50 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.bg },
    
    header: { width: BOARD_SIZE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
    title: { fontSize: 36, fontWeight: 'bold', color: '#776E65' },
    subtitle: { fontSize: 14, color: '#776E65', fontWeight: '600' },
    
    scoreBox: { backgroundColor: '#BBADA0', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6, alignItems: 'center', minWidth: 70 },
    scoreLabel: { color: '#EEE4DA', fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
    scoreValue: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },

    boardContainer: { 
        width: BOARD_SIZE, height: BOARD_SIZE, 
        backgroundColor: THEME.boardBg, borderRadius: 6, padding: 10,
        justifyContent: 'space-between'
    },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    emptyCell: { width: CELL_SIZE, height: CELL_SIZE, backgroundColor: 'rgba(238, 228, 218, 0.35)', borderRadius: 4 },
    cell: { width: CELL_SIZE, height: CELL_SIZE, borderRadius: 4, justifyContent: 'center', alignItems: 'center' },
    cellText: { fontWeight: 'bold' },

    resetBtn: { marginTop: 40, flexDirection: 'row', alignItems: 'center', padding: 10 },
    resetText: { marginLeft: 5, fontWeight: 'bold', color: '#776E65' },

    // Modal Styles
    overlayContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 999 },
    modalContent: { width: '85%', backgroundColor: '#FFF', borderRadius: 20, padding: 30, alignItems: 'center', elevation: 20, borderTopWidth:5 },
    modalTitle: { fontSize: 28, fontWeight: '800', color: '#776E65', marginBottom: 5 },
    modalSubtitle: { fontSize: 14, color: '#776E65', textAlign: 'center', marginBottom: 20 },
    
    resultCard: { flexDirection: 'row', backgroundColor: '#F8F9FD', borderRadius: 16, padding: 15, width: '100%', marginBottom: 20, borderWidth:1, borderColor:'#E2E8F0' },
    resultItem: { flex: 1, alignItems: 'center' },
    resultLabel: { fontSize: 11, color: '#999', marginBottom: 4, fontWeight:'bold', letterSpacing:0.5 },
    resultValue: { fontSize: 16, fontWeight: '800', color: '#333' },
    resultDivider: { width: 1, backgroundColor: '#DDD', height:'80%' },

    scoreLabelMini: { fontSize: 12, color: '#999', letterSpacing:1, fontWeight:'bold' },
    modalScore: { fontSize: 36, fontWeight: 'bold', color: THEME.primary, marginBottom: 25 },
    modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
    modalBtn: { flex: 1, flexDirection:'row', paddingVertical: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    modalBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 }
});