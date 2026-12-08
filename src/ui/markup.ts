import { publicPath } from '../paths';

const key = (label: string) => `<kbd>${label}</kbd>`;
const hearts = (side: string) => `<div class="dd-hearts" data-ref="${side}Hearts">${'<i class="dd-heart"></i>'.repeat(3)}</div>`;

const icon = {
  trophy: '<svg viewBox="0 0 24 24"><path d="M7 3h10v3h3v2a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 8.6 13 5 5 0 0 1 4 8V6h3zm0 5V8H6a3 3 0 0 0 1 2.2zm10 0v2.2A3 3 0 0 0 18 8z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="1.8"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a2 2 0 0 0-2 2 2 2 0 0 0-2-2H4z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M10 2h4l.6 2.6 2.2 1 2.3-1.4 2.8 2.8-1.4 2.3 1 2.2L24 12l-2.5.6-1 2.2 1.4 2.3-2.8 2.8-2.3-1.4-2.2 1L14 22h-4l-.6-2.6-2.2-1-2.3 1.4-2.1-2.8 1.4-2.3-1-2.2L0 12l2.6-.6 1-2.2-1.4-2.3 2.8-2.8 2.3 1.4 2.2-1zm2 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z"/></svg>',
};

export const UI_MARKUP = `
  <div class="dd-viewport" data-ref="viewport"></div>
  <div class="dd-letterbox" data-ref="letterbox" aria-hidden="true"><i></i><i></i></div>
  <div class="dd-flash" data-ref="flash" aria-hidden="true"></div>
  <div class="dd-danger" data-ref="danger" aria-hidden="true"></div>

  <!-- Broadcast scorebug -->
  <section class="dd-hud" data-ref="hud" aria-label="Match status" hidden>
    <div class="dd-bug">
      <div class="dd-bug-side home"><span class="dd-badge">YOU</span>${hearts('player')}</div>
      <div class="dd-bug-clock"><strong data-ref="timer">1:00</strong><div class="dd-rounds" data-ref="rounds"></div></div>
      <div class="dd-bug-side away">${hearts('opponent')}<span class="dd-badge" data-ref="opponentName">ROOKIE</span></div>
    </div>
    <div class="dd-meters">
      <div class="dd-meter home" data-ref="playerSpecialWrap"><i data-ref="playerSpecial"></i><span data-ref="playerSpecialLabel">SPECIAL</span></div>
      <small class="dd-phase" data-ref="phase">ROUND 1</small>
      <div class="dd-meter away" data-ref="opponentSpecialWrap"><i data-ref="opponentSpecial"></i><span>SPECIAL</span></div>
    </div>
  </section>

  <!-- Throw orb -->
  <div class="dd-action" data-ref="action" hidden>
    <div class="dd-orb" data-ref="ballchip"><b></b></div>
    <div class="dd-orb-label"><span data-ref="ballText">GRAB A BALL</span><div class="dd-stamina" data-ref="staminaWrap"><i data-ref="stamina"></i></div></div>
  </div>

  <div class="dd-callouts" data-ref="callouts" aria-live="polite"></div>
  <div class="dd-announce" data-ref="announce" aria-live="assertive"></div>
  <div class="dd-hints" data-ref="hints" hidden>
    <span>${key('WASD')} Move</span><span>${key('Shift')} Sprint</span><span>${key('J')} Hold, release to throw</span>
    <span>${key('K')} Catch</span><span>${key('Space')} Dodge</span><span>${key('C')} Duck</span><span>${key('F')} Fireball</span>
  </div>
  <button class="dd-round-btn dd-pause-btn" data-action="pause" aria-label="Pause" hidden>❚❚</button>

  <!-- VS -->
  <div class="dd-vs" data-ref="vs" hidden>
    <div class="dd-vs-panel home"><small>HOME</small><strong>YOU</strong><span data-ref="vsPlayer">0-0</span></div>
    <div class="dd-vs-panel away"><small data-ref="vsTeam">AWAY</small><strong data-ref="vsName">ROOKIE</strong><span data-ref="vsRecord"></span></div>
    <div class="dd-vs-mark"><span>VS</span></div>
    <p class="dd-vs-meta" data-ref="vsMeta"></p>
  </div>

  <!-- Title -->
  <main class="dd-screen dd-title" data-screen="title">
    <header class="dd-topbar"><span class="dd-chip">CITY LEAGUE · GAME NIGHT</span><span class="dd-chip dd-chip-strong" data-ref="titleRecord">RECORD 0-0</span></header>
    <div class="dd-hero">
      <div class="dd-logo" aria-label="Dodgeball Duel">
        <span class="dd-logo-line">DODGE<span class="dd-logo-ball" aria-hidden="true"></span>BALL</span>
        <span class="dd-logo-tag">DUEL</span>
      </div>
      <p class="dd-tagline">Catch it. Dodge it. Throw it back <em>harder.</em></p>
    </div>
    <nav class="dd-tiles" aria-label="Main menu">
      <button data-nav data-action="career" class="dd-tile hot">${icon.trophy}<span>Career</span><small data-ref="careerSub">Beat five rivals</small></button>
      <button data-nav data-action="quick" class="dd-tile">${icon.bolt}<span>Quick Match</span><small>Any unlocked rival</small></button>
      <button data-nav data-action="practice" class="dd-tile">${icon.target}<span>Practice</span><small>Learn to catch</small></button>
      <button data-nav data-action="howto" class="dd-tile">${icon.book}<span>How to Play</span><small>Rules &amp; controls</small></button>
      <button data-nav data-action="settings" class="dd-tile">${icon.gear}<span>Settings</span><small>Audio &amp; video</small></button>
      <button data-nav data-action="credits" class="dd-tile">${icon.star}<span>Credits</span><small>Open assets</small></button>
    </nav>
    <footer class="dd-bottombar"><span>${key('←')}${key('→')} Choose</span><span>${key('Enter')} Go</span><span>${key('Esc')} Back</span><span>Gamepad ready</span></footer>
  </main>

  <!-- Rival select -->
  <main class="dd-screen dd-select" data-screen="select" hidden>
    <header class="dd-topbar"><button class="dd-pill" data-action="back">← Back</button><span class="dd-chip dd-chip-strong" data-ref="selectMode">CAREER</span></header>
    <article class="dd-report" data-ref="dossier">
      <div class="dd-report-head">
        <span class="dd-report-rank" data-ref="dossierRank">RIVAL 1</span>
        <h2 data-ref="dossierNick">ROOKIE</h2>
        <p data-ref="dossierName"></p>
        <span class="dd-report-style" data-ref="dossierStyle"></span>
      </div>
      <p class="dd-report-bio" data-ref="dossierBio"></p>
      <div class="dd-ratings" data-ref="tape"></div>
      <div class="dd-note"><b>Coach's notes</b><p data-ref="dossierTip"></p></div>
      <div class="dd-options" data-ref="options">
        <span>Round length</span>
        <div class="dd-toggle" role="radiogroup" aria-label="Round length"><button data-round-length="45">0:45</button><button data-round-length="60">1:00</button><button data-round-length="90">1:30</button></div>
      </div>
      <button class="dd-cta" data-nav data-action="fight">PLAY <kbd>Enter</kbd></button>
    </article>
    <div class="dd-cards" data-ref="ladder" role="listbox" aria-label="Rivals"></div>
  </main>

  <!-- How to play -->
  <section class="dd-screen dd-modal" data-screen="howto" hidden aria-label="How to play">
    <div class="dd-sheet dd-sheet-wide">
      <div class="dd-sheet-head"><h2>How to Play</h2><button class="dd-round-btn" data-nav data-action="close" aria-label="Close">✕</button></div>
      <div class="dd-guide">
        <section class="dd-guide-card c1">
          <h3>Controls</h3>
          <table class="dd-keys">
            <tr><td>Move</td><td>${key('W')}${key('A')}${key('S')}${key('D')}</td><td>Left stick</td></tr>
            <tr><td>Sprint</td><td>hold ${key('Shift')}</td><td>LB</td></tr>
            <tr><td>Throw</td><td>hold, release ${key('J')} / left mouse</td><td>RT</td></tr>
            <tr><td>Curve</td><td>${key('A')}/${key('D')} as you release</td><td>stick</td></tr>
            <tr><td>Catch · block</td><td>${key('K')} / right mouse</td><td>A · RB</td></tr>
            <tr><td>Dodge roll</td><td>${key('Space')}</td><td>B</td></tr>
            <tr><td>Duck</td><td>hold ${key('C')}</td><td>LT</td></tr>
            <tr><td>Fireball</td><td>${key('F')}</td><td>Y</td></tr>
            <tr><td>Pause</td><td>${key('Esc')}</td><td>Start</td></tr>
          </table>
        </section>
        <section class="dd-guide-card c2">
          <h3>The rules</h3>
          <ul>
            <li><b>Rush.</b> Three balls wait on the centre line. Sprint for them at the whistle.</li>
            <li><b>Stay home.</b> You can't cross the centre line.</li>
            <li><b>Three hearts.</b> Get hit, lose one. Get your throw caught, lose one.</li>
            <li><b>Dead balls.</b> Once a ball touches the floor or a wall it's harmless.</li>
            <li><b>Shot clock.</b> Hold a ball 7 seconds and it throws itself.</li>
            <li><b>Best of three</b> rounds. Level at the buzzer? Sudden death.</li>
          </ul>
        </section>
        <section class="dd-guide-card c3">
          <h3>Defence</h3>
          <ul>
            <li><b>Catch</b> as the ring at your feet shrinks. <em>White flash = perfect catch.</em></li>
            <li><b>Block.</b> With a ball in hand, catch knocks throws away.</li>
            <li><b>Dodge roll</b> is briefly invincible. Roll late for a near-miss bonus.</li>
            <li><b>Duck</b> under chest-high throws.</li>
          </ul>
        </section>
        <section class="dd-guide-card c4">
          <h3>Offence</h3>
          <ul>
            <li><b>Charge</b> longer for a faster ball.</li>
            <li><b>Curve</b> it: hold left or right as you let go. Much harder to catch.</li>
            <li><b>Fireball.</b> Fill the meter with hits, catches and near misses, then press ${key('F')}. Two hearts, perfect-catch only.</li>
          </ul>
        </section>
      </div>
    </div>
  </section>

  <!-- Pause -->
  <section class="dd-screen dd-modal" data-screen="pause" hidden aria-label="Paused">
    <div class="dd-sheet dd-sheet-narrow">
      <div class="dd-sheet-head"><h2>Timeout</h2></div>
      <p class="dd-muted" data-ref="pauseInfo"></p>
      <div class="dd-buttons">
        <button class="dd-cta" data-nav data-action="resume">Resume <kbd>Esc</kbd></button>
        <button class="dd-pill" data-nav data-action="rematch" data-ref="pauseRestart">Restart match</button>
        <button class="dd-pill" data-nav data-action="howto">How to play</button>
        <button class="dd-pill" data-nav data-action="settings">Settings</button>
        <button class="dd-pill ghost" data-nav data-action="quit">Quit to menu</button>
      </div>
    </div>
  </section>

  <!-- Results -->
  <section class="dd-screen dd-modal dd-results" data-screen="results" hidden aria-label="Result">
    <div class="dd-sheet dd-result-sheet">
      <div class="dd-stamp" data-ref="resultGrade"><small>GRADE</small><b>A</b></div>
      <span class="dd-chip" data-ref="resultEyebrow">FINAL</span>
      <h2 class="dd-result-title" data-ref="resultTitle">VICTORY</h2>
      <p class="dd-result-score" data-ref="resultMethod"></p>
      <p class="dd-muted" data-ref="resultDetail"></p>
      <div class="dd-unlock" data-ref="unlock" hidden></div>
      <div class="dd-statgrid" data-ref="compare"></div>
      <div class="dd-buttons row">
        <button class="dd-cta" data-nav data-action="next" data-ref="nextBtn">Next rival →</button>
        <button class="dd-pill" data-nav data-action="rematch">Rematch</button>
        <button class="dd-pill ghost" data-nav data-action="quit">Main menu</button>
      </div>
    </div>
  </section>

  <!-- Settings -->
  <section class="dd-screen dd-modal" data-screen="settings" hidden aria-label="Settings">
    <div class="dd-sheet">
      <div class="dd-sheet-head"><h2>Settings</h2><button class="dd-round-btn" data-nav data-action="close" aria-label="Close">✕</button></div>
      <label class="dd-row"><span>Volume</span><input type="range" min="0" max="1" step="0.05" data-setting="volume"></label>
      <label class="dd-row"><span>Sound effects</span><input type="checkbox" data-setting="sound"></label>
      <label class="dd-row"><span>Music</span><input type="checkbox" data-setting="music"></label>
      <label class="dd-row"><span>High quality <small>Bloom, shadows, full resolution</small></span><input type="checkbox" data-setting="quality"></label>
      <label class="dd-row"><span>Camera shake</span><input type="checkbox" data-setting="cameraShake"></label>
      <label class="dd-row"><span>Reduced motion <small>No shake or flashes</small></span><input type="checkbox" data-setting="reducedMotion"></label>
      <label class="dd-row"><span>Control hints</span><input type="checkbox" data-setting="hints"></label>
      <label class="dd-row"><span>Touch controls</span><input type="checkbox" data-setting="touchControls"></label>
      <div class="dd-buttons row">
        <button class="dd-cta" data-nav data-action="close">Done</button>
        <button class="dd-pill ghost" data-nav data-action="reset-career">Reset career</button>
      </div>
    </div>
  </section>

  <!-- Credits -->
  <section class="dd-screen dd-modal" data-screen="credits" hidden aria-label="Credits">
    <div class="dd-sheet dd-sheet-wide">
      <div class="dd-sheet-head"><h2>Credits</h2><button class="dd-round-btn" data-nav data-action="close" aria-label="Close">✕</button></div>
      <pre class="dd-credits" data-ref="creditsText">Loading…</pre>
      <div class="dd-links"><a href="https://quaternius.com" target="_blank" rel="noopener">Quaternius</a><a href="https://opengameart.org" target="_blank" rel="noopener">OpenGameArt</a><a href="${publicPath('CREDITS.md')}" target="_blank" rel="noopener">CREDITS.md</a></div>
    </div>
  </section>

  <!-- Touch -->
  <div class="dd-touch" data-ref="touch" hidden>
    <div class="dd-touch-pad">
      <button data-control="up" aria-label="Forward">▲</button><button data-control="left" aria-label="Left">◀</button>
      <button data-control="down" aria-label="Back">▼</button><button data-control="right" aria-label="Right">▶</button>
    </div>
    <div class="dd-touch-buttons">
      <button data-control="special" class="t-special">FIRE</button>
      <button data-control="duck" class="t-duck">DUCK</button>
      <button data-control="dodge" class="t-dodge">ROLL</button>
      <button data-control="sprint" class="t-sprint">RUN</button>
      <button data-control="catch" class="t-catch">CATCH</button>
      <button data-control="throw" class="t-throw">THROW</button>
    </div>
  </div>

  <div class="dd-toast" data-ref="toast" role="status"></div>
`;
