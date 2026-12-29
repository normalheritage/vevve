import type {Metadata} from 'next';
import '@fontsource/anton/latin-400.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import './globals.css';

export const metadata:Metadata={
  title:'VS. Mayhem — Hypocritical',
  description:'A rooftop rhythm battle featuring Hypocritical by Methods of Mayhem.',
  icons:{icon:'/images/crown_emblem.png'},
};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
