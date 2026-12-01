import React from 'react';
import {Section,Text,Label} from '@expo/ui/swift-ui';
import {NativeList} from '../../../ui';
export default function Agenda(){return <NativeList><Section title="Vandaag"><Label title={new Date().toLocaleDateString('nl-NL',{weekday:'long',day:'numeric',month:'long'})} systemImage="calendar"/><Text>Geen planning in dit prototype.</Text></Section><Section title="Volgende fase"><Text>Programmaplanning en agenda worden later overgezet uit de webapp.</Text></Section></NativeList>}
