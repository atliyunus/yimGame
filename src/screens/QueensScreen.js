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

// Importlar
import { generateQueens } from '../utils/queensGenerator';
import { calculateQueensScore, checkUserIdentity, getQueensErrors } from '../utils/queensLogic';
import { updateUserScore } from '../utils/userModel';

const windowWidth = Dimensions.get('window').width;
const BOARD_PADDING = 20;
const BOARD_SIZE = windowWidth - (BOARD_PADDING * 2);

const REGION_COLORS = [
  '#EEF2FF', '#FEF3C7', '#D1FAE5', '#FEE2E2', '#E0E7FF', 
  '#F3E8FF', '#FFEDD5', '#ECFCCB', '#FAE8FF'
];

const ERROR_COLOR = '#FF453A';
const THEME = { 
    primary: '#4F46E5', 
    gold: '#FFD700', 
    textDark: '#1E293B', 
    textLight: '#64748B',
    surface: '#FFFFFF',
    bg: '#F8F9FD'
};

export default function QueensScreen({ navigation }) {
  const [size, setSize] = useState(6);
  const [regions, setRegions] = useState([]); 
  const [userGrid, setUserGrid] = useState([]); 
  const [solvedGrid, setSolvedGrid] = useState([]);
  
  const [timer, setTimer] = useState(0);
  const [difficulty, setDifficulty] = useState('KOLAY');
  
  // Oyun Durumları
  const [isCompleted, setIsCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [score, setScore] = useState(0);

  const [errors, setErrors] = useState({ rows: [], cols: [], regions: [], touching: [] });
  const [currentCycleID, setCurrentCycleID] = useState('');

  const CELL_SIZE = BOARD_SIZE / size;

  // --- BAŞLANGIÇ ---
  useEffect(() => { checkDailyGameStatus(); }, []);

  // --- TIMER ---
  useEffect(() => {
    let interval = null;
    if (!isCompleted && !isLoading && userGrid.length > 0) {
        interval = setInterval(() => setTimer(p => p + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isCompleted, isLoading, userGrid]);

  // --- OTOMATİK KAYIT (APP BACKGROUND) ---
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        if (!isCompleted && userGrid.length > 0) saveGameData();
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, [userGrid, timer, isCompleted]);

  // --- HATA VE BİTİŞ KONTROLÜ ---
  useEffect(() => { 
      if (!isLoading && !isCompleted && userGrid.length > 0 && regions.length > 0) {
          // Logic dosyasından kontrol et
          const result = getQueensErrors(userGrid, regions, size);
          
          setErrors({
              rows: result.rows,
              cols: result.cols,
              regions: result.regions,
              touching: result.touching
          });

          // Eğer tamamlandıysa
          if (result.isComplete) {
              handleWin();
          }
      }
  }, [userGrid]);

  // --- GÜNLÜK OYUN YÖNETİMİ ---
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
      const savedData = await AsyncStorage.getItem('daily_queen_state');
      
      if (savedData) {
        const parsed = JSON.parse(savedData);
        // Gün değişmişse veya veri bozuksa yeni oyun
        if (parsed.cycleID !== todayID || !parsed.userGrid || parsed.userGrid.length === 0) {
            startDailyGame(todayID);
        } else {
          setRegions(parsed.regions);
          setUserGrid(parsed.userGrid);
          setSolvedGrid(parsed.solvedGrid);
          setSize(parsed.size);
          setDifficulty(parsed.difficulty);
          setTimer(parsed.timer);
          
          if (parsed.isCompleted) {
              setScore(parsed.score || 0);
              setIsCompleted(true);
          } else {
              setScore(0);
              setIsCompleted(false);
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
        const data = generateQueens(null, cycleID); // Zorluğu otomatik seçer
        setRegions(data.regions);
        setSolvedGrid(data.solvedGrid);
        setSize(data.size);
        setDifficulty(data.difficulty);
        setUserGrid(Array(data.size).fill().map(() => Array(data.size).fill(0)));
        setTimer(0);
        setScore(0);
        setIsCompleted(false);
        setErrors({ rows: [], cols: [], regions: [], touching: [] });
        setIsLoading(false);
        
        saveGameData(cycleID, data.regions, data.solvedGrid, data.size, data.difficulty, Array(data.size).fill().map(() => Array(data.size).fill(0)), 0, false, 0);
    }, 100);
  };

  const saveGameData = async (cID=currentCycleID, r=regions, sg=solvedGrid, s=size, d=difficulty, ug=userGrid, t=timer, ic=isCompleted, sc=score) => {
    const gameState = { cycleID: cID, regions: r, solvedGrid: sg, size: s, difficulty: d, userGrid: ug, timer: t, isCompleted: ic, score: sc };
    await AsyncStorage.setItem('daily_queen_state', JSON.stringify(gameState));
  };

  const handleWin = async () => {
      // 1. Puan Hesapla
      const calculatedScore = calculateQueensScore(difficulty, timer);
      setScore(calculatedScore);
      setIsCompleted(true);

      // 2. Durumu Kaydet
      await saveGameData(currentCycleID, regions, solvedGrid, size, difficulty, userGrid, timer, true, calculatedScore);
      
      // 3. Global Puan Güncelle
      await updateUserScore(calculatedScore);

      // 4. Leaderboard'a Ekle
      try {
          const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
          const userID = await checkUserIdentity();
          
          const newScore = { 
              id: Date.now(), 
              user_id: userID,
              name: nickname, 
              score: calculatedScore, 
              time: formatTime(timer), 
              rawTime: timer, 
              difficulty: difficulty, 
              date: new Date().toLocaleDateString() 
          };
          
          const existing = await AsyncStorage.getItem('leaderboard_queen');
          let scores = existing ? JSON.parse(existing) : [];
          scores.push(newScore);
          scores.sort((a, b) => b.score - a.score); // Puana göre sırala
          if(scores.length > 50) scores = scores.slice(0, 50);
          
          await AsyncStorage.setItem('leaderboard_queen', JSON.stringify(scores));
      } catch(e) { console.log(e); }
  };

  // --- DOKUNMATİK YÖNETİMİ ---
  const lastModifiedRef = useRef(null);

  const panResponder = useMemo(() => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => { if (isCompleted) return; handleGesture(evt, true); },
      onPanResponderMove: (evt) => { if (isCompleted) return; handleGesture(evt, false); },
      onPanResponderRelease: () => { lastModifiedRef.current = null; }
    }), 
    [userGrid, size, isCompleted] 
  );

  const handleGesture = (evt, isTap) => {
    if (!userGrid || userGrid.length === 0) return;

    const { locationX, locationY } = evt.nativeEvent;
    const calculatedCellSize = BOARD_SIZE / size;
    const col = Math.floor(locationX / calculatedCellSize);
    const row = Math.floor(locationY / calculatedCellSize);

    if (row < 0 || row >= size || col < 0 || col >= size) return;
    if (!userGrid[row]) return;

    const cellKey = `${row}-${col}`;
    if (!isTap && lastModifiedRef.current === cellKey) return;

    const currentVal = userGrid[row][col];

    if (isTap) {
        // Döngü: Boş(0) -> X(2) -> Queen(1) -> Boş(0)
        let nextVal = 0;
        if (currentVal === 0) nextVal = 2;      
        else if (currentVal === 2) nextVal = 1; 
        else nextVal = 0;                       
        
        updateCell(row, col, nextVal);
        lastModifiedRef.current = cellKey;
    } else {
        // Sürüklerken sadece boş yerlere X(2) koy
        if (currentVal === 0) {
            updateCell(row, col, 2);
            lastModifiedRef.current = cellKey;
        }
    }
  };

  const updateCell = (r, c, val) => {
      const newGrid = userGrid.map(row => [...row]);
      newGrid[r][c] = val;
      setUserGrid(newGrid);
  };

  const formatTime = (s) => `${Math.floor(s/60)<10?'0':''}${Math.floor(s/60)}:${s%60<10?'0':''}${s%60}`;

  const renderCell = (r, c) => {
      if (!regions || !regions[r]) return null;
      
      const regId = regions[r][c];
      const val = (userGrid[r] && userGrid[r][c]) ? userGrid[r][c] : 0;
      const bgColor = REGION_COLORS[regId % REGION_COLORS.length] || '#FFF';
      
      const key = `${r}-${c}`;
      const isError = errors.rows.includes(key) || errors.cols.includes(key) || errors.regions.includes(key) || errors.touching.includes(key);

      let content = null;
      if (val === 1) content = <Text style={{fontSize: CELL_SIZE*0.6}}>👑</Text>;
      if (val === 2) content = <Ionicons name="close" size={CELL_SIZE*0.5} color="#888" />;

      return (
          <View 
            key={key} 
            style={[
                styles.cell, 
                { 
                    width: CELL_SIZE, height: CELL_SIZE, 
                    backgroundColor: isError ? ERROR_COLOR : bgColor,
                    borderColor: isError ? '#B91C1C' : 'rgba(0,0,0,0.05)'
                }
            ]}
            pointerEvents="none" 
          >
             {content}
          </View>
      );
  };

  if (isLoading || !userGrid || userGrid.length === 0) {
      return <View style={styles.center}><ActivityIndicator size="large" color={THEME.primary}/></View>;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      
      {/* HEADER */}
      <View style={styles.header}>
        {/* SOL KISIM: Başlık ve Zorluk */}
        <View>
            <Text style={styles.title}>Queen</Text>
            <View style={styles.badge}><Text style={styles.badgeText}>{difficulty}</Text></View>
        </View>

        {/* SAĞ KISIM: Süre ve Puan (Yan Yana) */}
        <View style={styles.statsContainer}>
            <View style={styles.statBox}>
                <Ionicons name="time" size={16} color="#555"/>
                <Text style={styles.statText}>{formatTime(timer)}</Text>
            </View>
            <View style={[styles.statBox, {backgroundColor: '#FFFBEB', marginLeft: 8}]}>
                <Ionicons name="trophy" size={16} color={THEME.gold}/>
                <Text style={[styles.statText, {color: '#B45309'}]}>
                    {/* DÜZELTME: Oyun bitmemişse 0, bitmişse gerçek skor */}
                    {isCompleted ? score : 0}
                </Text>
            </View>
        </View>
      </View>

      <View style={styles.scoreBar}>
          <Text style={styles.scoreLabel}>PUAN</Text>
          <Text style={styles.scoreValue}>
              {/* DÜZELTME: Burada da sadece bitince puan göster */}
              {isCompleted ? score : 0}
          </Text>
      </View>

      {/* OYUN ALANI */}
      <View style={styles.boardContainer}>
         <View 
            style={{ width: BOARD_SIZE, height: BOARD_SIZE }}
            {...panResponder.panHandlers}
         >
            {Array(size).fill().map((_, r) => (
                <View key={r} style={styles.row}>
                    {Array(size).fill().map((_, c) => renderCell(r, c))}
                </View>
            ))}
         </View>
      </View>

      {/* KONTROLLER */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.resetBtn} onPress={() => {
             Alert.alert("Sıfırla", "Baştan başlamak istiyor musun?", [
                 {text:"Hayır", style:"cancel"},
                 {text:"Evet", onPress:() => setUserGrid(Array(size).fill().map(() => Array(size).fill(0)))}
             ])
        }}>
            <Ionicons name="refresh-outline" size={22} color="#DC2626" style={{marginRight:8}} />
            <Text style={styles.resetText}>Temizle</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hint}>Dokun: X / 👑 • Sürükle: X Koy</Text>

      {/* --- MODAL (ÖZET EKRANI) --- */}
      {isCompleted && (
        <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
            <View style={[styles.modalContent, {borderTopWidth:5, borderTopColor:THEME.gold}]}>
                <Text style={{fontSize:60, marginBottom:10}}>👑</Text>
                <Text style={styles.modalTitle}>Mükemmel!</Text>
                <Text style={styles.modalSubtitle}>Kraliçeler yerlerine ulaştı.</Text>
                
                {/* DETAY KARTI */}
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

                {/* BÜYÜK SKOR */}
                <Text style={styles.scoreLabelMini}>TOPLAM PUAN</Text>
                <Text style={styles.modalScore}>{score}</Text>

                {/* BUTONLAR */}
                <View style={styles.modalActions}>
                    <TouchableOpacity 
                        style={[styles.modalBtn, {backgroundColor: THEME.primary}]} 
                        // Önemli: Leaderboard'a 'Queen' parametresiyle git
                        onPress={()=>navigation.navigate('Leaderboard', { game: 'Queen' })}>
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
  container: { flex: 1, backgroundColor: THEME.bg, paddingTop: 50, alignItems: 'center' },
  center: { flex: 1, justifyContent: 'center' },
  
  header: { width: BOARD_SIZE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  title: { fontSize: 32, fontWeight: '800', color: THEME.textDark },
  badge: { backgroundColor: THEME.surface, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start', marginTop:4, borderWidth:1, borderColor:'#E5E7EB' },
  badgeText: { fontSize: 12, fontWeight: 'bold', color: THEME.textLight },
  
  statsContainer: { flexDirection: 'row' },
  statBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth:1, borderColor:'#E5E7EB' },
  statText: { marginLeft: 5, fontWeight: 'bold', fontFamily: 'monospace', fontSize: 16, color: THEME.textDark },
  
  scoreBar: { width: BOARD_SIZE, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8F9FD', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: '#E5E7EB' },
  scoreLabel: { fontSize: 12, fontWeight: 'bold', color: '#64748B', letterSpacing: 1 },
  scoreValue: { fontSize: 18, fontWeight: 'bold', color: '#1E293B', fontFamily: 'monospace' },

  boardContainer: { 
      borderWidth: 2, borderColor: '#333', borderRadius: 8, overflow: 'hidden',
      backgroundColor: '#FFF', shadowColor: "#000", shadowOffset: {width:0, height:4}, shadowOpacity:0.1, shadowRadius:5, elevation:5
  },
  row: { flexDirection: 'row' },
  cell: { justifyContent: 'center', alignItems: 'center', borderWidth: 0.5 },
  
  controls: { flexDirection: 'row', marginTop: 30 },
  resetBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 16, borderWidth:1, borderColor: '#E5E7EB', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  resetText: { fontSize: 16, fontWeight: 'bold', color: '#DC2626' },
  hint: { marginTop: 20, color: THEME.textLight, textAlign: 'center', fontSize: 12 },

  // --- MODAL STİLLERİ ---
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