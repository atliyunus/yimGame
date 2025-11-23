import { seededRandom, setSeed } from './seededRandom';

const GRID_SIZE = 7;

export const generateZip = (cycleID) => {
    if (cycleID) setSeed(cycleID);
    else setSeed(Date.now());

    // 1. Boş Grid Oluştur
    let grid = Array(GRID_SIZE).fill().map(() => Array(GRID_SIZE).fill(0));
    let path = [];

    // 2. Rastgele Başlangıç Noktası
    let r = Math.floor(seededRandom() * GRID_SIZE);
    let c = Math.floor(seededRandom() * GRID_SIZE);
    let counter = 1;

    grid[r][c] = counter;
    path.push({ r, c, val: counter });

    // 3. Yılan Oluştur (Mümkün olduğunca uzun bir yol bulmaya çalış)
    let attempts = 0;
    while (attempts < 100) { // Sonsuz döngü koruması
        const neighbors = [
            { r: r - 1, c }, { r: r + 1, c }, { r, c: c - 1 }, { r, c: c + 1 }
        ].filter(n => 
            n.r >= 0 && n.r < GRID_SIZE && 
            n.c >= 0 && n.c < GRID_SIZE && 
            grid[n.r][n.c] === 0
        );

        if (neighbors.length === 0) break; // Gidecek yer kalmadı

        // Rastgele bir komşu seç
        const next = neighbors[Math.floor(seededRandom() * neighbors.length)];
        r = next.r;
        c = next.c;
        counter++;
        grid[r][c] = counter;
        path.push({ r, c, val: counter });
    }

    // 4. Sabit Sayıları Belirle (Checkpoints)
    // Başlangıç, Bitiş ve aradaki bazı sayıları tut, diğerlerini 0 yap.
    // Zorluk ayarı: Ne kadar çok sayı silersek o kadar zor olur.
    // Şimdilik her 3 veya 4 sayıda bir checkpoint bırakalım.
    
    const fixedNumbers = {}; // { "0-0": 1, "0-3": 5 } formatında
    const frequency = 4; // Her 4 karede bir ipucu ver

    path.forEach((p) => {
        // 1 (Başlangıç), Son sayı ve aradakiler
        if (p.val === 1 || p.val === counter || p.val % frequency === 1) {
            fixedNumbers[`${p.r}-${p.c}`] = p.val;
        }
    });

    return {
        initialFixed: fixedNumbers, // Sadece sabitler
        maxNumber: counter,         // Ulaşılması gereken son sayı
        size: GRID_SIZE,
        solvedPath: path            // Çözüm (gerekirse ipucu için)
    };
};