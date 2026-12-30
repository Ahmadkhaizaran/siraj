import type { Metadata } from 'next';
import './globals.css';
import './dark-theme.css';
import './design-system.css';
import './typography.css';
import './mosque-theme.css';
import './siraj-refresh.css';
import './glass-dashboard.css';
import DialogAccessibility from '../components/dialog-accessibility';
import ThemeProvider from '../components/theme-provider';
export const metadata: Metadata = { title:'سِراج | إدارة تعليم المساجد والمراكز', description:'مساحة واحدة لرعاية رحلة التعلّم: إدارة المساجد والمراكز والحلقات والمدرّسين والطلاب.', metadataBase:new URL('https://siraj-black.vercel.app'), openGraph:{type:'website',locale:'ar_LB',siteName:'سِراج',title:'سِراج | إدارة تعليم المساجد والمراكز',description:'مساحة واحدة لرعاية رحلة التعلّم في المساجد والمراكز.',images:[{url:'/og-siraj.png',width:1200,height:630,alt:'سِراج'}]}, twitter:{card:'summary_large_image',title:'سِراج',images:['/og-siraj.png']}, robots:{index:false,follow:false},manifest:'/manifest.webmanifest',icons:{icon:[{url:'/favicon.svg',type:'image/svg+xml'},{url:'/icons/favicon-32.png',sizes:'32x32',type:'image/png'}],apple:'/icons/apple-touch-icon.png'},appleWebApp:{capable:true,title:'سِراج',statusBarStyle:'default'} };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="ar" dir="rtl" suppressHydrationWarning><body><ThemeProvider><a className="skip-link" href="#siraj-main">انتقل إلى المحتوى</a>{children}<DialogAccessibility/></ThemeProvider></body></html>}
