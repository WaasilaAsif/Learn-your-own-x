import { useState, useCallback, useRef, useMemo } from "react";
import socks from "../data/socks.json";
import copy from "../data/copy.json";
import { pick, shuffle } from "../utils/random";
import {
  DEFAULT_USER_SOCK,
  evaluate,
  computeStats,
  formatRate,
  commentary,
} from "../utils/matchEngine";

const PAYWALL_EVERY = 0; // 0 = off (see "Things to remove" below)
const SWIPE_LOCK_MS = 360;
const MODAL_DELAY_MS = 300;

export function useSwipeGame() {
  const [userSock, setUserSock] = useState(DEFAULT_USER_SOCK);
  const [deck, setDeck] = useState(() => shuffle(socks));
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState([]); // one entry per swipe
  const [matchedSocks, setMatchedSocks] = useState([]);
  const [exitDir, setExitDir] = useState("right");
  const [toast, setToast] = useState(null);
  const [fakeMatch, setFakeMatch] = useState(null); // now holds REAL matches
  const [showPaywall, setShowPaywall] = useState(false);
  const lastSwipe = useRef(0);

  const isEmpty = index >= deck.length;
  const isBlocked = Boolean(fakeMatch) || showPaywall;
  const stats = useMemo(() => computeStats(history), [history]);

  const showToast = useCallback((text) => {
    setToast({ id: `${Date.now()}-${Math.random()}`, text });
  }, []);
  const clearToast = useCallback(() => setToast(null), []);

  const swipe = useCallback(
    (direction) => {
      if (isEmpty || isBlocked) return;

      const now = performance.now();
      if (now - lastSwipe.current < SWIPE_LOCK_MS) return;
      lastSwipe.current = now;

      navigator.vibrate?.(8);
      setExitDir(direction);

      const sock = deck[index];
      const liked = direction === "right";
      const result = evaluate(userSock, sock);
      const isMatch = liked && result.likesBack;

      setHistory((h) => [
        ...h,
        {
          sockId: sock.id,
          liked,
          compatibility: result.compatibility,
          likesBack: result.likesBack,
        },
      ]);

      if (isMatch) {
        setMatchedSocks((m) => [...m, { ...sock, compatibility: result.compatibility }]);
        setTimeout(
          () =>
            setFakeMatch({
              emoji: "🧦",
              title: "It's a Match!",
              pre: `You and ${sock.name} liked each other.`,
              body: `${sock.name} is ${result.compatibility}% compatible with your sock. Officially a pair.`,
              button: "Nice!",
            }),
          MODAL_DELAY_MS
        );
      } else if (liked) {
        showToast(pick(copy.likeToasts));
      } else {
        showToast(pick(copy.nopeToasts));
      }

      setIndex(index + 1);

      const totalSwipes = history.length + 1;
      if (PAYWALL_EVERY && !isMatch && totalSwipes % PAYWALL_EVERY === 0) {
        setTimeout(() => setShowPaywall(true), MODAL_DELAY_MS);
      }
    },
    [isEmpty, isBlocked, deck, index, userSock, history.length, showToast]
  );

  const upgrade = useCallback(() => {
    setShowPaywall(false);
    showToast(copy.paywall?.upgradeToast ?? "Welcome to Sock Gold. Nothing has changed.");
  }, [showToast]);

  const restart = useCallback(() => {
    setDeck(shuffle(socks));
    setIndex(0); // history is kept so your stats keep growing
  }, []);

  return {
    deck,
    index,
    isEmpty,
    isBlocked,
    exitDir,
    userSock,
    setUserSock,
    stats,
    history,
    matchedSocks,
    swipes: stats.swipes,
    likes: stats.likes,
    nopes: stats.swipes - stats.likes,
    matches: stats.matches,
    matchRate: formatRate(stats),
    commentary: commentary(stats),
    toast,
    clearToast,
    fakeMatch,
    dismissFakeMatch: () => setFakeMatch(null),
    showPaywall,
    dismissPaywall: () => setShowPaywall(false),
    upgrade,
    swipe,
    restart,
  };
}