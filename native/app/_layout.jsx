import React from 'react';
import {useColorScheme} from 'react-native';
import {Stack,ThemeProvider,DarkTheme,DefaultTheme} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {StoreProvider} from '../store';
import {orange} from '../ui';
export default function RootLayout(){
 const dark=useColorScheme()==='dark',base=dark?DarkTheme:DefaultTheme;
 const theme={...base,colors:{...base.colors,primary:orange}};
 return <StoreProvider><ThemeProvider value={theme}><StatusBar style="auto"/><Stack screenOptions={{headerTintColor:orange}}>
  <Stack.Screen name="(tabs)" options={{headerShown:false}}/>
  <Stack.Screen name="preview" options={{title:'Voorbeeldtraining'}}/>
  <Stack.Screen name="training" options={{title:'Training',gestureEnabled:true}}/>
  <Stack.Screen name="finish" options={{presentation:'formSheet',sheetAllowedDetents:[0.5,0.9],sheetGrabberVisible:true,headerShown:false}}/>
 </Stack></ThemeProvider></StoreProvider>;
}
