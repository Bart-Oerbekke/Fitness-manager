import React,{createContext,useContext,useRef,useState} from 'react';
import {Alert,View,Text,Button,PlatformColor} from 'react-native';
import * as SQLite from 'expo-sqlite';
import {commit,decodeState} from './logic.mjs';
const Context=createContext(null);
function openStore(){
 let db;
 try{
  db=SQLite.openDatabaseSync('fitness-manager-native-030.db');
  db.execSync('CREATE TABLE IF NOT EXISTS prototype_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)');
  const row=db.getFirstSync('SELECT payload FROM prototype_state WHERE id=1');
  return {db,state:decodeState(row?.payload??null),error:null};
 }catch(error){try{db?.closeSync()}catch{}return {db:null,state:null,error:String(error.message||error)}}
}
export function StoreProvider({children}){
 const [store,setStore]=useState(openStore);
 const ref=useRef(store.state);
 const [state,setState]=useState(store.state);
 function dispatch(action){
  try{
   const next=commit(ref.current,action,payload=>store.db.runSync('INSERT INTO prototype_state (id,payload) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',payload));
   ref.current=next;setState(next);return true;
  }catch(error){Alert.alert('Niet opgeslagen',String(error.message||error));return false}
 }
 if(store.error)return <View style={{flex:1,justifyContent:'center',padding:24,gap:12,backgroundColor:PlatformColor('systemBackground')}}><Text style={{color:PlatformColor('label'),fontSize:20,fontWeight:'600'}}>Lokale gegevens niet geopend</Text><Text style={{color:PlatformColor('secondaryLabel')}}>{store.error}</Text><Button title="Opnieuw proberen" onPress={()=>{const s=openStore();ref.current=s.state;setState(s.state);setStore(s)}}/></View>;
 return <Context.Provider value={{state,dispatch}}>{children}</Context.Provider>;
}
export function useTrainingStore(){const value=useContext(Context);if(!value)throw Error('Store ontbreekt');return value}
