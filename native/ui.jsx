import React from 'react';
import {PlatformColor,View,StyleSheet} from 'react-native';
import {Host,List,Button as SwiftButton} from '@expo/ui/swift-ui';
import {listStyle,buttonStyle,controlSize,tint} from '@expo/ui/swift-ui/modifiers';
import {GlassView,isLiquidGlassAvailable,isGlassEffectAPIAvailable} from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
export const orange='#F28C28';
export const colors={background:PlatformColor('systemBackground'),grouped:PlatformColor('systemGroupedBackground'),surface:PlatformColor('secondarySystemGroupedBackground'),text:PlatformColor('label'),secondary:PlatformColor('secondaryLabel'),separator:PlatformColor('separator'),green:PlatformColor('systemGreen')};
export function glassAvailable(){try{return isGlassEffectAPIAvailable()&&isLiquidGlassAvailable()}catch{return false}}
export function feedback(kind='light'){try{const p=kind==='success'?Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success):Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);p.catch(()=>{})}catch{}}
export function NativeList({children}){return <Host style={{flex:1}}><List modifiers={[listStyle('insetGrouped'),tint(orange)]}>{children}</List></Host>}
export function NativeButton({label,icon,onPress,primary=false,role='default'}){
 const style=glassAvailable()?(primary?'glassProminent':'glass'):(primary?'borderedProminent':'bordered');
 return <Host matchContents><SwiftButton label={label} systemImage={icon} role={role} onPress={onPress} modifiers={[buttonStyle(style),controlSize('large'),tint(orange)]}/></Host>
}
export function GlassDock({children}){
 // Only the system effect; no imitation blur or simulated Liquid Glass.
 const style={borderRadius:24,padding:8,flexDirection:'row',justifyContent:'space-evenly',alignItems:'center',gap:6};
 return glassAvailable()?<GlassView style={style} glassEffectStyle="regular">{children}</GlassView>:<View style={[style,{backgroundColor:colors.surface,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.separator}]}>{children}</View>;
}
