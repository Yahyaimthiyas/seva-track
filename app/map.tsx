import React from 'react';
import ScreenWrapper from './screenwrapper';
import { InteractiveMap } from './components/features/InteractiveMap';
import { ErrorBoundary } from './utils/errorBoundary';

export default function MapScreen() {
  return (
    <ErrorBoundary>
      <ScreenWrapper>
        <InteractiveMap />
      </ScreenWrapper>
    </ErrorBoundary>
  );
}
