import { AnimatePresence } from "framer-motion";
import SwipeCard from "./SwipeCard";

export default function CardStack({ deck, index, exitDir, onSwipe }) {
  const visible = deck.slice(index, index + 2);

  return (
    <div className="stack">
      <AnimatePresence custom={exitDir}>
        {visible.map((sock, i) => (
          <SwipeCard key={sock.id} sock={sock} isTop={i === 0} onSwipe={onSwipe} />
        ))}
      </AnimatePresence>
    </div>
  );
}