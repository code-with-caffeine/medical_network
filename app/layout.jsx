import './globals.css';
import { AppProvider } from '../lib/store';
import { Toast } from '../components/ui';
import { RequestModal, ProfileModal, AuthModal } from '../components/Modals';

export const metadata = {
  title: 'Humraahi',
  description: 'Find people who have been where you are.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <AppProvider>
          {children}
          <RequestModal />
          <ProfileModal />
          <AuthModal />
          <Toast />
        </AppProvider>
      </body>
    </html>
  );
}
