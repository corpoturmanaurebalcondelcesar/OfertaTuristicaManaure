import { MotionConfig } from 'framer-motion';
import ErrorBoundary from './components/ErrorBoundary';
import AmbientBackground from './components/ui/AmbientBackground';
import { AmbientProvider } from './hooks/useAmbientPalette';
import Home from './pages/Home';
import { initLenis } from './lib/lenis';

initLenis(); // scroll suave único (Lenis + GSAP ticker); no-op con prefers-reduced-motion

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AmbientProvider>
          <AmbientBackground />
          <div className="relative min-h-svh font-sans"><Home /></div>
        </AmbientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
