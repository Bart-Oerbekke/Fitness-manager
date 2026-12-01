import React from 'react';
import {useRouter} from 'expo-router';
import {Section,Text,Button} from '@expo/ui/swift-ui';
import {NativeList} from '../../../ui';
export default function Schemas(){const router=useRouter();return <NativeList><Section title="Workouts"><Button label="Voorbeeldtraining" systemImage="dumbbell" onPress={()=>router.push('/preview')}/></Section><Section title="Volgende fase"><Text>Workoutbuilder, oefeningenbibliotheek en programma's zijn nog niet gemigreerd.</Text></Section></NativeList>}
