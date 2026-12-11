import React from 'react';
import { legalContent } from '../../content.ts';
import { LegalPage } from './LegalPage.tsx';

export interface TermsPageProps {
  onNavigate: (route: 'terms' | 'privacy' | 'about') => void;
}

export const TermsPage: React.FC<TermsPageProps> = ({ onNavigate }) => {
  return (
    <LegalPage
      title={legalContent.terms.title}
      intro={legalContent.terms.intro}
      version={legalContent.version}
      lastUpdated={legalContent.lastUpdated}
      sections={legalContent.terms.sections}
      activeTab="terms"
      onNavigate={onNavigate}
    />
  );
};