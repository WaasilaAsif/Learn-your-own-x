import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Modal from "./Modal";

const COLORS = ["#ffb347", "#ff7a3d", "#06d6a0", "#4f8cff", "#9b5de5", "#ffd166"];

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 560,
        y: -(120 + Math.random() * 320),
        rotate: Math.random() * 720 - 360,
        color: COLORS[i % COLORS.length],
        duration: 1.6 + Math.random() * 0.9,
        size: 7 + Math.random() * 8,
      })),
    []
  );

  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="confetti"
          style={{ background: p.color, width: p.size, height: p.size * 0.5 }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{
            x: p.x,
            y: [0, p.y, p.y + 520],
            opacity: [1, 1, 0],
            rotate: p.rotate,
          }}
          transition={{ duration: p.duration, ease: "easeOut", times: [0, 0.4, 1] }}
        />
      ))}
    </div>
  );
}

export default function FakeMatchModal({ match, pre, buttonLabel, onClose }) {
  const [twist, setTwist] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTwist(true), 1800);
    return () => clearTimeout(t);
  }, []);

  return (
    <Modal extras={<Confetti />} onBackdropClick={twist ? onClose : undefined}>
      <motion.div
        className="modal-emoji"
        key={twist ? "twist" : "pre"}
        initial={{ scale: 0.4, rotate: -20, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
      >
        {twist ? match.emoji : "🧦"}
      </motion.div>

      <h2>{match.title}</h2>

      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={twist ? "twist" : "pre"}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {twist ? match.body : pre}
        </motion.p>
      </AnimatePresence>

      <motion.button
        className="btn"
        initial={false}
        animate={{ opacity: twist ? 1 : 0, y: twist ? 0 : 8 }}
        whileTap={{ scale: 0.97 }}
        disabled={!twist}
        onClick={onClose}
      >
        {buttonLabel}
      </motion.button>
    </Modal>
  );
}