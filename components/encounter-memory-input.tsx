'use client';
import QuranMemorySelector from './quran-memory-selector';
type Props=Pick<React.ComponentProps<typeof QuranMemorySelector>,'value'|'onChange'|'disabled'|'onValidityChange'|'baseline'>;

export default function EncounterMemoryInput(props:Props){
 return <QuranMemorySelector {...props}/>;
}
