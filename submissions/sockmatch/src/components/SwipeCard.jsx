import { useState } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import SockArt from "./SockArt";

const DISTANCE = 110; // px to commit a swipe
const VELOCITY = 520; // flick speed to commit a swipe

const variants = {
  enter: { scale: 0.9, y: 36, opacity: 0 },
  top: { scale: 1, y: 0, opacity: 1 },
  back: { scale: 0.95, y: 18, opacity: 1 },
  exit: (dir) => ({
    x: dir === "right" ? 650 : -650,
    opacity: 0,
    transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function SwipeCard({ sock, isTop, onSwipe }) {
  const [imgFailed, setImgFailed] = useState(false);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-14, 0, 14]);
  const likeOpacity = useTransform(x, [30, 130], [0, 1]);
  const nopeOpacity = useTransform(x, [-130, -30], [1, 0]);

  const showPhoto = sock.photo && !imgFailed;
  const { color = "#ff6b6b", pattern = "solid" } = sock.art ?? {};
  const footLabel = sock.foot === "right" ? "Right foot" : "Left foot";

  const handleDragEnd = (_, info) => {
    const { offset, velocity } = info;
    if (offset.x > DISTANCE || (offset.x > 40 && velocity.x > VELOCITY)) {
      onSwipe("right");
    } else if (offset.x < -DISTANCE || (offset.x < -40 && velocity.x < -VELOCITY)) {
      onSwipe("left");
    }
  };

  return (
    <motion.article
      className="card"
      style={{ x, rotate, zIndex: isTop ? 2 : 1 }}
      variants={variants}
      initial="enter"
      animate={isTop ? "top" : "back"}
      exit="exit"
      transition={{ type: "spring", stiffness: 280, damping: 26 }}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      whileDrag={{ scale: 1.02 }}
      onDragEnd={handleDragEnd}
    >
      <div
        className="card-media"
        style={{
          background: `linear-gradient(160deg, color-mix(in srgb, ${color} 14%, white), color-mix(in srgb, ${color} 42%, white))`,
        }}
      >
        {showPhoto ? (
          <img
            src={sock.photo}
            alt={sock.name}
            draggable={false}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <SockArt color={color} pattern={pattern} flip={sock.foot === "right"} />
        )}

        <motion.div className="stamp stamp-like" style={{ opacity: likeOpacity }}>
          LIKE
        </motion.div>
        <motion.div className="stamp stamp-nope" style={{ opacity: nopeOpacity }}>
          NOPE
        </motion.div>
      </div>

      <div className="card-info">
        <h2 className="card-name">
          {sock.name}
          <span className="age">{sock.age}</span>
        </h2>

        <div className="tags">
          <span className="tag">{footLabel}</span>
          {sock.sockAge && <span className="tag">{sock.sockAge}</span>}
        </div>

        <p className="distance">📍 {sock.distance}</p>
        <p className="bio">“{sock.bio}”</p>
        <p className="looking">
          <b>Looking for:</b> {sock.lookingFor}
        </p>

        {sock.dealbreakers?.length > 0 && (
          <div className="tags">
            {sock.dealbreakers.map((d) => (
              <span key={d} className="tag tag-danger">
                ✕ {d}
              </span>
            ))}
          </div>
        )}
      </div>
    </motion.article>
  );
}