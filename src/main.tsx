import React from 'react';
import { createRoot } from 'react-dom/client';
import { GameApp } from './GameApp';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <div className="app-wrap">
    <h1>AI Company Office Simulator</h1>
    <p className="sub">You are the stakeholder. Send a goal to the CEO and watch the team plan, meet, work, report and iterate.</p>
    <GameApp />
  </div>
);
