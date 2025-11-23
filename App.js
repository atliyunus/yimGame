import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import HomeScreen from './src/screens/HomeScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen'; // Yeni
import MergeScreen from './src/screens/MergeScreen';
import MinesweeperScreen from './src/screens/MinesweeperScreen';
import QueensScreen from './src/screens/QueensScreen';
import SudokuScreen from './src/screens/SudokuScreen';
import TangoScreen from './src/screens/TangoScreen'; // Bunu ekle
import WordItScreen from './src/screens/WordItScreen'; // 1. EKLENEN IMPORT
import ZipScreen from './src/screens/ZipScreen';





const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Home" component={HomeScreen} />
        
        <Stack.Screen 
          name="Sudoku" 
          component={SudokuScreen} 
          options={{ headerShown: true, title: '' }} // Geri butonu açık
        />
        
        
        <Stack.Screen 
          name="Leaderboard" 
          component={LeaderboardScreen} 
          options={{ 
            headerShown: false, 
            title: '', // Başlığı boş bırak, sayfanın kendi başlığı var
            headerTransparent: true // Geri butonu şeffaf dursun
          }} 
        />
        <Stack.Screen 
          name="Tango" 
          component={TangoScreen} 
          options={{ headerShown: true, title: '' }} 
/>

<Stack.Screen 
  name="Zip" 
  component={ZipScreen} 
  opt
  ions={{ headerShown: true, title: '' }} 
/>
<Stack.Screen 
  name="Queen" 
  component={QueensScreen} 
  options={{ headerShown: true, title: '' }} 
/>

        <Stack.Screen name="WordIt" component={WordItScreen} options={{ headerShown: true, title: '' }}  />
<Stack.Screen name="Minesweeper" component={MinesweeperScreen} />
<Stack.Screen name="Merge" component={MergeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}