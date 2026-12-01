import React from 'react';
import {useRouter} from 'expo-router';
import {Section,Text,Button,Label} from '@expo/ui/swift-ui';
import {NativeList,feedback} from '../ui';
import {useTrainingStore} from '../store';
import {SAMPLE} from '../logic.mjs';
export default function Preview(){
 const router=useRouter(),{state,dispatch}=useTrainingStore();
 function start(){if(state.active||dispatch({type:'start',id:'native-session-'+Date.now()+'-'+Math.random().toString(36).slice(2)})){feedback();router.replace('/training')}}
 return <NativeList><Section title="Voorbeeldtraining">{SAMPLE.exercises.map(e=><React.Fragment key={e.id}><Label title={e.name} systemImage="dumbbell"/><Text>{e.sets+' sets · '+e.reps+' reps'+(e.bodyweight?'':' · '+e.kg+' kg')}</Text></React.Fragment>)}</Section><Section><Button label={state.active?'Training hervatten':'Start training'} systemImage="play.fill" onPress={start}/></Section></NativeList>
}
