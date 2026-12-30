import type {Metadata,Viewport} from 'next';
import './siraj-app.css';
export const metadata:Metadata={title:'سِراج | قرآنك وصلاتك وحلقتك',description:'سراج للكل: وردك من القرآن، صلواتك، صيامك، نوافلك وأذكارك، وحلقتك بالمسجد.'};
export const viewport:Viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:[{media:'(prefers-color-scheme: light)',color:'#F3EFE4'},{media:'(prefers-color-scheme: dark)',color:'#0B1412'}]};
export default function AppLayout({children}:Readonly<{children:React.ReactNode}>){return children}
