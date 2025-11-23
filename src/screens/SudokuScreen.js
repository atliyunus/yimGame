import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  ScrollView,
  StatusBar,
  StyleSheet, Text,
  TouchableOpacity,
  View
} from 'react-native';
// YENİ DOSYA ADI İLE IMPORT
import { generateSudoku } from '../utils/sudokuGenerator';
import { calculateFinalScore, calculateMovePoints, checkUserIdentity } from '../utils/sudokuLogic';
import { updateUserScore } from '../utils/userModel';

const windowWidth = Dimensions.get('window').width;
const BOARD_SIZE = windowWidth - 40; 
const CELL_SIZE = BOARD_SIZE / 9;

// NUMPAD AYARLARI
const GAP_SIZE = 5;
const NUM_BUTTON_WIDTH = (BOARD_SIZE - (GAP_SIZE * 8)) / 9;

const THEME = {
  bg: '#F8F9FD',           
  primary: '#6C5CE7',      
  surface: '#FFFFFF',      
  textDark: '#2D3436',     
  textLight: '#636E72',    
  gridLine: '#CBD5E1',     
  gridBorder: '#334155',   
  selected: '#6C5CE7',     
  sameNumber: '#D6D6FF',   
  highlight: '#F1F5F9',    
  error: '#EF4444',        
  success: '#10B981',      
  gold: '#FFD700',
  adColor: '#F39C12'
};

