import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import HomeScreen from './src/screens/HomeScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen'; // Yeni
import QueensScreen from './src/screens/QueensScreen';
import SudokuScreen from './src/screens/SudokuScreen';
import WordItScreen from './src/screens/WordItScreen'; // 1. EKLENEN IMPORT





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
          name="Queen"
          component={QueensScreen}
          options={{ headerShown: true, title: '' }}
        />

        <Stack.Screen name="WordIt" component={WordItScreen} options={{ headerShown: true, title: '' }} />
        
      </Stack.Navigator>
    </NavigationContainer>
  );
}