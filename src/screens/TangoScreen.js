import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    AppState,
    Dimensions,
    ScrollView,
    StatusBar,
    StyleSheet, Text,
    TouchableOpacity,
    View
} from 'react-native';

import { generateTango } from '../utils/tangoGenerator';
import { calculateTangoScore, checkUserIdentity, getTangoErrors } from '../utils/tangoLogic';
import { updateUserScore } from '../utils/userModel';

const windowWidth = Dimensions.get('window').width;
const BOARD_SIZE = windowWidth - 40; 
const CELL_SIZE = BOARD_SIZE / 6; 

const THEME = {
  bg: '#F8F9FD',           
  surface: '#FFFFFF',      
  sun: '#F39C12', moon: '#2C3E50',
  fixedBg: '#F1F5F9', userBg: '#FFFFFF', errorBg: '#FEE2E2',
  gridLine: '#CBD5E1', gridBorder: '#334155',
  textDark: '#1E293B', textLight: '#64748B',
  primary: '#00B894', gold: '#FFD700'
};

export default function TangoScreen({ navigation }) {
  const [initialBoard, setInitialBoard] = useState([]); 
  const [board, setBoard] = useState([]);               
  const [solvedBoard, setSolvedBoard] = useState([]);   
  const [difficulty, setDifficulty] = useState('ORTA'); 
  
  const [timer, setTimer] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [awardedCells, setAwardedCells] = useState(new Set()); 

  const [isLoading, setIsLoading] = useState(true);
  const [isDailyCompleted, setIsDailyCompleted] = useState(false);
  const [currentCycleID, setCurrentCycleID] = useState(''); 

  // Hata Kontrolü
  const errors = useMemo(() => {
      if (!board || board.length === 0) return new Set();
      try {
        return getTangoErrors(board);
      } catch (e) { return new Set(); }
  }, [board]);

  useEffect(() => { 
      checkDailyGameStatus(); 
  }, []);

  // Timer
  useEffect(() => {
    let interval = null;
    if (!isPaused && !isLoading && !isDailyCompleted && board.length > 0) {
      interval = setInterval(() => setTimer((prev) => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isPaused, isLoading, isDailyCompleted, board]);

  // Otomatik Kayıt (App kapanırsa)
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        if (!isDailyCompleted && board.length > 0) saveGameData(currentCycleID, initialBoard, solvedBoard, difficulty, false, score);
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, [board, timer, isDailyCompleted, score]);

  const getDailyCycleID = () => {
    const now = new Date();
    const todayNoon = new Date();
    todayNoon.setHours(12, 0, 0, 0);
    let cycleDate = new Date(now);
    if (now < todayNoon) cycleDate.setDate(cycleDate.getDate() - 1);
    return cycleDate.toISOString().split('T')[0];
  };

  const checkDailyGameStatus = async () => {
    try {
      const todayID = getDailyCycleID();
      setCurrentCycleID(todayID);
      
      const savedData = await AsyncStorage.getItem('daily_tango_state');
      
      if (savedData) {
        const parsed = JSON.parse(savedData);
        
        // Gün değişmişse veya veri bozuksa yeni oyun
        if (parsed.cycleID !== todayID || !parsed.board || parsed.board.length === 0) {
            startRandomGame(todayID);
        } else {
            // Verileri Yükle
            setInitialBoard(parsed.initialBoard);
            setSolvedBoard(parsed.solvedBoard || []); 
            setBoard(parsed.board);
            setDifficulty(parsed.difficulty);
            setTimer(parsed.timer);
            setAwardedCells(new Set(parsed.awardedCells || []));
            
            // Burası Kritik: Eğer oyun bitmişse kayıtlı skoru yükle, değilse 0
            if (parsed.isCompleted) {
                setScore(parsed.score || 0); // Kayıtlı skoru al
                setIsDailyCompleted(true);   // Modalı tetikle
            } else {
                setScore(0);
                setIsDailyCompleted(false);
            }
            setIsLoading(false);
        }
      } else {
        startRandomGame(todayID);
      }
    } catch (e) { 
        console.error("Load Error:", e);
        await AsyncStorage.removeItem('daily_tango_state');
        startRandomGame(getDailyCycleID());
    }
  };

  const startRandomGame = (cycleID) => {
    try {
        const levels = ['KOLAY', 'ORTA', 'ZOR'];
        const randomLevel = levels[Math.floor(Math.random() * levels.length)];
        const { puzzle, solved } = generateTango(randomLevel, cycleID);
        
        if (!puzzle || puzzle.length === 0) throw new Error("Generator Failed");

        setInitialBoard(JSON.parse(JSON.stringify(puzzle)));
        setSolvedBoard(solved);
        setBoard(JSON.parse(JSON.stringify(puzzle)));
        setDifficulty(randomLevel);
        setTimer(0);
        setScore(0);
        setAwardedCells(new Set());
        setIsPaused(false);
        setIsDailyCompleted(false);
        setIsLoading(false);
        
        saveGameData(cycleID, JSON.parse(JSON.stringify(puzzle)), solved, randomLevel, false, 0);
    } catch (e) {
        console.error("Start Game Error:", e);
        setIsLoading(false);
    }
  };

  // Score parametresini opsiyonel yaptık, varsayılan olarak state'teki score'u alır
  const saveGameData = async (cID = currentCycleID, iBoard = initialBoard, sBoard = solvedBoard, diff = difficulty, completed = isDailyCompleted, currentScore = score) => {
    const gameState = { 
        cycleID: cID, initialBoard: iBoard, solvedBoard: sBoard, board, 
        difficulty: diff, timer, score: currentScore, awardedCells: Array.from(awardedCells), isCompleted: completed 
    };
    await AsyncStorage.setItem('daily_tango_state', JSON.stringify(gameState));
  };

  const handleCellPress = (r, c) => {
      if (isPaused || isDailyCompleted) return;
      if (initialBoard[r][c] !== 0) return;

      const currentVal = board[r][c];
      let nextVal = currentVal + 1;
      if (nextVal > 2) nextVal = 0;

      const newBoard = [...board];
      newBoard[r] = [...newBoard[r]];
      newBoard[r][c] = nextVal;
      
      setBoard(newBoard);
      checkWinCondition(newBoard);
  };

  const checkWinCondition = (currentBoard) => {
      for(let r=0; r<6; r++) for(let c=0; c<6; c++) if(currentBoard[r][c] === 0) return;
      if (solvedBoard.length > 0 && JSON.stringify(currentBoard) === JSON.stringify(solvedBoard)) {
          handleGameWin();
      }
  };

  const handleGameWin = async () => {
      // 1. Önce Puanı Hesapla (Lokal Değişken)
      const calculatedScore = calculateTangoScore(difficulty, timer);
      
      // 2. State'i Güncelle (Görsel İçin)
      setScore(calculatedScore);
      setIsDailyCompleted(true);
      
      // 3. Hesaplanan Puan ile Kaydet (Asenkron sorunu yaşamamak için calculatedScore kullanıyoruz)
      await saveGameData(currentCycleID, initialBoard, solvedBoard, difficulty, true, calculatedScore);

      // 4. Global Puan Güncelle
      await updateUserScore(calculatedScore);
      
      // 5. Leaderboard Kayıt
      try {
          const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
          const userID = await checkUserIdentity();

          const leaderboardEntry = {
              id: Date.now(),
              user_id: userID,
              name: nickname,
              score: calculatedScore,
              time: formatTime(timer),
              rawTime: timer,
              difficulty: difficulty,
              date: new Date().toLocaleDateString()
          };

          const existingScores = await AsyncStorage.getItem('leaderboard_tango');
          let scores = existingScores ? JSON.parse(existingScores) : [];
          scores.push(leaderboardEntry);
          scores.sort((a, b) => b.score - a.score);
          if(scores.length > 50) scores = scores.slice(0, 50);

          await AsyncStorage.setItem('leaderboard_tango', JSON.stringify(scores));
      } catch(e) { console.error("Leaderboard Error", e); }
  };

  const handleReset = () => {
      if (isPaused || isDailyCompleted) return;
      Alert.alert("Temizle", "Sıfırlamak istiyor musun?", [
          { text: "Vazgeç", style: "cancel" },
          { text: "Evet", style: 'destructive', onPress: () => {
              const resetBoard = board.map((row, r) => row.map((cell, c) => initialBoard[r][c]!==0 ? cell : 0));
              setBoard(resetBoard);
          }}
      ]);
  };

  const formatTime = (s) => `${Math.floor(s/60)<10?'0':''}${Math.floor(s/60)}:${s%60<10?'0':''}${s%60}`;

  if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={THEME.primary}/>
            <Text style={{marginTop:10, color:THEME.textLight}}>Yükleniyor...</Text>
        </View>
      );
  }

  // --- RENDER ---
  return (
    <View style={styles.mainContainer}>
        <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
        
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={styles.headerCard}>
                <View style={styles.headerRow}>
                    <View style={styles.badge}><Text style={styles.badgeText}>{difficulty}</Text></View>
                    <View style={styles.timerBox}>
                        <Ionicons name="time-outline" size={16} color={THEME.textDark} />
                        <Text style={styles.timerText}>{formatTime(timer)}</Text>
                    </View>
                    <TouchableOpacity onPress={()=>setIsPaused(true)} style={styles.pauseBtn}>
                        <Ionicons name="pause" size={20} color={THEME.primary}/>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Score */}
            <View style={styles.scoreBar}>
                <Text style={styles.scoreLabel}>PUAN</Text>
                <Text style={styles.scoreValue}>
                    {isDailyCompleted ? score : calculateTangoScore(difficulty, timer)}
                </Text>
            </View>

            {/* Board */}
            <View style={[styles.boardContainer, isDailyCompleted && {opacity:0.3}]}>
                {board.map((row, r) => (
                    <View key={r} style={styles.row}>
                        {row.map((_, c) => {
                            const val = board[r][c];
                            const isFixed = initialBoard.length > 0 && initialBoard[r][c] !== 0;
                            const isError = errors.has(`${r}-${c}`);
                            
                            let content = null;
                            if (val === 1) content = <Ionicons name="sunny" size={30} color={THEME.sun} />;
                            if (val === 2) content = <Ionicons name="moon" size={26} color={THEME.moon} />;

                            const borderRightWidth = c === 5 ? 0 : 1;
                            const borderBottomWidth = r === 5 ? 0 : 1;

                            return (
                                <TouchableOpacity
                                    key={`${r}-${c}`}
                                    activeOpacity={0.8}
                                    onPress={() => handleCellPress(r, c)}
                                    disabled={isFixed || isDailyCompleted || isPaused}
                                    style={[
                                        styles.cell,
                                        {
                                            width: CELL_SIZE, height: CELL_SIZE,
                                            backgroundColor: isError ? THEME.errorBg : (isFixed ? THEME.fixedBg : THEME.userBg),
                                            borderRightWidth, borderBottomWidth,
                                            borderRightColor: THEME.gridLine, borderBottomColor: THEME.gridLine
                                        }
                                    ]}
                                >
                                    {content}
                                    {isFixed && <View style={styles.fixedDot} />}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ))}
            </View>

            {/* Actions */}
            <View style={styles.actionRow}>
                <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                    <Ionicons name="refresh-outline" size={22} color={THEME.textDark} style={{marginRight:8}} />
                    <Text style={styles.resetText}>Temizle</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={20} color={THEME.textLight} style={{marginBottom:5}}/>
                <Text style={styles.hintText}>Yan yana 3 aynı şekil olamaz.</Text>
                <Text style={styles.hintText}>Satır ve sütunlarda Güneş/Ay sayısı eşit olmalı.</Text>
            </View>
        </ScrollView>

        {/* Pause Modal */}
        {(isPaused && !isDailyCompleted) && (
            <BlurView intensity={20} tint="dark" style={styles.overlayContainer}>
                <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>Duraklatıldı</Text>
                    <TouchableOpacity style={styles.resumeButton} onPress={()=>setIsPaused(false)}>
                        <Ionicons name="play" size={24} color="#FFF" style={{marginRight:8}}/>
                        <Text style={styles.resumeButtonText}>Devam Et</Text>
                    </TouchableOpacity>
                </View>
            </BlurView>
        )}

        {/* Success Modal (Oyun Bitince veya Gün içinde tekrar girince görünür) */}
        {isDailyCompleted && (
            <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
                <View style={[styles.modalContent, {borderTopWidth:5, borderTopColor:THEME.gold}]}>
                    <Text style={{fontSize:60, marginBottom:10}}>🏆</Text>
                    <Text style={styles.modalTitle}>Tebrikler!</Text>
                    <Text style={styles.modalSubtitle}>Günün bulmacası tamamlandı.</Text>
                    
                    <View style={styles.resultCard}>
                        <View style={styles.resultItem}>
                            <Text style={styles.resultLabel}>ZORLUK</Text>
                            <Text style={styles.resultValue}>{difficulty}</Text>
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
                            style={[styles.modalBtn, {backgroundColor:THEME.primary}]} 
                            // Dinamik olarak oyun ismini gönderiyoruz
                            onPress={()=>navigation.navigate('Leaderboard', { game: 'Tango' })}>
                            <Ionicons name="trophy-outline" size={20} color="#FFF" style={{marginRight:5}} />
                            <Text style={styles.modalBtnText}>Sıralama</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                            style={[styles.modalBtn, {backgroundColor:THEME.textDark}]} 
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

// ... styles aynı (Değişiklik yok)
const styles = StyleSheet.create({
    mainContainer: { flex: 1, backgroundColor: THEME.bg },
    scrollContent: { alignItems: 'center', justifyContent: 'center', flexGrow: 1, paddingVertical: 40 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.bg },
    headerCard: { width: BOARD_SIZE, backgroundColor: THEME.surface, borderRadius: 16, padding: 15, marginBottom: 15, elevation: 4, shadowColor:'#000', shadowOpacity:0.05, shadowOffset:{width:0, height:4} },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    badge: { backgroundColor: THEME.bg, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth:1, borderColor: THEME.gridLine },
    badgeText: { fontWeight: '800', color: THEME.textDark, fontSize:12 },
    timerBox: { flexDirection: 'row', alignItems: 'center' },
    timerText: { marginLeft: 5, fontWeight: 'bold', fontFamily: 'monospace', color: THEME.textDark, fontSize:16 },
    pauseBtn: { padding: 8, backgroundColor: THEME.bg, borderRadius: 8 },
    scoreBar: { width: BOARD_SIZE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.surface, paddingVertical: 8, paddingHorizontal: 15, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: THEME.gridLine },
    scoreLabel: { fontSize: 12, fontWeight: 'bold', color: THEME.textLight, letterSpacing: 1 },
    scoreValue: { fontSize: 18, fontWeight: 'bold', color: THEME.textDark, fontFamily: 'monospace' },
    boardContainer: { width: BOARD_SIZE, height: BOARD_SIZE, backgroundColor: THEME.surface, borderWidth: 2, borderColor: THEME.gridBorder, borderRadius: 4, overflow: 'hidden', shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 6 },
    row: { flexDirection: 'row', height: CELL_SIZE },
    cell: { flex: 1, justifyContent: 'center', alignItems: 'center', borderColor: THEME.gridLine },
    fixedDot: { position:'absolute', top:4, right:4, width:4, height:4, borderRadius:2, backgroundColor: THEME.textLight, opacity:0.4 },
    actionRow: { marginTop: 30, alignItems: 'center', width: BOARD_SIZE },
    resetBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surface, paddingVertical: 12, paddingHorizontal: 30, borderRadius: 16, borderWidth:1, borderColor: THEME.gridLine, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
    resetText: { marginLeft: 8, fontWeight: 'bold', fontSize: 16, color: THEME.textDark },
    infoBox: { marginTop: 20, alignItems: 'center', padding: 15 },
    hintText: { color: THEME.textLight, fontSize: 12, textAlign: 'center', lineHeight: 18 },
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
    resumeButton: { flexDirection: 'row', backgroundColor: THEME.primary, width: '100%', padding: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: THEME.primary, shadowOffset: {width:0, height:4}, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
    resumeButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
    modalBtn: { flex: 1, flexDirection:'row', paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    modalBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 }
});