/**
 * DevTools panel UI entry point
 */
import { render } from 'preact';
import { App } from './components/App';

// Render the app
render(<App />, document.getElementById('root')!);

console.log('[NetScope GQL] Panel loaded');
