import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/main.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import CheckoutPage from './CheckoutPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <CheckoutPage />
    </ErrorBoundary>
  </StrictMode>
);
