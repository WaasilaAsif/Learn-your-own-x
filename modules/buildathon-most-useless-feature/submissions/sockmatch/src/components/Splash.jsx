import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const STEP_MS = 800;

export default function Splash({ name, lines, onDone }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (i >= lines.length) {
      onDone();
      return;
    }
    const t = setTimeout(() => setI((v) => v + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [i, lines.length, onDone]);

  const line = lines[Math.min(i, lines.length - 1)];

  return (
    <motion.div
      className="splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.06 }}
      transition={{ duration: 0.4 }}
      onClick={onDone}
    >
      <div className="splash-inner">
        <motion.div
          className="splash-sock"
          animate={{ y: [0, -16, 0], rotate: [-6, 6, -6] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        >
          🧦
        </motion.div>
        <h1 className="splash-title">{name}</h1>

        <div className="splash-line">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={line}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {line}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="splash-bar">
          <motion.div
            initial={{ width: "0%" }}
            animate={{ width: "100%" }}
            transition={{ duration: (lines.length * STEP_MS) / 1000, ease: "linear" }}
          />
        </div>
        <small className="splash-hint">tap to skip</small>
      </div>
    </motion.div>
  );
}