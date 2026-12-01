import React from 'react';
import {NativeTabs} from 'expo-router/native-tabs';
import {orange} from '../../ui';
export default function TabLayout(){
 return <NativeTabs tintColor={orange}>
  <NativeTabs.Trigger name="(today)"><NativeTabs.Trigger.Label>Vandaag</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{default:'house',selected:'house.fill'}}/></NativeTabs.Trigger>
  <NativeTabs.Trigger name="agenda"><NativeTabs.Trigger.Label>Agenda</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf="calendar"/></NativeTabs.Trigger>
  <NativeTabs.Trigger name="schemas"><NativeTabs.Trigger.Label>Schema's</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf="list.clipboard"/></NativeTabs.Trigger>
  <NativeTabs.Trigger name="progress"><NativeTabs.Trigger.Label>Progressie</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis"/></NativeTabs.Trigger>
  <NativeTabs.Trigger name="settings"><NativeTabs.Trigger.Label>Instellingen</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf="gearshape"/></NativeTabs.Trigger>
 </NativeTabs>
}
