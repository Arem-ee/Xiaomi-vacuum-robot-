import { MotionConfig } from 'motion/react';
import { ChoreographedHero } from './components/ChoreographedHero';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <main id="top" className="min-h-screen bg-[#09090B] text-white">
        <ChoreographedHero finish="obsidian" />
      </main>
    </MotionConfig>
  );
}
