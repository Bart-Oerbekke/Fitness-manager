import React from 'react';
import {Section,Text,Label} from '@expo/ui/swift-ui';
import {NativeList,glassAvailable} from '../../../ui';
export default function Settings(){return <NativeList><Section title="Applicatie"><Label title="Fitness Manager 0.30.0" systemImage="iphone"/><Text>{glassAvailable()?'Liquid Glass beschikbaar':'Standaard iOS-weergave · Liquid Glass niet beschikbaar'}</Text><Text>Weergave volgt de iOS-instelling.</Text></Section><Section title="Gegevens"><Text>Gescheiden SQLite-testdatabase. Geen import, synchronisatie of toegang tot de webapp.</Text><Text>Gebruik voorlopig fictieve testgegevens. Verwijderen van Expo Go kan prototypegegevens wissen.</Text></Section></NativeList>}
