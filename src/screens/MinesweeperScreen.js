import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    AppState,
    Dimensions,
    StatusBar,
    StyleSheet, Text,
    TouchableOpacity,
    Vibration,
    View
} from 'react-native';

import { generateMinesweeper } from '../utils/minesweeperGenerator';
import { calculateMinesweeperScore, checkMinesweeperWin, checkUserIdentity, revealCells } from '../utils/minesweeperLogic';
import { updateUserScore } from '../utils/userModel';

const windowWidth = Dimensions.get('window').width;
const BOARD_PADDING = 20;
const BOARD_SIZE = windowWidth - (BOARD_PADDING * 2);

const THEME = {
  bg: '#F8F9FD',
  surface: '#FFFFFF',
  cellHidden: '#E2E8F0',
  cellRevealed: '#F1F5F9',
  mine: '#EF4444',
  flag: '#F59E0B',
  textDark: '#1E293B',
  primary: '#3B82F6', // Mavi Tema
  gold: '#FFD700',
  numbers: [
    '', '#3B82F6', '#10B981', '#EF4444', '#8B5CF6', '#F59E0B', '#06B6D4', '#111827', '#6B7280'
  ]
};

export default function MinesweeperScreen({ navigation }) {
  const [size, setSize] = useState(9);
  const [grid, setGrid] = useState([]);
  const [totalMines, setTotalMines] = useState(12);
  const [flagsUsed, setFlagsUsed] = useState(0);
  
  const [timer, setTimer] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [gameStatus, setGameStatus] = useState('PLAYING'); // PLAYING, WON, LOST
  const [isLoading, setIsLoading] = useState(true);
  const [score, setScore] = useState(0);
  const [currentCycleID, setCurrentCycleID] = useState('');

  const CELL_SIZE = BOARD_SIZE / size;

  // --- BAŞLANGIÇ ---
  useEffect(() => { checkDailyGameStatus(); }, []);

  // --- TIMER ---
  useEffect(() => {
    let interval = null;
    if (!isCompleted && !isLoading && grid.length > 0) {
      interval = setInterval(() => setTimer(p => p + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isCompleted, isLoading, grid]);

  // --- KAYIT ---
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        if (!isCompleted && grid.length > 0) saveGameData();
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, [grid, isCompleted]);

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
      const savedData = await AsyncStorage.getItem('daily_minesweeper_state');
      
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed.cycleID !== todayID) {
            startDailyGame(todayID);
        } else {
            setGrid(parsed.grid);
            setSize(parsed.size);
            setTotalMines(parsed.totalMines);
            setFlagsUsed(parsed.flagsUsed);
            setTimer(parsed.timer);
            setGameStatus(parsed.gameStatus);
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
        const data = generateMinesweeper(cycleID);
        setGrid(data.grid);
        setSize(data.size);
        setTotalMines(data.mineCount);
        setFlagsUsed(0);
        setTimer(0);
        setScore(0);
        setIsCompleted(false);
        setGameStatus('PLAYING');
        setIsLoading(false);
        saveGameData(cycleID, data.grid, data.size, data.mineCount, 0, 0, false, 0, 'PLAYING');
    }, 100);
  };

  const saveGameData = async (cID=currentCycleID, g=grid, s=size, tm=totalMines, fu=flagsUsed, t=timer, ic=isCompleted, sc=score, gs=gameStatus) => {
    const gameState = { cycleID: cID, grid: g, size: s, totalMines: tm, flagsUsed: fu, timer: t, isCompleted: ic, score: sc, gameStatus: gs };
    await AsyncStorage.setItem('daily_minesweeper_state', JSON.stringify(gameState));
  };

  // --- ETKİLEŞİMLER ---
  
  // 1. Hücreyi Açma (Tap)
  const handlePress = (r, c) => {
      if (isCompleted || grid[r][c].isFlagged || grid[r][c].isOpen) return;

      const cell = grid[r][c];

      // a. Mayına bastı mı? (KAYBETTİ)
      if (cell.isMine) {
          handleGameOver(r, c);
          return;
      }

      // b. Güvenli hücre aç
      // Flood Fill algoritması için grid'in kopyasını al
      // NOT: Derin kopya yapmalıyız çünkü nested object
      let newGrid = JSON.parse(JSON.stringify(grid));
      
      // Recursive açılma
      newGrid = revealCells(newGrid, r, c);
      setGrid(newGrid);

      // Kazanma Kontrolü
      if (checkMinesweeperWin(newGrid, totalMines)) {
          handleWin(newGrid);
      }
  };

  // 2. Bayrak Koyma (Long Press)
  const handleLongPress = (r, c) => {
      if (isCompleted || grid[r][c].isOpen) return;

      Vibration.vibrate(50); // Haptic feedback

      let newGrid = [...grid];
      newGrid[r] = [...newGrid[r]];
      
      // Toggle Flag
      const isFlagged = !newGrid[r][c].isFlagged;
      newGrid[r][c].isFlagged = isFlagged;
      
      setGrid(newGrid);
      setFlagsUsed(prev => isFlagged ? prev + 1 : prev - 1);
  };

  const handleGameOver = async (r, c) => {
      // Tüm mayınları göster
      let newGrid = [...grid];
      newGrid[r][c].isOpen = true; // Patlayan mayın

      // Diğer mayınları da aç
      newGrid.forEach(row => row.forEach(cell => {
          if (cell.isMine) cell.isOpen = true;
      }));

      setGrid(newGrid);
      setIsCompleted(true);
      setGameStatus('LOST');
      setScore(0);
      Vibration.vibrate(500);
      
      await saveGameData(currentCycleID, newGrid, size, totalMines, flagsUsed, timer, true, 0, 'LOST');
  };

  const handleWin = async (finalGrid) => {
      setIsCompleted(true);
      setGameStatus('WON');
      
      const finalScore = calculateMinesweeperScore(timer, true);
      setScore(finalScore);

      await saveGameData(currentCycleID, finalGrid, size, totalMines, flagsUsed, timer, true, finalScore, 'WON');
      await updateUserScore(finalScore);
      
      saveLeaderboard(finalScore);
  };

  const saveLeaderboard = async (finalScore) => {
    try {
        const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
        const userID = await checkUserIdentity();
        const newEntry = { id: Date.now(), user_id: userID, name: nickname, score: finalScore, time: formatTime(timer), rawTime: timer, date: new Date().toLocaleDateString() };
        
        const existing = await AsyncStorage.getItem('leaderboard_minesweeper');
        let scores = existing ? JSON.parse(existing) : [];
        scores.push(newEntry);
        scores.sort((a, b) => b.score - a.score);
        if(scores.length > 50) scores = scores.slice(0, 50);
        await AsyncStorage.setItem('leaderboard_minesweeper', JSON.stringify(scores));
    } catch(e) {}
  };

  const handleReset = () => {
      Alert.alert("Yeniden Başla", "Bu işlem mevcut oyunu sıfırlar.", [
          { text: "Vazgeç", style: "cancel" },
          { text: "Sıfırla", onPress: () => startDailyGame(currentCycleID) }
      ]);
  };

  const formatTime = (s) => `${Math.floor(s/60)<10?'0':''}${Math.floor(s/60)}:${s%60<10?'0':''}${s%60}`;

  // --- RENDER ---
  if (isLoading) return <View style={styles.center}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* HEADER */}
      <View style={styles.header}>
        <View>
            <Text style={styles.title}>MineField</Text>
            <Text style={styles.subtitle}>Dikkatli Ol!</Text>
        </View>
        
        <View style={styles.statsRow}>
             {/* Mayın Sayacı */}
             <View style={[styles.statBox, {marginRight: 8}]}>
                <Ionicons name="alert-circle" size={16} color={THEME.mine}/>
                <Text style={styles.statText}>{Math.max(0, totalMines - flagsUsed)}</Text>
             </View>
             {/* Süre */}
             <View style={styles.statBox}>
                <Ionicons name="time" size={16} color="#555"/>
                <Text style={styles.statText}>{formatTime(timer)}</Text>
             </View>
        </View>
      </View>

      <View style={styles.boardContainer}>
          <View style={[styles.grid, { width: BOARD_SIZE, height: BOARD_SIZE }]}>
              {grid.map((row, r) => (
                  <View key={r} style={styles.row}>
                      {row.map((cell, c) => {
                          // Hücre Stili
                          let bg = cell.isOpen ? THEME.cellRevealed : THEME.cellHidden;
                          let content = null;
                          let border = cell.isOpen ? 0.5 : 2; // Kapalıyken daha kabarık görünür
                          let borderColor = cell.isOpen ? '#E2E8F0' : '#FFF';
                          
                          if (cell.isOpen) {
                              if (cell.isMine) {
                                  bg = THEME.mine;
                                  content = <Ionicons name="nuclear" size={18} color="#FFF" />;
                              } else if (cell.count > 0) {
                                  content = <Text style={[styles.number, {color: THEME.numbers[cell.count]}]}>{cell.count}</Text>;
                              }
                          } else if (cell.isFlagged) {
                              content = <Ionicons name="flag" size={18} color={THEME.flag} />;
                          }

                          return (
                              <TouchableOpacity
                                  key={`${r}-${c}`}
                                  style={[
                                      styles.cell, 
                                      { 
                                          width: CELL_SIZE, height: CELL_SIZE, 
                                          backgroundColor: bg,
                                          borderTopWidth: cell.isOpen ? 0 : 2,
                                          borderLeftWidth: cell.isOpen ? 0 : 2,
                                          borderRightWidth: cell.isOpen ? 0 : 2,
                                          borderBottomWidth: cell.isOpen ? 0 : 2,
                                          borderTopColor: '#FFF',
                                          borderLeftColor: '#FFF',
                                          borderRightColor: '#94A3B8', // Gölge efekti
                                          borderBottomColor: '#94A3B8'
                                      }
                                  ]}
                                  onPress={() => handlePress(r, c)}
                                  onLongPress={() => handleLongPress(r, c)}
                                  activeOpacity={0.8}
                                  delayLongPress={200}
                              >
                                  {content}
                              </TouchableOpacity>
                          );
                      })}
                  </View>
              ))}
          </View>
      </View>

      <Text style={styles.hint}>Dokun: Aç • Basılı Tut: Bayrak Koy 🚩</Text>

      {/* MODAL */}
      {isCompleted && (
        <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
            <View style={[styles.modalContent, {borderTopWidth:5, borderTopColor: gameStatus==='WON' ? THEME.gold : THEME.mine}]}>
                <Text style={{fontSize:60, marginBottom:10}}>{gameStatus === 'WON' ? '💣' : '💥'}</Text>
                <Text style={styles.modalTitle}>{gameStatus === 'WON' ? 'Temizlendi!' : 'BUM!'}</Text>
                <Text style={styles.modalSubtitle}>
                    {gameStatus === 'WON' ? 'Mayın tarlası etkisiz hale getirildi.' : 'Bir mayına bastın.'}
                </Text>

                {gameStatus === 'WON' && (
                    <>
                    <View style={styles.resultCard}>
                        <View style={styles.resultItem}>
                            <Text style={styles.resultLabel}>MAYIN</Text>
                            <Text style={styles.resultValue}>{totalMines}</Text>
                        </View>
                        <View style={styles.resultDivider} />
                        <View style={styles.resultItem}>
                            <Text style={styles.resultLabel}>SÜRE</Text>
                            <Text style={styles.resultValue}>{formatTime(timer)}</Text>
                        </View>
                    </View>
                    <Text style={styles.scoreLabelMini}>TOPLAM PUAN</Text>
                    <Text style={styles.modalScore}>{score}</Text>
                    </>
                )}

                <View style={styles.modalActions}>
                    <TouchableOpacity 
                        style={[styles.modalBtn, {backgroundColor: THEME.primary}]} 
                        onPress={()=>navigation.navigate('Leaderboard', { game: 'Minesweeper' })}>
                        <Ionicons name="trophy-outline" size={20} color="#FFF" style={{marginRight:5}} />
                        <Text style={styles.modalBtnText}>Sıralama</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                        style={[styles.modalBtn, {backgroundColor: THEME.textDark}]} 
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
  title: { fontSize: 28, fontWeight: '800', color: THEME.textDark },
  subtitle: { fontSize: 14, color: '#64748B', fontWeight: '600' },
  
  statsRow: { flexDirection: 'row' },
  statBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth:1, borderColor:'#E2E8F0' },
  statText: { marginLeft: 5, fontWeight: 'bold', fontFamily: 'monospace', fontSize: 16, color: THEME.textDark },

  boardContainer: { 
      padding: 5, backgroundColor: '#CBD5E1', borderRadius: 8,
      shadowColor: "#000", shadowOffset: {width:0, height:4}, shadowOpacity:0.2, shadowRadius:5, elevation:5
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  row: { flexDirection: 'row' },
  cell: { justifyContent: 'center', alignItems: 'center' },
  number: { fontSize: 18, fontWeight: '900' },

  hint: { marginTop: 30, color: '#64748B', fontWeight: 'bold', fontSize: 12 },

  // Modal Styles (Standart)
  overlayContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 999 },
  modalContent: { width: '85%', backgroundColor: '#FFF', borderRadius: 24, padding: 30, alignItems: 'center', elevation: 20 },
  modalTitle: { fontSize: 24, fontWeight: '800', color: THEME.textDark, marginBottom: 5 },
  modalSubtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 20 },
  resultCard: { flexDirection: 'row', backgroundColor: '#F8F9FD', borderRadius: 16, padding: 15, width: '100%', marginBottom: 20, borderWidth:1, borderColor:'#E2E8F0' },
  resultItem: { flex: 1, alignItems: 'center' },
  resultLabel: { fontSize: 11, color: '#64748B', marginBottom: 4, fontWeight:'bold', letterSpacing:0.5 },
  resultValue: { fontSize: 16, fontWeight: '800', color: THEME.textDark },
  resultDivider: { width: 1, backgroundColor: '#CBD5E1', height:'80%' },
  scoreLabelMini: { fontSize: 12, color: '#64748B', letterSpacing:1, fontWeight:'bold' },
  modalScore: { fontSize: 36, fontWeight: 'bold', color: THEME.primary, fontFamily: 'monospace', marginBottom: 25 },
  modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
  modalBtn: { flex: 1, flexDirection:'row', paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 }
});