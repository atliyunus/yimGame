// utils/queensGenerator.js

import { seededRandom, setSeed } from './seededRandom';

const SIZES = {
  KOLAY: 6,
  ORTA: 8,
  ZOR: 9 // veya 10
};

export const generateQueens = (difficulty, dateSeed) => {
  // 1. Seed'i ayarla (Günlük oyun için tarih, normal oyun için rastgele)
  if (dateSeed) {
      setSeed(dateSeed);
  } else {
      setSeed(Date.now());
  }

  // 2. Zorluk Belirle
  let selectedDifficulty = difficulty;
  if (!selectedDifficulty || !SIZES[selectedDifficulty]) {
    const levels = ['KOLAY', 'ORTA', 'ORTA', 'ZOR'];
    selectedDifficulty = levels[Math.floor(seededRandom() * levels.length)];
  }

  const size = SIZES[selectedDifficulty];
  let grid = [];
  let regions = [];
  
  // 3. Kraliçeleri Yerleştir (Backtracking ile geçerli bir çözüm bul)
  let attempts = 0;
  while(attempts < 5000) {
      grid = Array(size).fill().map(() => Array(size).fill(0));
      if(solveNQueens(grid, 0, size)) break;
      attempts++;
  }

  // 4. Bölgeleri Oluştur
  regions = Array(size).fill().map(() => Array(size).fill(-1));
  
  let queens = [];
  for(let r=0; r<size; r++) {
      for(let c=0; c<size; c++) {
          if(grid[r][c] === 1) queens.push({r, c});
      }
  }

  // Her kraliçeyi bir bölgenin lideri yap (Çekirdekler)
  queens.forEach((q, index) => {
      if(regions[q.r]) regions[q.r][q.c] = index;
  });

  // Bölgeleri Rastgele Genişlet (Region Growing)
  let changes = true;
  let loopCount = 0;
  
  // Bölgeler tamamen dolana kadar genişlet
  while(loopCount < 2000) { 
      changes = false;
      loopCount++;
      
      // Rastgele bir hücre seç
      let r = Math.floor(seededRandom() * size);
      let c = Math.floor(seededRandom() * size);
      
      // Eğer hücre boşsa (-1), dolu bir komşusunun rengini al
      if (regions[r][c] === -1) {
          const neighbors = [
              {r:r-1, c}, {r:r+1, c}, {r, c:c-1}, {r, c:c+1}
          ].filter(n => n.r>=0 && n.r<size && n.c>=0 && n.c<size && regions[n.r][n.c] !== -1);
          
          if (neighbors.length > 0) {
              const chosen = neighbors[Math.floor(seededRandom() * neighbors.length)];
              regions[r][c] = regions[chosen.r][chosen.c];
              changes = true;
          }
      }

      // Tüm hücreler doldu mu kontrol et (optimizasyon için arada bir yapılabilir)
      if (loopCount % 50 === 0) {
          let hasEmpty = false;
          for(let i=0; i<size; i++) for(let j=0; j<size; j++) if(regions[i][j] === -1) hasEmpty = true;
          if(!hasEmpty) break;
      }
  }

  // Kalan boşlukları (varsa) temizle (En yakın bölgeye ata veya 0'a eşitle)
  for(let r=0; r<size; r++) {
      for(let c=0; c<size; c++) {
          if (regions[r][c] === -1) {
             regions[r][c] = 0;
          }
      }
  }

  return {
      regions: regions,
      solvedGrid: grid,
      size: size,
      difficulty: selectedDifficulty
  };
};

// -- YARDIMCI: N-Queens Çözücü (Star Battle Kurallarına Göre) --
function solveNQueens(board, col, n) {
    if (col >= n) return true;
    
    // Satırları karıştır ki her seferinde farklı bulmaca çıksın
    let rows = Array.from({length: n}, (_, i) => i).sort(() => seededRandom() - 0.5);

    for (let row of rows) {
        if (isSafe(board, row, col, n)) {
            board[row][col] = 1;
            if (solveNQueens(board, col + 1, n)) return true;
            board[row][col] = 0; // Backtrack
        }
    }
    return false;
}

// Bir kraliçe konulabilir mi? (Satır, Sütun ve KOMŞULUK kontrolü)
function isSafe(board, row, col, n) {
    // 1. Sol taraftaki sütunları kontrol et (Aynı satırda var mı?)
    for (let i = 0; i < col; i++) if (board[row][i]) return false;

    // 2. Çapraz ve Yan yana temas kontrolü (Star Battle kuralı: Kraliçeler birbirine dokunamaz)
    const neighbors = [
        {r: row-1, c: col-1}, {r: row-1, c: col}, {r: row-1, c: col+1},
        {r: row, c: col-1},                       {r: row, c: col+1},
        {r: row+1, c: col-1}, {r: row+1, c: col}, {r: row+1, c: col+1}
    ];
    
    for(let nb of neighbors) {
        if(nb.r >= 0 && nb.r < n && nb.c >= 0 && nb.c < n) {
            // Sadece daha önce yerleştirilmiş sütunlara bakmak yeterli (sol taraf)
            // Ama basitlik için grid'e bakıyoruz, henüz sağ taraf boş olduğu için sorun yok.
            if(board[nb.r][nb.c] === 1) return false;
        }
    }
    return true;
}