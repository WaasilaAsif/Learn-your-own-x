import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import copy from "./data/copy.json";
import { shuffle } from "./utils/random";
import { useSwipeGame } from "./hooks/useSwipeGame";
import Header from "./components/Header";
import StatsBar from "./components/StatsBar";
import CardStack from "./components/CardStack";
import ActionButtons from "./components/ActionButtons";
import Toast from "./components/Toast";
import FakeMatchModal from "./components/FakeMatchModal";
import PaywallModal from "./components/PaywallModal";
import EmptyDeck from "./components/EmptyDeck";
import Splash from "./components/Splash";

export default function App() {
  const game = useSwipeGame();
  const [booted, setBooted] = useState(false);
  const finishBoot = useCallback(() => setBooted(true), []);
  const splashLines = useMemo(() => shuffle(copy.loading).slice(0, 3), []);

  // keyboard: left arrow = nope, right arrow = like
  useEffect(() => {
    const onKey = (e) => {
      if (!booted || e.repeat) return;
      if (e.key === "ArrowLeft") game.swipe("left");
      if (e.key === "ArrowRight") game.swipe("right");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [booted, game.swipe]);

  const buttonsDisabled = !booted || game.isEmpty || game.isBlocked;

  return (
    <div className="app">
      <Header app={copy.app} userSock={game.userSock} />

      <StatsBar
        swipes={game.swipes}
        likes={game.likes}
        matches={game.matches}
        matchRate={game.matchRate}
        commentary={game.commentary}
        labels={{ ...copy.stats, matchRateSuffix: "of your likes" }}
      />

      <main className="stage">
        <CardStack
          deck={game.deck}
          index={game.index}
          exitDir={game.exitDir}
          onSwipe={game.swipe}
        />
        {game.isEmpty && <EmptyDeck copy={copy.emptyDeck} onRestart={game.restart} />}
      </main>

      <ActionButtons
        disabled={buttonsDisabled}
        onNope={() => game.swipe("left")}
        onLike={() => game.swipe("right")}
      />

      <Toast toast={game.toast} onDone={game.clearToast} />

      <AnimatePresence>
        {game.fakeMatch && (
          <FakeMatchModal
            key="fake-match"
            match={game.fakeMatch}
            pre={game.fakeMatch.pre}
            buttonLabel={game.fakeMatch.button}
            onClose={game.dismissFakeMatch}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {game.showPaywall && (
          <PaywallModal
            key="paywall"
            paywall={copy.paywall}
            onUpgrade={game.upgrade}
            onClose={game.dismissPaywall}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!booted && (
          <Splash key="splash" name={copy.app.name} lines={splashLines} onDone={finishBoot} />
        )}
      </AnimatePresence>
    </div>
  );
}