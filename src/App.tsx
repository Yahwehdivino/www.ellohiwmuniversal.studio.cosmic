import { AdminLayout } from './components/admin/AdminLayout';
import { LoginView } from './components/auth/LoginView';
import { AmbientAudioPlayer } from './components/public/AmbientAudioPlayer';
import { CorporatePresentationModal } from './components/public/CorporatePresentationModal';
import { CorporateSlideDeck } from './components/public/CorporateSlideDeck';
import { IndependentCheckoutPage } from './components/public/IndependentCheckoutPage';
import { KaiPresentationPage } from './components/public/KaiPresentationPage';
import { PublicFooter } from './components/public/PublicFooter';
import { PublicHeader } from './components/public/PublicHeader';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ThemeTransitionOverlay } from './components/ui/ThemeTransitionOverlay';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';

function AppRouter() {
  const { view, language } = useApp();
  const { isAuthenticated, authReady } = useAuth();
  const soundscapeActive = view === 'presentation' || view === 'public';

  let content: React.ReactNode;
  if (view === 'checkout') {
    content = <IndependentCheckoutPage />;
  } else if (view === 'login') {
    content = <LoginView />;
  } else if (view === 'admin') {
    if (!authReady) {
      content = (
        <div className="min-h-screen flex items-center justify-center bg-[#061A40] text-[#F7F4E8] text-sm">
          ELLOHIWM® UNIVERSAL ESSENCE CORPORATION ...
        </div>
      );
    } else {
      content = isAuthenticated ? <AdminLayout /> : <LoginView />;
    }
  } else if (view === 'presentation') {
    content = (
      <>
        <KaiPresentationPage />
        <CorporatePresentationModal />
        <ThemeTransitionOverlay />
      </>
    );
  } else {
    content = (
      <div className="relative min-h-screen flex flex-col bg-[var(--surface-canvas)] text-[#061A40] dark:text-[#F7F4E8]">
        <div className="relative z-10 min-h-screen flex flex-col">
          <a
            href="#contenido-principal"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:items-center focus:min-h-[44px] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#06489A] focus:text-[#F7F4E8] focus:text-sm focus:font-semibold focus:border-2 focus:border-[#FFE37D]"
          >
            {language === 'es' ? 'Saltar al contenido principal' : 'Skip to main content'}
          </a>
          <PublicHeader />
          <main
            id="contenido-principal"
            aria-label={language === 'es' ? 'Contenido principal' : 'Main content'}
            tabIndex={-1}
            className="flex-1 flex flex-col focus:outline-none"
          >
            <CorporateSlideDeck />
          </main>
          <PublicFooter />
          <CorporatePresentationModal />
          <ThemeTransitionOverlay />
        </div>
      </div>
    );
  }

  return (
    <>
      <AmbientAudioPlayer active={soundscapeActive} />
      {content}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
