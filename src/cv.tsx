import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/main.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import CvPage from './CvPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <CvPage />
    </ErrorBoundary>
  </StrictMode>
);
