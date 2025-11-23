let seedValue = 1;

export const setSeed = (seed) => {
  let hash = 0;
  let str = seed.toString();
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  seedValue = Math.abs(hash);
};

export const seededRandom = () => {
  const x = Math.sin(seedValue++) * 10000;
  return x - Math.floor(x);
};