import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NavPath } from '../types';
import './AuthNavbar.css';

interface AuthNavbarProps {
  onNavigate: (path: NavPath) => void;
  activePage: 'login' | 'signup';
}

export const AuthNavbar: React.FC<AuthNavbarProps> = ({ onNavigate, activePage }) => (
  <header className="auth-nav">
    <div className="auth-nav__inner">
      <button
        type="button"
        className="auth-brand"
        onClick={() => onNavigate('landing')}
        aria-label="Lunara home"
      >
        <img className="auth-brand__mark" src="/lunara-logo.png" alt="" />
        <img className="auth-brand__word" src="/lunara-text.png" alt="Lunara" />
      </button>

      {activePage === 'login' ? (
        <nav className="auth-pill" aria-label="Account navigation">
          <button type="button" className="auth-signup" onClick={() => onNavigate('signup')}>
            <span>Sign up</span>
            <ArrowUpRight aria-hidden="true" size={17} strokeWidth={2} />
          </button>
        </nav>
      ) : (
        <nav className="auth-pill" aria-label="Account navigation">
          <button type="button" className="auth-login" onClick={() => onNavigate('login')}>
            Log in
          </button>
        </nav>
      )}
    </div>
  </header>
);
