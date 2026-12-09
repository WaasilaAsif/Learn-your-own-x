import { motion } from "framer-motion";
import Modal from "./Modal";

export default function PaywallModal({ paywall, onUpgrade, onClose }) {
  return (
    <Modal onBackdropClick={onClose}>
      <div className="modal-emoji">👑</div>
      <h2>{paywall.title}</h2>
      <p>{paywall.body}</p>

      <motion.button className="btn" whileTap={{ scale: 0.97 }} onClick={onUpgrade}>
        {paywall.button}
      </motion.button>
      <motion.button className="btn btn-ghost" whileTap={{ scale: 0.97 }} onClick={onClose}>
        {paywall.dismiss}
      </motion.button>
    </Modal>
  );
}