export default function SudokuScreen({ navigation }) {
  const [initialBoard, setInitialBoard] = useState([]); 
  const [solvedBoard, setSolvedBoard] = useState([]);   
  const [board, setBoard] = useState([]);               
  const [difficulty, setDifficulty] = useState('ORTA'); 
  const [selectedCell, setSelectedCell] = useState(null); 
  
  const [timer, setTimer] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [history, setHistory] = useState([]); 
  
  // --- PUANLAMA STATE'LERİ ---
  const [score, setScore] = useState(0);
  const [hintCount, setHintCount] = useState(1); 
  const [awardedCells, setAwardedCells] = useState(new Set()); 
  const [isAdLoading, setIsAdLoading] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isDailyCompleted, setIsDailyCompleted] = useState(false); 
  const [currentCycleID, setCurrentCycleID] = useState(''); 

  useEffect(() => { checkDailyGameStatus(); }, []);

  // Sayaç
  useEffect(() => {
    let interval = null;
    if (!isPaused && !isLoading && !isDailyCompleted && initialBoard.length > 0 && !isAdLoading) {
      interval = setInterval(() => setTimer((prev) => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isPaused, isLoading, initialBoard, isDailyCompleted, isAdLoading]);

  // Otomatik Kayıt
  useEffect(() => {
    if (!isLoading && !isDailyCompleted && board.length > 0) saveGameData();
  }, [board, timer, mistakes, score, hintCount]);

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
      const savedData = await AsyncStorage.getItem('daily_sudoku_state');
      
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed.cycleID !== todayID) {
            startRandomGame(todayID); 
        } else {
          setInitialBoard(parsed.initialBoard);
          setSolvedBoard(parsed.solvedBoard);
          setBoard(parsed.board);
          setDifficulty(parsed.difficulty);
          setTimer(parsed.timer);
          setMistakes(parsed.mistakes);
          setHistory(parsed.history);
          setScore(parsed.score || 0);
          setHintCount(parsed.hintCount !== undefined ? parsed.hintCount : 1);
          setAwardedCells(new Set(parsed.awardedCells || [])); 
          if (parsed.isCompleted) setIsDailyCompleted(true);
          setIsLoading(false);
        }
      } else {
          startRandomGame(todayID);
      }
    } catch (e) { 
        startRandomGame(getDailyCycleID()); 
    } finally { 
        // Hata olsa da olmasa da loading bitmeli
        if(isLoading) setIsLoading(false); 
    }
  };

  const startRandomGame = (cycleID) => {
    const levels = ['KOLAY', 'ORTA', 'ZOR'];
    const randomLevel = levels[Math.floor(Math.random() * levels.length)];
    const { puzzle, solved } = generateSudoku(randomLevel, cycleID);
    
    setInitialBoard(JSON.parse(JSON.stringify(puzzle)));
    setSolvedBoard(solved);
    setBoard(JSON.parse(JSON.stringify(puzzle)));
    setDifficulty(randomLevel);
    setMistakes(0);
    setTimer(0);
    setHistory([]);
    setScore(0);
    setHintCount(1);
    setAwardedCells(new Set());
    setIsPaused(false);
    setIsDailyCompleted(false);
    setSelectedCell(null);
    setIsLoading(false);
    
    saveGameData(cycleID, JSON.parse(JSON.stringify(puzzle)), solved, randomLevel, false);
  };

  const saveGameData = async (cID = currentCycleID, iBoard = initialBoard, sBoard = solvedBoard, diff = difficulty, completed = isDailyCompleted) => {
    const gameState = { 
        cycleID: cID, initialBoard: iBoard, solvedBoard: sBoard, 
        board: board.length > 0 ? board : iBoard, 
        difficulty: diff, timer: timer, mistakes: mistakes, 
        history: history, isCompleted: completed,
        score: score,
        hintCount: hintCount,
        awardedCells: Array.from(awardedCells)
    };
    await AsyncStorage.setItem('daily_sudoku_state', JSON.stringify(gameState));
  };

  const checkCompletions = (currentBoard, r, c) => {
    let completions = 0;
    // Satır
    let rowFull = true; for(let k=0; k<9; k++) if(currentBoard[r][k] === 0) rowFull = false;
    if(rowFull) completions++;
    // Sütun
    let colFull = true; for(let k=0; k<9; k++) if(currentBoard[k][c] === 0) colFull = false;
    if(colFull) completions++;
    // Blok
    let blockFull = true;
    const startR = r - (r % 3); const startC = c - (c % 3);
    for(let i=0; i<3; i++) for(let j=0; j<3; j++) if(currentBoard[startR+i][startC+j] === 0) blockFull = false;
    if(blockFull) completions++;
    return completions;
  };

  const handleNumberPress = (number) => {
    if (!selectedCell || isPaused || isDailyCompleted) return;
    const { r, c } = selectedCell;
    
    if (initialBoard[r][c] !== 0) return;
    const cellKey = `${r}-${c}`;
    
    // Zaten doğru yapılıp puanı alınmışsa değiştirme
    if (awardedCells.has(cellKey) && board[r][c] === solvedBoard[r][c]) return;

    const previousValue = board[r][c];
    if (previousValue === number) return;

    const newBoard = [...board];
    const newRow = [...newBoard[r]];
    newRow[c] = number;
    newBoard[r] = newRow;

    setHistory([...history, { r, c, val: previousValue }]);
    setBoard(newBoard);

    if (number !== 0) {
      const correctVal = solvedBoard[r][c];
      if (number !== correctVal) {
        setMistakes(m => m + 1);
      } else {
        // DOĞRU HAMLE
        if (!awardedCells.has(cellKey)) {
            const completions = checkCompletions(newBoard, r, c);
            const earnedPoints = calculateMovePoints(difficulty, timer, completions, false);
            setScore(prev => prev + earnedPoints);
            
            const newAwarded = new Set(awardedCells);
            newAwarded.add(cellKey);
            setAwardedCells(newAwarded);
        }
        if (JSON.stringify(newBoard) === JSON.stringify(solvedBoard)) handleGameWin();
      }
    }
  };

  const handleHint = () => {
    if (isPaused || isDailyCompleted) return;
    if (hintCount <= 0) { showAdAlert(); return; }

    let availableCells = [];
    for(let i=0; i<9; i++) for(let j=0; j<9; j++) if(board[i][j]===0) availableCells.push({r:i, c:j});
    
    if(availableCells.length === 0) return;
    const rc = availableCells[Math.floor(Math.random() * availableCells.length)];
    
    const newBoard = [...board];
    const newRow = [...newBoard[rc.r]];
    newRow[rc.c] = solvedBoard[rc.r][rc.c];
    newBoard[rc.r] = newRow;
    setBoard(newBoard);
    
    setHintCount(prev => prev - 1);

    // İPUCU PUANI
    const cellKey = `${rc.r}-${rc.c}`;
    if (!awardedCells.has(cellKey)) {
        const newAwarded = new Set(awardedCells);
        newAwarded.add(cellKey);
        setAwardedCells(newAwarded);
        
        const completions = checkCompletions(newBoard, rc.r, rc.c);
        // İpucu olduğu için isHint=true yolluyoruz
        const earnedPoints = calculateMovePoints(difficulty, timer, completions, true); 
        setScore(prev => prev + earnedPoints);
    }
    setSelectedCell(rc);
    if (JSON.stringify(newBoard) === JSON.stringify(solvedBoard)) handleGameWin();
  };

  const showAdAlert = () => {
      Alert.alert("İpucu Hakkın Bitti", "Bir reklam izleyerek +1 İpucu kazanmak ister misin?",
          [{ text: "Vazgeç", style: "cancel" }, { text: "İzle 🎬", onPress: simulateAdWatch }]
      );
  };

  const simulateAdWatch = () => {
      setIsPaused(true); setIsAdLoading(true);
      setTimeout(() => {
          setIsAdLoading(false); setIsPaused(false);
          setHintCount(prev => prev + 1);
          Alert.alert("Ödül Kazanıldı!", "1 İpucu eklendi.");
      }, 2500);
  };

  const handleGameWin = async () => {
    setIsDailyCompleted(true); 
    
    // Final Bonusu Hesapla
    const finalScore = calculateFinalScore(score);
    setScore(finalScore);

    // 1. Durumu 'Completed' olarak kaydet
    await saveGameData(currentCycleID, initialBoard, solvedBoard, difficulty, true);

    // 2. Global Puanı Güncelle (Toplam XP)
    await updateUserScore(finalScore);
    
    // 3. Kullanıcı Bilgilerini Al (Leaderboard İçin)
    const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
    const userID = await checkUserIdentity();
    
    const leaderboardEntry = { 
        id: Date.now(),      // Sıralama için unique işlem ID
        user_id: userID,     // Hangi kullanıcı
        name: nickname,      // Görünen isim
        score: finalScore, 
        time: formatTime(timer), 
        rawTime: timer, 
        difficulty: difficulty, 
        date: new Date().toLocaleDateString() 
    };
    
    // 4. Leaderboard'a Kayıt
    try {
        const existingScores = await AsyncStorage.getItem('leaderboard_sudoku');
        let scores = existingScores ? JSON.parse(existingScores) : [];
        scores.push(leaderboardEntry);
        // Puana göre sırala (Büyükten küçüğe)
        scores.sort((a, b) => b.score - a.score);
        // İlk 50'yi tut (Hafıza şişmesin)
        if(scores.length > 50) scores = scores.slice(0, 50);
        
        await AsyncStorage.setItem('leaderboard_sudoku', JSON.stringify(scores));
    } catch(e) {
        console.error("Leaderboard Save Error:", e);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isDailyCompleted) return;
    const lastMove = history[history.length - 1];
    const newHistory = history.slice(0, -1);
    const newBoard = [...board];
    newBoard[lastMove.r][lastMove.c] = lastMove.val;
    setBoard(newBoard);
    setHistory(newHistory);
  };
  
  const handleErase = () => handleNumberPress(0);
  
  const handleReset = () => {
    if (isPaused || isDailyCompleted) return;
    Alert.alert("Sıfırla", "Tüm ilerlemen ve puanın sıfırlanacak.", [
        { text: "Vazgeç", style: "cancel" },
        { text: "Sıfırla", style: 'destructive', onPress: () => {
            const resetBoard = board.map((row, r) => row.map((cell, c) => initialBoard[r][c] !== 0 ? cell : 0));
            setBoard(resetBoard);
            setHistory([]);
            setScore(0);
            setAwardedCells(new Set());
        }}
    ]);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  if (isLoading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        <View style={styles.headerBar}>
            <View style={styles.levelBadge}><Text style={styles.levelText}>{difficulty}</Text></View>
            <View style={styles.timerBox}><Ionicons name="time-outline" size={16} color={THEME.textDark} /><Text style={styles.timerText}>{formatTime(timer)}</Text></View>
            <View style={styles.rightHeader}>
                <Text style={styles.mistakeText}>Hata: <Text style={{color: THEME.error}}>{mistakes}</Text></Text>
                <TouchableOpacity onPress={() => setIsPaused(true)} style={styles.pauseBtn}><Ionicons name="pause" size={18} color={THEME.primary} /></TouchableOpacity>
            </View>
        </View>

        <View style={styles.scoreBar}>
            <Text style={styles.scoreLabel}>PUAN</Text>
            <View style={styles.scoreValueContainer}>
                <Ionicons name="trophy" size={16} color={THEME.gold} style={{marginRight:5}} />
                <Text style={styles.scoreValue}>{score}</Text>
            </View>
        </View>

        <View style={[styles.boardContainer, (isDailyCompleted || isPaused) && {opacity: 0.1}]}> 
            {board.map((row, r) => (
            <View key={r} style={styles.row}>
                {row.map((cell, c) => {
                const selectedValue = selectedCell ? board[selectedCell.r][selectedCell.c] : null;
                const isSelected = selectedCell?.r === r && selectedCell?.c === c;
                const isSameNumber = cell !== 0 && selectedValue !== 0 && selectedValue !== null && cell === selectedValue;
                let isRelated = false;
                if (selectedCell) {
                    const sameRow = selectedCell.r === r;
                    const sameCol = selectedCell.c === c;
                    const sameBlock = Math.floor(selectedCell.r / 3) === Math.floor(r / 3) && Math.floor(selectedCell.c / 3) === Math.floor(c / 3);
                    if (!isSelected && (sameRow || sameCol || sameBlock)) isRelated = true;
                }

                let backgroundColor = THEME.surface;
                let textColor = THEME.textDark;
                if (isSelected) { backgroundColor = THEME.selected; textColor = '#FFF'; }
                else if (isSameNumber) { backgroundColor = THEME.sameNumber; textColor = THEME.textDark; }
                else if (isRelated) { backgroundColor = THEME.highlight; }

                const isFixed = initialBoard.length > 0 && initialBoard[r][c] !== 0;
                const isError = !isFixed && cell !== 0 && solvedBoard.length > 0 && cell !== solvedBoard[r][c];
                if (isFixed) textColor = isSelected ? '#FFF' : THEME.textDark;
                if (!isFixed && !isSelected) textColor = THEME.primary;
                if (isError) textColor = THEME.error;

                const borderRightWidth = (c + 1) % 3 === 0 ? (c === 8 ? 2 : 1.5) : 0.5;
                const borderBottomWidth = (r + 1) % 3 === 0 ? (r === 8 ? 2 : 1.5) : 0.5;
                const borderRightColor = (c + 1) % 3 === 0 ? THEME.gridBorder : THEME.gridLine;
                const borderBottomColor = (r + 1) % 3 === 0 ? THEME.gridBorder : THEME.gridLine;
                const borderTopWidth = r === 0 ? 2 : 0;
                const borderLeftWidth = c === 0 ? 2 : 0;

                return (
                    <TouchableOpacity
                    key={`${r}-${c}`}
                    activeOpacity={0.85}
                    onPress={() => setSelectedCell({ r, c })}
                    disabled={isDailyCompleted || isPaused} 
                    style={[
                        styles.cell,
                        {
                        borderRightWidth, borderBottomWidth, borderRightColor, borderBottomColor, backgroundColor,
                        borderTopWidth, borderTopColor: THEME.gridBorder, borderLeftWidth, borderLeftColor: THEME.gridBorder
                        }
                    ]}
                    >
                    <Text style={{ fontSize: 22, fontWeight: isFixed ? '600' : '400', color: textColor }}>{cell !== 0 ? cell : ''}</Text>
                    </TouchableOpacity>
                );
                })}
            </View>
            ))}
        </View>

        <View style={styles.actionRow}>
            <ActionButton icon="arrow-undo" label="Geri" onPress={handleUndo} />
            <ActionButton icon="trash-outline" label="Sil" onPress={handleErase} />
            <ActionButton icon="refresh-outline" label="Sıfırla" onPress={handleReset} isDestructive />
            <ActionButton icon={hintCount>0?"bulb-outline":"videocam-outline"} label={hintCount>0?"İpucu":"Kazan"} onPress={handleHint} badge={hintCount>0?hintCount:null} isAd={hintCount===0} />
        </View>

        <View style={styles.numpadContainer}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <TouchableOpacity key={num} style={styles.numButton} onPress={() => handleNumberPress(num)}>
                <Text style={styles.numText}>{num}</Text>
            </TouchableOpacity>
            ))}
        </View>

      </ScrollView>

      {isAdLoading && (
        <BlurView intensity={50} tint="dark" style={styles.overlayContainer}>
            <View style={styles.modalContent}>
                <ActivityIndicator size="large" color={THEME.primary} />
                <Text style={{marginTop:20, fontWeight:'bold', color: THEME.textDark}}>Reklam Yükleniyor...</Text>
            </View>
        </BlurView>
      )}

      {(isPaused && !isDailyCompleted && !isAdLoading) && (
        <BlurView intensity={20} tint="dark" style={styles.overlayContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Oyun Duraklatıldı</Text>
            <View style={styles.modalStats}>
                <Text style={styles.modalInfo}>Anlık Puan</Text>
                <Text style={[styles.modalTimer, {color: THEME.gold}]}>{score}</Text>
            </View>
            <TouchableOpacity style={styles.resumeButton} onPress={() => setIsPaused(false)}>
              <Ionicons name="play" size={24} color="#FFF" style={{marginRight: 8}} />
              <Text style={styles.resumeButtonText}>Devam Et</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      )}

      {isDailyCompleted && (
        <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
          <View style={[styles.modalContent, {borderTopWidth: 5, borderTopColor: '#FFD700'}]}>
            <Text style={{fontSize: 60, marginBottom: 10}}>🎉</Text>
            <Text style={styles.modalTitle}>Harika İş!</Text>
            <Text style={styles.modalSubtitle}>Günün bulmacasını tamamladın.</Text>
            <View style={styles.resultCard}>
                <View style={styles.resultItem}><Text style={styles.resultLabel}>Toplam Puan</Text><Text style={[styles.resultValue, {color: THEME.gold}]}>{score}</Text></View>
                <View style={styles.resultDivider}/>
                <View style={styles.resultItem}><Text style={styles.resultLabel}>Süre</Text><Text style={styles.resultValue}>{formatTime(timer)}</Text></View>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, {backgroundColor: THEME.primary}]} onPress={() => navigation.navigate('Leaderboard', { game: 'Sudoku' })}>
                <Text style={styles.modalBtnText}>Sıralama</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, {backgroundColor: THEME.textDark}]} onPress={() => navigation.popToTop()}>
                <Text style={styles.modalBtnText}>Ana Sayfa</Text>
              </TouchableOpacity>
            </View>
          </View>
        </BlurView>
      )}

    </View>
  );
}

