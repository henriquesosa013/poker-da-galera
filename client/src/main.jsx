import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadAccount } from './net/api';
import './styles.css';

loadAccount();
createRoot(document.getElementById('root')).render(<App />);
