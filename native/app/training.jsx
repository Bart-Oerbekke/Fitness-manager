import React,{memo,useEffect,useState} from 'react';
import {View,Text,TextInput,ScrollView,Pressable,StyleSheet,Keyboard,AppState,Alert} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter} from 'expo-router';
import {SymbolView} from 'expo-symbols';
import {setTarget,setLabel} from '../../src/core.mjs';
import {counts,secondsLeft,clock} from '../logic.mjs';
import {useTrainingStore} from '../store';
import {colors,orange,NativeButton,GlassDock,feedback} from '../ui';

const s=StyleSheet.create({screen:{flex:1,backgroundColor:colors.grouped},content:{paddingHorizontal:16,paddingTop:12,paddingBottom:16,gap:16},group:{backgroundColor:colors.surface,borderRadius:14,overflow:'hidden'},title:{fontSize:18,fontWeight:'600',color:colors.text,padding:12},muted:{fontSize:13,color:colors.secondary},row:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,minHeight:52,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.separator},num:{width:28,textAlign:'center',color:colors.secondary},field:{flex:1,minWidth:0,minHeight:44,color:colors.text,textAlign:'center',fontSize:17,fontVariant:['tabular-nums']},head:{flex:1,textAlign:'center',fontSize:12,color:colors.secondary},check:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},action:{minHeight:44,justifyContent:'center',paddingHorizontal:8},actionText:{color:orange,fontWeight:'600'},status:{fontSize:16,fontWeight:'600',color:colors.text},footer:{paddingHorizontal:12,paddingBottom:4,backgroundColor:colors.grouped},timer:{minHeight:52,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:8},track:{height:5,borderRadius:3,backgroundColor:colors.separator,overflow:'hidden'}});
function Timer({until,dispatch}){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{setNow(Date.now());if(!until)return;const tick=()=>setNow(Date.now());const id=setInterval(tick,1000),sub=AppState.addEventListener('change',tick);return()=>{clearInterval(id);sub.remove()}},[until]);
 const left=secondsLeft(until,now);
 return <View style={s.timer}><View style={{flex:1}}><Text style={s.muted}>Rusttijd</Text><Text style={s.status}>{left?clock(left):'Gereed'}</Text></View>{left>0?<><Pressable accessibilityRole="button" onPress={()=>dispatch({type:'rest-add'})} style={s.action}><Text style={s.actionText}>+15 sec</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>dispatch({type:'rest-skip'})} style={s.action}><Text style={s.actionText}>Overslaan</Text></Pressable></>:null}</View>
}
const SetRow=memo(function SetRow({ex,i,j,dispatch,onFocus}){
 const log=ex.logs[j],target=setTarget(ex,log);
 function mark(){if(dispatch({type:'mark',ex:i,set:j})){Keyboard.dismiss();feedback(log.done?'light':'success')}}
 return <View style={s.row}><Text style={s.num}>{setLabel(ex,log,j)}</Text>
 <TextInput accessibilityLabel={ex.name+' set '+(j+1)+' reps'} value={log.reps} editable={!log.done} placeholder={String(target.reps)} placeholderTextColor={colors.secondary} keyboardType="number-pad" selectTextOnFocus style={s.field} onFocus={()=>onFocus({ex:i,set:j,field:'reps'})} onChangeText={value=>dispatch({type:'input',ex:i,set:j,field:'reps',value})}/>
 {!ex.bodyweight?<TextInput accessibilityLabel={ex.name+' set '+(j+1)+' gewicht'} value={log.kg} editable={!log.done} placeholder={String(target.kg)} placeholderTextColor={colors.secondary} keyboardType="decimal-pad" selectTextOnFocus style={s.field} onFocus={()=>onFocus({ex:i,set:j,field:'kg'})} onChangeText={value=>dispatch({type:'input',ex:i,set:j,field:'kg',value})}/>:null}
 <Pressable accessibilityRole="checkbox" accessibilityLabel={'Set '+(j+1)+' '+(log.done?'ongedaan maken':'afvinken')} accessibilityState={{checked:log.done}} onPress={mark} style={s.check}><SymbolView name={log.done?'checkmark.circle.fill':'circle'} size={26} tintColor={log.done?colors.green:colors.secondary}/></Pressable></View>
});
function Exercise({ex,i,selection,onFocus,dispatch}){
 const selected=selection?.ex===i&&!ex.logs[selection.set]?.done?selection:null;
 return <View style={s.group}><Text style={s.title}>{ex.name}</Text><View style={[s.row,{minHeight:32}]}><Text style={s.num}>Set</Text><Text style={s.head}>Reps</Text>{!ex.bodyweight?<Text style={s.head}>Kg</Text>:null}<View style={{width:44}}/></View>
 {ex.logs.map((log,j)=><SetRow key={ex.id+':'+j} ex={ex} i={i} j={j} dispatch={dispatch} onFocus={onFocus}/>)}
 <View style={s.row}><View style={{flex:1}}>{selected&&ex.logs[selected.set]?<Pressable style={s.action} accessibilityRole="button" accessibilityHint={'Kopieer '+selected.field+' naar onafgeronde sets'} onPress={()=>{if(dispatch({type:'copy',...selected}))feedback()}}><Text style={s.actionText}>Apply to all</Text><Text style={s.muted}>{selected.field==='kg'?'Gewicht':'Reps'}</Text></Pressable>:null}</View><Pressable accessibilityRole="button" accessibilityLabel="Set toevoegen" onPress={()=>{dispatch({type:'add',ex:i});feedback()}} style={s.check}><SymbolView name="plus" size={20} tintColor={orange}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Laatste onafgeronde set verwijderen" onPress={()=>{Keyboard.dismiss();onFocus(null);dispatch({type:'remove',ex:i})}} style={s.check}><SymbolView name="minus" size={20} tintColor={colors.secondary}/></Pressable></View>
 </View>
}
export default function Training(){
 const {state,dispatch}=useTrainingStore(),router=useRouter(),[selection,setSelection]=useState(null),[keyboard,setKeyboard]=useState(false);
 useEffect(()=>{const a=Keyboard.addListener('keyboardWillShow',()=>setKeyboard(true)),b=Keyboard.addListener('keyboardWillHide',()=>setKeyboard(false));return()=>{a.remove();b.remove()}},[]);
 const active=state.active,progress=counts(active);
 if(!active)return <SafeAreaView style={s.screen} edges={['bottom']}><View style={s.content}><Text style={s.status}>Geen actieve training</Text><NativeButton label="Naar Vandaag" onPress={()=>router.dismissAll()}/></View></SafeAreaView>;
 function cancel(){Alert.alert('Training annuleren?','De onafgeronde voorbeeldtraining wordt verwijderd.',[{text:'Behouden',style:'cancel'},{text:'Annuleren',style:'destructive',onPress:()=>{if(dispatch({type:'cancel'}))router.dismissAll()}}])}
 return <SafeAreaView style={s.screen} edges={['bottom']}><View style={{padding:16,gap:8}}><Text style={s.status}>{progress.done}/{progress.total} sets voltooid</Text><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:progress.total,now:progress.done}} style={s.track}><View style={{height:5,width:(100*progress.done/Math.max(1,progress.total))+'%',backgroundColor:orange}}/></View></View>
 <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>{active.exercises.map((ex,i)=><Exercise key={ex.id} ex={ex} i={i} selection={selection} onFocus={setSelection} dispatch={dispatch}/>)}</ScrollView>
 {!keyboard?<View style={s.footer}><Timer until={active.restUntil} dispatch={dispatch}/><GlassDock><NativeButton label="Annuleren" role="destructive" onPress={cancel}/><NativeButton label="Afronden" primary icon="checkmark" onPress={()=>router.push('/finish')}/></GlassDock></View>:null}
 </SafeAreaView>
}
