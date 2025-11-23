import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

// --- 1. PUANLAMA AYARLARI ---
const RULES = {
  KOLAY: { basePoints: 50 },
  ORTA:  { basePoints: 100 },
  ZOR:   { basePoints: 150 }
};

// --- 2. HAREKET PUANI HESAPLAMA ---
/**
 * @param {string} difficulty - Zorluk seviyesi (KOLAY, ORTA, ZOR)
 * @param {number} timeSeconds - Geçen süre
 * @param {number} completions - Bu hamle ile tamamlanan set sayısı (satır/sütun/blok)
 * @param {boolean} isHint - İpucu kullanıldı mı?
 */
export const calculateMovePoints = (difficulty, timeSeconds, completions, isHint) => {
  const level = difficulty ? difficulty.toUpperCase() : 'ORTA';
  const settings = RULES[level] || RULES.ORTA;
  const base = settings.basePoints;

  // Zaman Cezası: Süre geçtikçe kazanılacak puan azalır (Min %10)
  let timeFactor = 1.0;
  if (!isHint) {
      const decayPerMinute = 0.02; // Her dakika %2 puan düşer
      const minutesPassed = Math.floor(timeSeconds / 60);
      timeFactor = Math.max(0.1, 1 - (minutesPassed * decayPerMinute));
  }

  // Temel Puan
  const movePoints = Math.floor(base * timeFactor);

  // Kombo Bonusu (Bir sayı koyunca satır/sütun tamamlanırsa)
  let bonusPoints = 0;
  if (completions === 1) bonusPoints = base * 5;      // Harika!
  else if (completions === 2) bonusPoints = base * 10; // Mükemmel!
  else if (completions >= 3) bonusPoints = base * 15;  // İnanılmaz!

  return movePoints + bonusPoints;
};

// --- 3. FİNAL SKORU ---
export const calculateFinalScore = (currentScore) => {
    const VICTORY_BONUS = 500; // Oyunu bitirme ödülü
    return currentScore + VICTORY_BONUS;
};

// --- 4. KULLANICI KİMLİĞİ YÖNETİMİ ---
/**
 * Cihazda kayıtlı UUID var mı bakar, yoksa oluşturur.
 * Bu ID, liderlik tablosu için benzersiz anahtardır.
 */
export const checkUserIdentity = async () => {
  try {
    let userId = await AsyncStorage.getItem('user_id');
    
    if (!userId) {
      // Eğer ID yoksa yeni oluştur
      userId = Crypto.randomUUID();
      await AsyncStorage.setItem('user_id', userId);
    }
    
    return userId;
  } catch (e) {
    console.error("Kimlik oluşturma hatası:", e);
    // Hata durumunda geçici bir ID dön
    return 'guest-' + Date.now();
  }
};