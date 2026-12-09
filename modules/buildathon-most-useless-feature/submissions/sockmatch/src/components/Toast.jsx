import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";

function ToastItem({ toast, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1900);
    return () => clearTimeout(t);
  }, [toast.id, onDone]);

  return (
    <motion.div
      className="toast"
      initial={{ y: -30, opacity: 0, scale: 0.95 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -16, opacity: 0, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
    >
      {toast.text}
    </motion.div>
  );
}

export default function Toast({ toast, onDone }) {
  return (
    <div className="toast-wrap" aria-live="polite">
      <AnimatePresence mode="wait">
        {toast && <ToastItem key={toast.id} toast={toast} onDone={onDone} />}
      </AnimatePresence>
    </div>
  );
}