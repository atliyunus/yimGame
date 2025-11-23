import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    AppState,
    Dimensions,
    StatusBar,
    StyleSheet, Text,
    TouchableOpacity,
    View
} from 'react-native';

import { updateUserScore } from '../utils/userModel';
import { generateWordIt } from '../utils/wordItGenerator';
import { calculateWordItScore, checkUserIdentity, checkWord, updateKeyboardState } from '../utils/wordItLogic';

const { width } = Dimensions.get('window');
const BOARD_WIDTH = width - 40;
const CELL_SIZE = BOARD_WIDTH / 5 - 6; // Aradaki boşlukları düşünerek hesapla

const THEME = {
  bg: '#F8F9FD',
  surface: '#FFFFFF',
  textDark: '#1E293B',
  correct: '#6AAA64', // Wordle Yeşili
  present: '#C9B458', // Wordle Sarısı
  absent: '#787C7E',  // Wordle Grisi
  border: '#D3D6DA',
  gold: '#FFD700',
  primary: '#00B894'
};

const KEYS = [
  ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
  ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', '⌫']
];

export default function WordItScreen({ navigation }) {
  // Oyun State'leri
  const [targetWord, setTargetWord] = useState('');
  const [guesses, setGuesses] = useState(Array(6).fill('')); // 6 satırlık tahminler
  const [rowResults, setRowResults] = useState(Array(6).fill(null)); // Her satırın renk sonuçları
  const [currentRow, setCurrentRow] = useState(0);
  const [currentGuess, setCurrentGuess] = useState('');
  const [keyboardState, setKeyboardState] = useState({}); // Harflerin renkleri

  // Genel State'ler
  const [timer, setTimer] = useState(0);
  const [score, setScore] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [gameStatus, setGameStatus] = useState('PLAYING'); // PLAYING, WON, LOST
  const [isLoading, setIsLoading] = useState(true);
  const [currentCycleID, setCurrentCycleID] = useState('');

  // --- BAŞLANGIÇ ---
  useEffect(() => { checkDailyGameStatus(); }, []);

  // --- TIMER ---
  useEffect(() => {
    let interval = null;
    if (!isCompleted && !isLoading && targetWord) {
        interval = setInterval(() => setTimer(p => p + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isCompleted, isLoading, targetWord]);

  // --- BACKGROUND SAVE ---
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        if (!isCompleted && targetWord) saveGameData();
      }
      appState.current = nextAppState;
    });
    return () => subscription.remove();
  }, [guesses, currentRow, isCompleted]);

  // --- GÜNLÜK KONTROL ---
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
      const savedData = await AsyncStorage.getItem('daily_wordit_state');

      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed.cycleID !== todayID) {
            startDailyGame(todayID);
        } else {
            // Verileri Yükle
            setTargetWord(parsed.targetWord);
            setGuesses(parsed.guesses);
            setRowResults(parsed.rowResults);
            setCurrentRow(parsed.currentRow);
            setKeyboardState(parsed.keyboardState);
            setTimer(parsed.timer);
            setGameStatus(parsed.gameStatus);
            
            if (parsed.isCompleted) {
                setScore(parsed.score || 0);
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
      const { word } = generateWordIt(cycleID);
      // DEBUG İÇİN: console.log("HEDEF KELİME:", word); 
      setTargetWord(word);
      setGuesses(Array(6).fill(''));
      setRowResults(Array(6).fill(null));
      setCurrentRow(0);
      setCurrentGuess('');
      setKeyboardState({});
      setTimer(0);
      setScore(0);
      setIsCompleted(false);
      setGameStatus('PLAYING');
      setIsLoading(false);
      saveGameData(cycleID, word, Array(6).fill(''), Array(6).fill(null), 0, {}, 0, false, 0, 'PLAYING');
  };

  const saveGameData = async (cID=currentCycleID, tw=targetWord, g=guesses, rr=rowResults, cr=currentRow, ks=keyboardState, t=timer, ic=isCompleted, sc=score, gs=gameStatus) => {
    const gameState = { 
        cycleID: cID, targetWord: tw, guesses: g, rowResults: rr, 
        currentRow: cr, keyboardState: ks, timer: t, isCompleted: ic, score: sc, gameStatus: gs 
    };
    await AsyncStorage.setItem('daily_wordit_state', JSON.stringify(gameState));
  };

  // --- OYUN MANTIĞI ---
  const handleKeyPress = (key) => {
      if (isCompleted || isLoading) return;

      if (key === '⌫') {
          setCurrentGuess(prev => prev.slice(0, -1));
      } else if (key === 'ENTER') {
          submitGuess();
      } else {
          if (currentGuess.length < 5) {
              setCurrentGuess(prev => prev + key);
          }
      }
  };

  const submitGuess = () => {
      if (currentGuess.length !== 5) {
          Alert.alert("Eksik Harf", "Lütfen 5 harfli bir kelime girin.");
          return;
      }
      
      // Kelime listesinde var mı kontrolü (Opsiyonel: generateWordIt içindeki listeden bakılır)
     // if (!isValidWord(currentGuess)) {
     //     Alert.alert("Geçersiz Kelime", "Bu kelime sözlüğümüzde yok.");
     //     return;
    //  }

      // 1. Kontrol Et (Renkleri bul)
      const result = checkWord(currentGuess, targetWord);
      
      // 2. State Güncelle
      const newGuesses = [...guesses];
      newGuesses[currentRow] = currentGuess;
      setGuesses(newGuesses);

      const newRowResults = [...rowResults];
      newRowResults[currentRow] = result;
      setRowResults(newRowResults);

      // 3. Klavye Renklerini Güncelle
      const newKeyboardState = updateKeyboardState(keyboardState, result);
      setKeyboardState(newKeyboardState);

      // 4. Kazanma/Kaybetme Kontrolü
      if (currentGuess === targetWord) {
          handleWin(currentRow);
      } else if (currentRow === 5) {
          handleLoss();
      } else {
          // Devam
          setCurrentRow(prev => prev + 1);
          setCurrentGuess('');
          // Ara kayıt
          saveGameData(currentCycleID, targetWord, newGuesses, newRowResults, currentRow + 1, newKeyboardState, timer, false, 0, 'PLAYING');
      }
  };

  const handleWin = async (rowIdx) => {
      const finalScore = calculateWordItScore(rowIdx, timer);
      setScore(finalScore);
      setIsCompleted(true);
      setGameStatus('WON');

      await saveGameData(currentCycleID, targetWord, guesses, rowResults, currentRow, keyboardState, timer, true, finalScore, 'WON');
      await updateUserScore(finalScore);
      
      // Leaderboard
      saveLeaderboard(finalScore);
  };

  const handleLoss = async () => {
      setScore(0); // Kaybedince puan yok
      setIsCompleted(true);
      setGameStatus('LOST');
      
      await saveGameData(currentCycleID, targetWord, guesses, rowResults, currentRow, keyboardState, timer, true, 0, 'LOST');
      
      // Kaybetse bile leaderboard'a 0 puanla ekleyebiliriz veya eklemeyiz.
      // Genelde sadece kazananlar eklenir ama katılımı göstermek için 0 da eklenebilir.
  };

  const saveLeaderboard = async (finalScore) => {
      try {
          const nickname = await AsyncStorage.getItem('user_nickname') || 'Misafir';
          const userID = await checkUserIdentity();
          const newEntry = { id: Date.now(), user_id: userID, name: nickname, score: finalScore, time: formatTime(timer), rawTime: timer, date: new Date().toLocaleDateString() };
          
          const existing = await AsyncStorage.getItem('leaderboard_wordit');
          let scores = existing ? JSON.parse(existing) : [];
          scores.push(newEntry);
          scores.sort((a, b) => b.score - a.score);
          if(scores.length > 50) scores = scores.slice(0, 50);
          await AsyncStorage.setItem('leaderboard_wordit', JSON.stringify(scores));
      } catch(e) {}
  };

  const formatTime = (s) => `${Math.floor(s/60)<10?'0':''}${Math.floor(s/60)}:${s%60<10?'0':''}${s%60}`;

  // --- RENDER ---
  if (isLoading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg} />
      
      {/* HEADER */}
      <View style={styles.header}>
         <View>
             <Text style={styles.title}>WordIt</Text>
             <Text style={styles.subtitle}>Günün Kelimesini Bul</Text>
         </View>
         <View style={styles.timerBox}>
             <Ionicons name="time" size={18} color="#555"/>
             <Text style={styles.timerText}>{formatTime(timer)}</Text>
         </View>
      </View>

      {/* GRID */}
      <View style={styles.gridContainer}>
          {guesses.map((word, rowIndex) => {
              // Eğer bu satır şu an yazılan satırsa, `currentGuess`i göster
              // Eğer geçmiş satırsa `word`ü göster
              const displayWord = rowIndex === currentRow ? currentGuess : word;
              const result = rowResults[rowIndex];

              return (
                  <View key={rowIndex} style={styles.row}>
                      {Array(5).fill(null).map((_, colIndex) => {
                          const letter = displayWord[colIndex] || '';
                          let cellStyle = styles.cell;
                          let textStyle = styles.cellText;

                          // Renklendirme (Sadece bitmiş satırlar için)
                          if (result && result[colIndex]) {
                              const status = result[colIndex].status;
                              if (status === 'correct') { cellStyle = {...cellStyle, backgroundColor: THEME.correct, borderColor: THEME.correct}; textStyle = {...textStyle, color:'#FFF'}; }
                              else if (status === 'present') { cellStyle = {...cellStyle, backgroundColor: THEME.present, borderColor: THEME.present}; textStyle = {...textStyle, color:'#FFF'}; }
                              else if (status === 'absent') { cellStyle = {...cellStyle, backgroundColor: THEME.absent, borderColor: THEME.absent}; textStyle = {...textStyle, color:'#FFF'}; }
                          } else if (letter) {
                              // Harf girilmiş ama onaylanmamış (Aktif satır)
                              cellStyle = {...cellStyle, borderColor: '#888'};
                          }

                          return (
                              <View key={colIndex} style={cellStyle}>
                                  <Text style={textStyle}>{letter}</Text>
                              </View>
                          );
                      })}
                  </View>
              );
          })}
      </View>

      {/* KLAVYE */}
      <View style={styles.keyboardContainer}>
          {KEYS.map((row, i) => (
              <View key={i} style={styles.keyRow}>
                  {row.map((key) => {
                      const status = keyboardState[key];
                      let keyBg = '#D3D6DA';
                      let keyColor = '#000';

                      if (status === 'correct') { keyBg = THEME.correct; keyColor = '#FFF'; }
                      else if (status === 'present') { keyBg = THEME.present; keyColor = '#FFF'; }
                      else if (status === 'absent') { keyBg = THEME.absent; keyColor = '#FFF'; }
                      
                      const isSpecial = key === 'ENTER' || key === '⌫';

                      return (
                          <TouchableOpacity 
                              key={key} 
                              style={[styles.key, { backgroundColor: keyBg, flex: isSpecial ? 1.5 : 1 }]}
                              onPress={() => handleKeyPress(key)}
                          >
                              {key === '⌫' ? 
                                  <Ionicons name="backspace-outline" size={20} color={keyColor}/> : 
                                  <Text style={[styles.keyText, {color: keyColor, fontSize: isSpecial ? 12 : 16}]}>{key}</Text>
                              }
                          </TouchableOpacity>
                      );
                  })}
              </View>
          ))}
      </View>

      {/* MODAL (ÖZET EKRANI) */}
      {isCompleted && (
        <BlurView intensity={30} tint="light" style={styles.overlayContainer}>
            <View style={[styles.modalContent, {borderTopWidth:5, borderTopColor: gameStatus==='WON' ? THEME.gold : THEME.absent}]}>
                <Text style={{fontSize:60, marginBottom:10}}>{gameStatus === 'WON' ? '🎉' : '😔'}</Text>
                <Text style={styles.modalTitle}>{gameStatus === 'WON' ? 'Tebrikler!' : 'Üzgünüm'}</Text>
                <Text style={styles.modalSubtitle}>
                    {gameStatus === 'WON' ? 'Kelimeyi başarıyla buldun.' : `Doğru Kelime: ${targetWord}`}
                </Text>

                {gameStatus === 'WON' && (
                    <>
                        <View style={styles.resultCard}>
                            <View style={styles.resultItem}>
                                <Text style={styles.resultLabel}>DENEME</Text>
                                <Text style={styles.resultValue}>{currentRow + 1}</Text>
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
                        onPress={()=>navigation.navigate('Leaderboard', { game: 'WordIt' })}>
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
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    
    header: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 20 },
    title: { fontSize: 28, fontWeight: '800', color: THEME.textDark },
    subtitle: { fontSize: 12, color: '#64748B' },
    timerBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E2E8F0', padding: 8, borderRadius: 12 },
    timerText: { marginLeft: 5, fontWeight: 'bold', fontFamily: 'monospace' },

    gridContainer: { flex: 1, justifyContent: 'center' },
    row: { flexDirection: 'row', marginBottom: 6 },
    cell: { width: CELL_SIZE, height: CELL_SIZE, borderWidth: 2, borderColor: THEME.border, marginHorizontal: 3, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' },
    cellText: { fontSize: 28, fontWeight: 'bold', color: THEME.textDark },

    keyboardContainer: { width: '100%', paddingHorizontal: 5, paddingBottom: 30 },
    keyRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 6 },
    key: { height: 50, backgroundColor: '#D3D6DA', borderRadius: 4, marginHorizontal: 2, justifyContent: 'center', alignItems: 'center', flex: 1 },
    keyText: { fontWeight: 'bold' },

    // Modal Stilleri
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