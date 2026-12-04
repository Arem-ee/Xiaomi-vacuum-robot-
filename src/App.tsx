import { MotionConfig } from 'motion/react';
import { ChoreographedHero } from './components/ChoreographedHero';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <main id="top" className="min-h-screen bg-[#FAFAFA] text-[#111113]">
        <ChoreographedHero finish="obsidian" />
      </main>
    </MotionConfig>
  );
}
