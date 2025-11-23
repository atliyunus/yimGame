import AsyncStorage from '@react-native-async-storage/async-storage';

const USER_STORAGE_KEY = 'user_profile';

// Kullanıcı Profilini Getir
export const getUserProfile = async () => {
  try {
    const jsonValue = await AsyncStorage.getItem(USER_STORAGE_KEY);
    // Eğer profil varsa döndür, yoksa sıfırdan oluştur
    return jsonValue != null ? JSON.parse(jsonValue) : { totalScore: 0, level: 1 };
  } catch (e) {
    return { totalScore: 0, level: 1 };
  }
};

// Puan Ekleme Fonksiyonu (Sudoku bittiğinde çağrılacak)
export const updateUserScore = async (pointsToAdd) => {
  try {
    const profile = await getUserProfile();
    
    const newScore = (profile.totalScore || 0) + pointsToAdd;
    // Basit Seviye Mantığı: Her 2000 puanda 1 level
    const newLevel = Math.floor(newScore / 2000) + 1;

    const updatedProfile = {
      ...profile,
      totalScore: newScore,
      level: newLevel
    };

    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedProfile));
    console.log("Global Puan Güncellendi:", newScore);
    return updatedProfile;
  } catch (e) {
    console.error("Puan güncelleme hatası", e);
  }
};