const ActionButton = ({ icon, label, onPress, isActive, badge, isDestructive, isAd }) => (
  <TouchableOpacity style={styles.actionBtn} onPress={onPress}>
    <View style={[styles.iconContainer, isActive && {backgroundColor: THEME.primary, borderColor: THEME.primary}, isDestructive && {borderColor: THEME.error}, isAd && {borderColor: THEME.adColor}]}>
      <Ionicons name={icon} size={22} color={isActive ? '#FFF' : (isDestructive ? THEME.error : (isAd ? THEME.adColor : THEME.textLight))} />
      {badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>} 
    </View>
    <Text style={[styles.actionLabel, isActive && {color: THEME.primary}, isDestructive && {color: THEME.error}, isAd && {color: THEME.adColor}]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: THEME.bg },
  scrollContent: { alignItems: 'center', justifyContent: 'center', flexGrow: 1, paddingVertical: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: THEME.bg },
  
  headerBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: BOARD_SIZE, marginBottom: 15 },
  levelBadge: { backgroundColor: THEME.surface, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: THEME.gridLine },
  levelText: { fontSize: 12, fontWeight: '800', color: THEME.textDark, letterSpacing: 0.5 },
  timerBox: { flexDirection: 'row', alignItems: 'center' },
  timerText: { marginLeft: 6, fontWeight: '700', color: THEME.textDark, fontFamily: 'monospace', fontSize: 16 },
  rightHeader: { flexDirection: 'row', alignItems: 'center' },
  mistakeText: { fontSize: 14, fontWeight: '600', color: THEME.textLight, marginRight: 10 },
  pauseBtn: { backgroundColor: THEME.surface, padding: 6, borderRadius: 8, borderWidth: 1, borderColor: THEME.gridLine },

  scoreBar: { width: BOARD_SIZE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: THEME.surface, paddingVertical: 8, paddingHorizontal: 15, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: THEME.gridLine },
  scoreLabel: { fontSize: 12, fontWeight: 'bold', color: THEME.textLight, letterSpacing: 1 },
  scoreValueContainer: { flexDirection: 'row', alignItems: 'center' },
  scoreValue: { fontSize: 18, fontWeight: 'bold', color: THEME.textDark, fontFamily: 'monospace' },

  boardContainer: { width: BOARD_SIZE, height: BOARD_SIZE, backgroundColor: THEME.surface, borderWidth: 0, shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 6 },
  row: { flexDirection: 'row', height: CELL_SIZE },
  cell: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  actionRow: { flexDirection: 'row', justifyContent: 'space-between', width: BOARD_SIZE, marginTop: 30, marginBottom: 20, paddingHorizontal: 0 },
  actionBtn: { alignItems: 'center', width: 60 },
  iconContainer: { width: 48, height: 48, borderRadius: 16, backgroundColor: THEME.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  actionLabel: { fontSize: 11, color: THEME.textLight, marginTop: 6, fontWeight: '600' },
  badge: { position: 'absolute', top: -2, right: -2, backgroundColor: THEME.error, borderRadius: 10, width: 16, height: 16, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#FFF', fontSize: 9, fontWeight: 'bold' },

  numpadContainer: { flexDirection: 'row', justifyContent: 'space-between', width: BOARD_SIZE, gap: GAP_SIZE, marginTop: 10 },
  numButton: { width: NUM_BUTTON_WIDTH, height: 55, backgroundColor: THEME.surface, borderRadius: 12, justifyContent: 'center', alignItems: 'center', shadowColor: "#6C5CE7", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3, borderWidth: 1, borderColor: '#F1F5F9' },
  numText: { fontSize: 22, color: THEME.primary, fontWeight: '700' },

  overlayContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', zIndex: 999 },
  modalContent: { width: '85%', backgroundColor: '#FFF', borderRadius: 24, padding: 30, alignItems: 'center', elevation: 20 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: THEME.textDark, marginBottom: 10 },
  modalSubtitle: { fontSize: 14, color: THEME.textLight, textAlign: 'center', marginBottom: 25 },
  modalInfo: { color: THEME.textLight, marginBottom: 5 },
  modalTimer: { fontSize: 32, fontWeight: 'bold', color: THEME.primary, fontFamily: 'monospace', marginBottom: 20 },
  modalStats: { alignItems: 'center', marginBottom: 20 },
  resultCard: { flexDirection: 'row', backgroundColor: '#F8F9FD', borderRadius: 16, padding: 15, width: '100%', marginBottom: 25 },
  resultItem: { flex: 1, alignItems: 'center' },
  resultLabel: { fontSize: 12, color: THEME.textLight, marginBottom: 4 },
  resultValue: { fontSize: 18, fontWeight: 'bold', color: THEME.textDark },
  resultDivider: { width: 1, backgroundColor: '#E0E0E0' },
  resumeButton: { flexDirection: 'row', backgroundColor: THEME.primary, width: '100%', padding: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: THEME.primary, shadowOffset: {width:0, height:4}, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  resumeButtonText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  modalActions: { flexDirection: 'row', gap: 15, width: '100%' },
  modalBtn: { flex: 1, padding: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 }
});