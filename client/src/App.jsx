import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import HomeScreen from './screens/HomeScreen';
import RoomScreen from './screens/RoomScreen';
import Toasts from './components/Toasts';

function parse(pathname) {
  const match = pathname.match(/^\/sala\/([A-Za-z0-9]{3,10})\/?$/);
  return match ? { name: 'room', code: match[1].toUpperCase() } : { name: 'home' };
}

export default function App() {
  const [route, setRoute] = useState(() => parse(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(parse(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to) => {
    window.history.pushState({}, '', to);
    setRoute(parse(to));
  }, []);

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div
          key={route.name === 'room' ? `room-${route.code}` : 'home'}
          className="screen"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {route.name === 'room' ? <RoomScreen code={route.code} navigate={navigate} /> : <HomeScreen navigate={navigate} />}
        </motion.div>
      </AnimatePresence>
      <Toasts />
      <div id="fx-layer" aria-hidden="true" />
    </>
  );
}
