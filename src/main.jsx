import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/tinos/400.css';
import '@fontsource/tinos/700.css';
import '@fontsource/tinos/400-italic.css';
import '@fontsource/tinos/700-italic.css';
import './styles/app.css';
import App from './App.jsx';
import { ResumeProvider } from './state/store.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { PreviewProvider } from './components/PreviewModal.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ResumeProvider>
        <ToastProvider>
          <PreviewProvider>
            <App />
          </PreviewProvider>
        </ToastProvider>
      </ResumeProvider>
    </BrowserRouter>
  </StrictMode>,
);
