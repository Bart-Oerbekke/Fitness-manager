import React from 'react';
import {Section,Text,Label} from '@expo/ui/swift-ui';
import {NativeList} from '../../../ui';
import {useTrainingStore} from '../../../store';
import {records,counts} from '../../../logic.mjs';
export default function Progress(){const {state}=useTrainingStore(),best=records(state);return <NativeList><Section title="Persoonlijke records">{best.length?best.map(r=><Text key={r.id}>{r.name+' · '+r.value}</Text>):<Text>Nog geen voltooide sets.</Text>}</Section><Section title="Lokale trainingshistorie">{state.history.length?state.history.map(s=><Label key={s.id} systemImage="checkmark.circle" title={s.date+' · '+s.name+' · '+counts(s).done+' sets'}/>):<Text>Nog geen trainingen afgerond.</Text>}</Section><Section title="Prototype"><Text>Grafieken en bestaande webhistorie volgen bij de migratie.</Text></Section></NativeList>}
