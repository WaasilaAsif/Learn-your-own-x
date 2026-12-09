import { AnimatePresence, motion } from "framer-motion";

function Stat({ label, value, sub, highlight }) {
  return (
    <div className={`stat ${highlight ? "stat-highlight" : ""}`}>
      <div className="stat-value">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={value}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-sub">{sub || "\u00A0"}</div>
    </div>
  );
}

export default function StatsBar({ swipes, likes, matches, matchRate, labels, commentary }) {
  return (
    <section className="stats-wrap">
      <div className="stats">
        <Stat label={labels.swipes} value={swipes} />
        <Stat label={labels.likes} value={likes} />
        <Stat label={labels.matches} value={matches} highlight />
        <Stat label={labels.matchRate} value={matchRate} sub={labels.matchRateSuffix} highlight />
      </div>

      <div className="taunt">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={commentary}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
          >
            {commentary}
          </motion.span>
        </AnimatePresence>
      </div>
    </section>
  );
}