import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ProjectProvider } from './store';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing');

createRoot(root).render(
  <ProjectProvider>
    <App />
  </ProjectProvider>,
);
