'use client';
import type {InitialMemory} from '../lib/initial-memory';
import QuranMemorySelector from './quran-memory-selector';

export default function InitialMemorySelector({value,onChange,disabled,onValidityChange}:{value:InitialMemory;onChange:(value:InitialMemory)=>void;disabled?:boolean;onValidityChange:(message:string)=>void}){
 return <details className="initial-memory-selector">
  <summary>الحفظ السابق عند الانضمام</summary>
  <QuranMemorySelector value={value} onChange={onChange} disabled={disabled} onValidityChange={onValidityChange}/>
 </details>;
}
