import { motion } from "framer-motion";
import SockArt from "./SockArt";

export default function YourSock({ sock }) {
  const { color, pattern } = sock.art;
  const footLabel = sock.foot === "right" ? "Right" : "Left";
  const patternLabel = pattern.charAt(0).toUpperCase() + pattern.slice(1);

  return (
    <motion.aside
      className="your-sock"
      title={`Your sock: ${footLabel.toLowerCase()} foot, ${pattern}, age ${sock.age}`}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.4, type: "spring", stiffness: 260, damping: 22 }}
    >
      <div
        className="your-sock-avatar"
        style={{
          background: `linear-gradient(160deg, color-mix(in srgb, ${color} 14%, white), color-mix(in srgb, ${color} 42%, white))`,
        }}
      >
        <SockArt color={color} pattern={pattern} flip={sock.foot === "right"} />
      </div>

      <div className="your-sock-info">
        <span className="your-sock-label">Your sock</span>
        <span className="your-sock-line">
          <i className="swatch" style={{ background: color }} />
          {footLabel} foot
        </span>
        <span className="your-sock-line">
          {patternLabel} · age {sock.age}
        </span>
      </div>
    </motion.aside>
  );
}