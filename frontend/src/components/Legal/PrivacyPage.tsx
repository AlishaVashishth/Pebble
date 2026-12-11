import React from 'react';
import { legalContent } from '../../content.ts';
import { LegalPage } from './LegalPage.tsx';

export interface PrivacyPageProps {
  onNavigate: (route: 'terms' | 'privacy' | 'about') => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ onNavigate }) => {
  return (
    <LegalPage
      title={legalContent.privacy.title}
      intro={legalContent.privacy.intro}
      version={legalContent.version}
      lastUpdated={legalContent.lastUpdated}
      sections={legalContent.privacy.sections}
      activeTab="privacy"
      onNavigate={onNavigate}
    />
  );
};