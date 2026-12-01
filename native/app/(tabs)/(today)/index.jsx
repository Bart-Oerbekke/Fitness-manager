import React from 'react';
import {useRouter} from 'expo-router';
import {Section,Text,Button,Label} from '@expo/ui/swift-ui';
import {NativeList} from '../../../ui';
import {useTrainingStore} from '../../../store';
import {counts,localDate} from '../../../logic.mjs';
export default function Today(){
 const {state}=useTrainingStore(),router=useRouter(),today=localDate(Date.now()),done=state.history.filter(x=>x.date===today).length;
 const progress=counts(state.active);
 return <NativeList><Section title={new Date().toLocaleDateString('nl-NL',{weekday:'long',day:'numeric',month:'long'})}>
  <Label title={done?done+' training(en) afgerond':'Nog geen training afgerond'} systemImage="checkmark.circle"/>
 </Section><Section title={state.active?'Actieve training':'Volgende training'}>
  <Label title="Voorbeeldtraining" systemImage="dumbbell"/>
  <Text>{state.active?progress.done+'/'+progress.total+' sets voltooid':'3 oefeningen · 9 sets'}</Text>
  <Button label={state.active?'Training hervatten':'Bekijk workout'} systemImage="play.circle.fill" onPress={()=>router.push(state.active?'/training':'/preview')}/>
 </Section><Section title="Deze versie"><Text>Native prototype · Alleen lokale testgegevens. Je webapp blijft onafhankelijk.</Text></Section></NativeList>
}
