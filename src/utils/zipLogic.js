import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

const RULES = {
    BASE_POINTS: 800,
    TARGET_TIME: 180, // 3 dakika
    FULL_GRID_BONUS: 200 // Tüm kareleri doldurursa ekstra puan
};

// --- PUAN HESAPLAMA ---
export const calculateZipScore = (timeSeconds, isFullGrid) => {
    let score = RULES.BASE_POINTS;

    // Süre Bonusu
    if (timeSeconds < RULES.TARGET_TIME) {
        score += (RULES.TARGET_TIME - timeSeconds) * 2;
    } else {
        const penalty = (timeSeconds - RULES.TARGET_TIME);
        score -= Math.min(penalty, 300);
    }

    // Full Grid Bonusu
    if (isFullGrid) {
        score += RULES.FULL_GRID_BONUS;
    }

    return Math.floor(Math.max(0, score));
};

// --- TAMAMLANMA KONTROLÜ ---
export const checkZipCompletion = (userPath, maxNumber, gridSize) => {
    // 1. Son sayıya ulaşıldı mı?
    if (userPath.length === 0) return false;
    const lastNode = userPath[userPath.length - 1];
    
    // Eğer kullanıcının geldiği son nokta, hedeflenen max sayı ise bitmiştir.
    const isTargetReached = lastNode.val === maxNumber;
    
    // 2. Grid tamamen dolu mu? (Bonus için kontrol)
    const isFullGrid = userPath.length >= (gridSize * gridSize * 0.9); // %90 üzeri doluluk iyi

    return {
        isCompleted: isTargetReached,
        isFullGrid: isFullGrid
    };
};

// --- KİMLİK ---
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