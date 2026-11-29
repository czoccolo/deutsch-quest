// Gestione leggera dei progressi in localStorage (nessun backend richiesto)
const DeutschStorage = (() => {
  const KEY = 'deutsch_quest_progress_v1';

  const defaultData = {
    xp: 0,
    streak: 0,
    lastPlayedDate: null,
    soundEnabled: true,
    missions: {}
  };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredClone(defaultData);
      const parsed = JSON.parse(raw);
      return {
        ...defaultData,
        ...parsed,
        missions: { ...(parsed.missions || {}) }
      };
    } catch {
      return structuredClone(defaultData);
    }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // Ignora errori in modalità privata molto restrittiva
    }
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function yesterdayISO() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function recordMissionResult(missionId, correctCount, totalCount) {
    const data = load();
    const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0;
    const earnedXp = correctCount * 10 + stars * 20;

    // Aggiorna streak giornaliero
    const today = todayISO();
    if (data.lastPlayedDate !== today) {
      if (data.lastPlayedDate === yesterdayISO()) {
        data.streak = (data.streak || 0) + 1;
      } else {
        data.streak = 1;
      }
      data.lastPlayedDate = today;
    }

    data.xp = (data.xp || 0) + earnedXp;

    const prev = data.missions[missionId] || { bestScore: 0, bestTotal: totalCount, stars: 0, plays: 0 };
    data.missions[missionId] = {
      bestScore: Math.max(prev.bestScore, correctCount),
      bestTotal: totalCount,
      stars: Math.max(prev.stars, stars),
      plays: (prev.plays || 0) + 1,
      lastPlayed: today
    };

    save(data);
    return { earnedXp, stars, pct, data };
  }

  function totalStars(data) {
    return Object.values(data.missions || {}).reduce((acc, m) => acc + (m.stars || 0), 0);
  }

  function isSoundEnabled() {
    return load().soundEnabled !== false;
  }

  function toggleSound() {
    const data = load();
    data.soundEnabled = !isSoundEnabled();
    save(data);
    return data.soundEnabled;
  }

  // Piccoli suoni sintetici con Web Audio API (zero file mp3 esterni)
  let audioCtx = null;
  function playTone(type) {
    if (!isSoundEnabled()) return;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'ok') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'err') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.18);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = 'triangle';
          o.connect(g);
          g.connect(audioCtx.destination);
          o.frequency.setValueAtTime(freq, now + i * 0.09);
          g.gain.setValueAtTime(0.12, now + i * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.22);
          o.start(now + i * 0.09);
          o.stop(now + i * 0.09 + 0.22);
        });
      }
    } catch {
      // Ignora se audio non disponibile
    }
  }

  return {
    load,
    recordMissionResult,
    totalStars,
    isSoundEnabled,
    toggleSound,
    playTone
  };
})();
