import React from 'react';
import {View,Text,ScrollView} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter} from 'expo-router';
import {counts} from '../logic.mjs';
import {useTrainingStore} from '../store';
import {colors,NativeButton,feedback} from '../ui';
export default function Finish(){
 const {state,dispatch}=useTrainingStore(),router=useRouter(),p=counts(state.active);
 return <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:colors.background}}><ScrollView contentContainerStyle={{padding:24,gap:16}}><Text style={{fontSize:24,fontWeight:'600',color:colors.text}}>Training afronden</Text><Text style={{fontSize:17,color:colors.text}}>{p.done} van {p.total} sets voltooid</Text><Text style={{color:colors.secondary}}>{p.done===0?'Vink eerst minimaal één set af.':p.done<p.total?'Niet-afgevinkte sets worden als niet voltooid opgeslagen.':'Alle sets zijn voltooid.'}</Text>{p.done>0?<NativeButton primary label="Training opslaan" icon="checkmark" onPress={()=>{if(dispatch({type:'finish'})){feedback('success');router.dismissAll()}}}/>:null}<NativeButton label="Verder trainen" onPress={()=>router.back()}/></ScrollView></SafeAreaView>
}
