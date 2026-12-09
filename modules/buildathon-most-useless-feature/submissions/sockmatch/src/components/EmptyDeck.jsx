import { motion } from "framer-motion";

export default function EmptyDeck({ copy, onRestart }) {
  return (
    <motion.div
      className="empty"
      initial={{ opacity: 0, scale: 0.92, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 24 }}
    >
      <div className="modal-emoji">🧺</div>
      <h2>{copy.title}</h2>
      <p>{copy.body}</p>
      <motion.button className="btn" whileTap={{ scale: 0.97 }} onClick={onRestart}>
        {copy.button}
      </motion.button>
    </motion.div>
  );
}