import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

// --- 1. PUANLAMA KURALLARI ---
// WordIt'te sıra çok önemlidir. Erken bilmek büyük puan getirir.
const ROW_MULTIPLIERS = [6, 5, 4, 3, 2, 1]; // 1. satırda bilirse x6
const BASE_POINTS = 500;
const TIME_BONUS_LIMIT = 300; // 5 dakika (300 saniye)

export const calculateWordItScore = (rowIndex, timeSeconds) => {
    // 1. Satır Puanı
    const rowScore = BASE_POINTS * ROW_MULTIPLIERS[rowIndex];
    
    // 2. Zaman Bonusu
    // 5 dakikanın altındaysa, artan her saniye için bonus.
    let timeBonus = 0;
    if (timeSeconds < TIME_BONUS_LIMIT) {
        timeBonus = (TIME_BONUS_LIMIT - timeSeconds) * 2;
    }

    return Math.floor(rowScore + timeBonus);
};

// --- 2. KELİME KONTROL MANTIĞI (Core Logic) ---
/**
 * return: Array of objects { letter: 'A', status: 'correct' | 'present' | 'absent' }
 */
export const checkWord = (guess, target) => {
    const result = Array(5).fill(null).map((_, i) => ({ letter: guess[i], status: 'absent' }));
    const targetArr = target.split('');
    const guessArr = guess.split('');

    // 1. ADIM: Doğru Yerleri (YEŞİL / correct) bul
    // Bunu önce yapıyoruz çünkü sarı harfler kalanlara göre hesaplanır.
    guessArr.forEach((char, i) => {
        if (char === targetArr[i]) {
            result[i].status = 'correct';
            targetArr[i] = null; // Bu harf eşleşti, artık "harcandı"
        }
    });

    // 2. ADIM: Yanlış Yerleri (SARI / present) bul
    guessArr.forEach((char, i) => {
        if (result[i].status !== 'correct') { // Zaten yeşil değilse bak
            const indexInTarget = targetArr.indexOf(char);
            if (indexInTarget !== -1) {
                result[i].status = 'present';
                targetArr[indexInTarget] = null; // Harf harcandı
            }
        }
    });

    return result;
};

// --- 3. KLAVYE DURUMU GÜNCELLEME ---
export const updateKeyboardState = (currentKeyboardState, checkResult) => {
    const newKeyboard = { ...currentKeyboardState };

    checkResult.forEach(({ letter, status }) => {
        const currentStatus = newKeyboard[letter];

        if (status === 'correct') {
            newKeyboard[letter] = 'correct'; // Yeşil her zaman baskındır
        } else if (status === 'present' && currentStatus !== 'correct') {
            newKeyboard[letter] = 'present'; // Sarı, yeşili ezemez
        } else if (status === 'absent' && currentStatus !== 'correct' && currentStatus !== 'present') {
            newKeyboard[letter] = 'absent'; // Gri, hiçbir şeyi ezemez
        }
    });

    return newKeyboard;
};

// --- 4. KİMLİK ---
export const checkUserIdentity = async () => {
    try {
        let userId = await AsyncStorage.getItem('user_id');
        if (!userId) {
            userId = Crypto.randomUUID();
            await AsyncStorage.setItem('user_id', userId);
        }
        return userId;
    } catch (e) {
        return 'guest-' + Date.now();
    }
};