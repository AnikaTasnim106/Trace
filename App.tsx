import { useState } from 'react';
import { Practice } from './ui/Practice';
import { MapPage } from './ui/MapPage';
import { AboutPage } from './ui/AboutPage';
import { StudyPage } from './ui/StudyPage';
import { ClassPage } from './ui/ClassPage';
import { loadMap, saveMap, type MapState } from './state/store';

type Page = 'practice' | 'map' | 'about' | 'study' | 'class';

export default function App() {
  const [page, setPage] = useState<Page>(() => {
    const h = location.hash.slice(1);
    return (['study', 'about', 'class', 'map'].includes(h) ? h : 'practice') as Page;
  });
  const [map, setMap] = useState<MapState>(loadMap);
  const go = (p: Page) => { setPage(p); history.replaceState(null, '', p === 'practice' ? location.pathname : `#${p}`); window.scrollTo(0, 0); };
  const updateMap = (m: MapState) => { setMap(m); saveMap(m); };

  return (
    <div className="app">
      <header className="top">
        <button className="wordmark" onClick={() => go('practice')} aria-label="TRACE home">
          <span className="wordmark-main">TRACE</span><span className="wordmark-sub">an algorithm-trace debugger</span>
        </button>
        <nav aria-label="Main">
          <button className={page === 'practice' ? 'on' : ''} onClick={() => go('practice')}>Practice</button>
          <button className={page === 'map' ? 'on' : ''} onClick={() => go('map')}>My misconceptions{map.events.length ? ` (${new Set(map.events.map((e) => e.code)).size})` : ''}</button>
          <button className={page === 'class' ? 'on' : ''} onClick={() => go('class')}>For teachers</button>
          <button className={page === 'about' ? 'on' : ''} onClick={() => go('about')}>How it works</button>
        </nav>
      </header>
      <main>
        {page === 'practice' && <Practice map={map} updateMap={updateMap} />}
        {page === 'map' && <MapPage map={map} updateMap={updateMap} onPractice={() => go('practice')} />}
        {page === 'about' && <AboutPage />}
        {page === 'study' && <StudyPage />}
        {page === 'class' && <ClassPage />}
      </main>
      <footer className="foot">
        <p>TRACE runs entirely in your browser. Your misconception map is stored on this device only. Teachers: <button className="quiet" onClick={() => go('class')}>see your class’s misconceptions</button> or <button className="quiet" onClick={() => go('study')}>run a pilot in study mode</button>.</p>
      </footer>
    </div>
  );
}

