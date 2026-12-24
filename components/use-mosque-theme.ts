'use client';
import {useEffect} from 'react';
import {useTheme} from 'next-themes';
import {officialMosqueLogo} from '../lib/mosque-branding';
import {logoColor,paletteTokens} from '../lib/mosque-palette';
import {THEME_TOKENS,type ThemeId} from '../lib/user-profile';
const cache=new Map<string,string>();
/** A private theme the owner gave this one account wins over the mosque's logo colours. */
export default function useMosqueTheme(name?:string,customLogo?:string|null,enabled=true,personal?:string|null){
 const theme=personal&&personal in THEME_TOKENS?personal as ThemeId:null;
 const src=theme?null:enabled?(customLogo||officialMosqueLogo(name)):null;
 const {theme:mode,setTheme}=useTheme();
 // A personal theme starts light (ياسمينة is a white theme). Done once per theme, so the account can still pick dark or automatic afterwards.
 useEffect(()=>{if(!theme||mode===undefined)return;try{const key='siraj-theme-personal-start:'+theme;if(localStorage.getItem(key))return;localStorage.setItem(key,'1');if(mode!=='dark')setTheme('light')}catch{}},[theme,mode,setTheme]);
 useEffect(()=>{
  const root=document.documentElement;let live=true;
  const clear=()=>{delete root.dataset.mosqueTheme;delete root.dataset.userTheme;for(const key of Object.keys(paletteTokens('#174e42')))root.style.removeProperty(key)};
  clear();
  if(theme){for(const [key,value]of Object.entries(THEME_TOKENS[theme]))root.style.setProperty(key,value);root.dataset.mosqueTheme='personal';root.dataset.userTheme=theme;return clear}
  if(!src)return clear;
  const apply=(color:string)=>{if(!live)return;for(const [key,value]of Object.entries(paletteTokens(color)))root.style.setProperty(key,value);root.dataset.mosqueTheme='logo'};
  if(cache.has(src)){apply(cache.get(src)!);return()=>{live=false;clear()}};
  const image=new Image();image.crossOrigin='anonymous';
  image.onload=()=>{if(!live)return;try{const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;ctx.drawImage(image,0,0,96,96);const color=logoColor(ctx.getImageData(0,0,96,96).data);if(color){cache.set(src,color);apply(color)}}catch{/* A blocked remote image must never interrupt the workspace. */}};
  image.src=src;
  return()=>{live=false;image.onload=null;clear()};
 },[src,theme]);
}
