import { publicPath } from '../paths';

const key = (label: string) => `<kbd>${label}</kbd>`;
/** Scoreboard bulbs: one per heart. */
const bulbs = (side: string) => `<div class="dd-hearts" data-ref="${side}Hearts">${'<i class="dd-heart"></i>'.repeat(3)}</div>`;
/** Ten-bulb charge strip, lit by the --charge custom property. */
const chargeBulbs = Array.from({ length: 10 }, (_, i) => `<i style="--n:${i + 1}"></i>`).join('');

export const UI_MARKUP = `
  <div class="dd-viewport" data-ref="viewport"></div>
  <div class="dd-letterbox" data-ref="letterbox" aria-hidden="true"><i></i><i></i></div>
  <div class="dd-flash" data-ref="flash" aria-hidden="true"></div>
  <div class="dd-danger" data-ref="danger" aria-hidden="true"></div>

  <!-- Gym scoreboard -->
  <section class="dd-hud" data-ref="hud" aria-label="Scoreboard" hidden>
    <div class="dd-board">
      <div class="dd-board-team home">
        <span class="dd-board-label">HOME</span>
        <span class="dd-board-name">YOU</span>
        ${bulbs('player')}
      </div>
      <div class="dd-board-mid">
        <strong data-ref="timer">1:00</strong>
        <span class="dd-board-period" data-ref="phase">PERIOD 1</span>
        <div class="dd-rounds" data-ref="rounds"></div>
      </div>
      <div class="dd-board-team away">
        <span class="dd-board-label">GUEST</span>
        <span class="dd-board-name" data-ref="opponentName">ROOKIE</span>
        ${bulbs('opponent')}
      </div>
    </div>
    <div class="dd-specials">
      <div class="dd-meter home" data-ref="playerSpecialWrap"><i data-ref="playerSpecial"></i></div>
      <span class="dd-meter-label" data-ref="playerSpecialLabel">Special</span>
      <div class="dd-meter away" data-ref="opponentSpecialWrap"><i data-ref="opponentSpecial"></i></div>
    </div>
  </section>

  <!-- Ball and charge strip -->
  <div class="dd-action" data-ref="action" hidden>
    <div class="dd-charge" data-ref="ballchip"><b aria-hidden="true"></b><span class="dd-charge-bulbs">${chargeBulbs}</span></div>
    <div class="dd-charge-text"><span data-ref="ballText">Grab a ball</span><div class="dd-stamina" data-ref="staminaWrap" title="Stamina"><i data-ref="stamina"></i></div></div>
  </div>

  <div class="dd-callouts" data-ref="callouts" aria-live="polite"></div>
  <div class="dd-announce" data-ref="announce" aria-live="assertive"></div>
  <div class="dd-hints" data-ref="hints" hidden>
    <span>${key('WASD')} move</span><span>${key('Shift')} sprint</span><span>${key('J')} hold to wind up, let go to throw</span>
    <span>${key('K')} catch</span><span>${key('Space')} roll</span><span>${key('C')} duck</span><span>${key('F')} fireball</span>
  </div>
  <button class="dd-pause-btn" data-action="pause" aria-label="Pause" hidden>Timeout</button>

  <!-- Walkout -->
  <div class="dd-vs" data-ref="vs" hidden>
    <div class="dd-vs-tape">
      <div class="dd-vs-side home"><strong>You</strong><span data-ref="vsPlayer">0-0</span></div>
      <span class="dd-vs-mark">vs</span>
      <div class="dd-vs-side away"><strong data-ref="vsName">Rookie</strong><span data-ref="vsRecord"></span></div>
    </div>
    <p class="dd-vs-meta"><span data-ref="vsTeam"></span> <span data-ref="vsMeta"></span></p>
  </div>

  <!-- Title -->
  <main class="dd-screen dd-title" data-screen="title">
    <section class="dd-wall">
      <h1 class="dd-sign"><span>Dodgeball</span><span>Duel</span></h1>
      <p class="dd-sign-sub">City league game night. Three balls on the centre line, best of three rounds.</p>
      <nav class="dd-menu" aria-label="Main menu">
        <button data-nav data-action="career" class="dd-menu-row"><span>Career</span><small data-ref="careerSub">Five rivals stand between you and the league title</small></button>
        <button data-nav data-action="quick" class="dd-menu-row"><span>Quick match</span><small>Play any rival you have unlocked</small></button>
        <button data-nav data-action="practice" class="dd-menu-row"><span>Practice</span><small>Coach throws, you learn to catch and dodge</small></button>
        <button data-nav data-action="howto" class="dd-menu-row"><span>How to play</span><small>Controls and rules</small></button>
        <button data-nav data-action="settings" class="dd-menu-row"><span>Settings</span><small>Sound, picture and controls</small></button>
        <button data-nav data-action="credits" class="dd-menu-row"><span>Credits</span><small>Who made the models, sounds and fonts</small></button>
      </nav>
      <p class="dd-record" data-ref="titleRecord">Record 0–0</p>
    </section>
    <footer class="dd-made"><a href="https://tryalan.ai" target="_blank" rel="noopener">made with <svg viewBox="0 0 11 12" aria-hidden="true"><rect x="0" y="3" width="3" height="9" rx="1.5"/><rect x="4" y="0" width="3" height="6" rx="1.5"/><rect x="8" y="3" width="3" height="9" rx="1.5"/></svg>alan</a></footer>
  </main>

  <!-- Rival select -->
  <main class="dd-screen dd-select" data-screen="select" hidden>
    <section class="dd-sheet-roster">
      <button class="dd-text-btn" data-action="back">Back to menu</button>
      <h2 data-ref="selectMode">Career</h2>
      <div class="dd-roster" data-ref="ladder" role="listbox" aria-label="Rivals"></div>
    </section>
    <article class="dd-card" data-ref="dossier">
      <span class="dd-card-swatch" aria-hidden="true"></span>
      <p class="dd-card-rank" data-ref="dossierRank">Rival 1 of 5</p>
      <h2 data-ref="dossierNick">Rookie</h2>
      <p class="dd-card-name" data-ref="dossierName"></p>
      <p class="dd-card-style" data-ref="dossierStyle"></p>
      <p class="dd-card-bio" data-ref="dossierBio"></p>
      <div class="dd-ratings" data-ref="tape"></div>
      <p class="dd-card-tip"><b>Coach says:</b> <span data-ref="dossierTip"></span></p>
      <div class="dd-options" data-ref="options">
        <span>Round length</span>
        <div class="dd-toggle" role="radiogroup" aria-label="Round length"><button data-round-length="45">0:45</button><button data-round-length="60">1:00</button><button data-round-length="90">1:30</button></div>
      </div>
      <button class="dd-cta" data-nav data-action="fight">Play this match <kbd>Enter</kbd></button>
    </article>
  </main>

  <!-- How to play -->
  <section class="dd-screen dd-modal" data-screen="howto" hidden aria-label="How to play">
    <div class="dd-sheet dd-sheet-wide">
      <div class="dd-sheet-head"><h2>How to play</h2><button class="dd-close" data-nav data-action="close" aria-label="Close">Close</button></div>
      <div class="dd-guide">
        <section>
          <h3>Controls</h3>
          <table class="dd-keys">
            <tr><td>Move</td><td>${key('W')}${key('A')}${key('S')}${key('D')}</td><td>left stick</td></tr>
            <tr><td>Sprint</td><td>hold ${key('Shift')}</td><td>LB</td></tr>
            <tr><td>Throw</td><td>hold ${key('J')} or left mouse, let go</td><td>RT</td></tr>
            <tr><td>Curve a throw</td><td>${key('A')} or ${key('D')} as you let go</td><td>stick</td></tr>
            <tr><td>Catch or block</td><td>${key('K')} or right mouse</td><td>A or RB</td></tr>
            <tr><td>Roll</td><td>${key('Space')}</td><td>B</td></tr>
            <tr><td>Duck</td><td>hold ${key('C')}</td><td>LT</td></tr>
            <tr><td>Fireball</td><td>${key('F')}</td><td>Y</td></tr>
            <tr><td>Timeout</td><td>${key('Esc')}</td><td>Start</td></tr>
          </table>
        </section>
        <section>
          <h3>Rules</h3>
          <p>Three balls sit on the centre line. At the whistle, sprint for them. You can't cross the line.</p>
          <p>You have three bulbs on the scoreboard. A hit costs one. If your throw is caught, that costs one too.</p>
          <p>A ball that touches the floor or a wall is dead until someone picks it up. Hold a ball for seven seconds and it throws itself.</p>
          <p>Win two rounds to take the match. Tied when the clock runs out? Next hit wins.</p>
        </section>
        <section>
          <h3>Staying in</h3>
          <p>Press catch as the ring at your feet closes. Catch when it flashes white for a perfect catch.</p>
          <p>If you're already holding a ball, catch becomes a block.</p>
          <p>Rolling makes you untouchable for a moment. Ducking lets chest-high throws fly over.</p>
        </section>
        <section>
          <h3>Getting them out</h3>
          <p>The longer you wind up, the faster the ball. Hold left or right as you let go to curve it, which makes it much harder to catch.</p>
          <p>Hits, catches and close calls fill your special meter. When it's full, press ${key('F')} for a fireball: it takes two bulbs and only a perfect catch stops it.</p>
        </section>
      </div>
    </div>
  </section>

  <!-- Timeout -->
  <section class="dd-screen dd-modal" data-screen="pause" hidden aria-label="Timeout">
    <div class="dd-sheet dd-sheet-narrow">
      <div class="dd-sheet-head"><h2>Timeout</h2></div>
      <p class="dd-muted" data-ref="pauseInfo"></p>
      <div class="dd-buttons">
        <button class="dd-cta" data-nav data-action="resume">Back to the game <kbd>Esc</kbd></button>
        <button class="dd-btn" data-nav data-action="rematch" data-ref="pauseRestart">Restart match</button>
        <button class="dd-btn" data-nav data-action="howto">How to play</button>
        <button class="dd-btn" data-nav data-action="settings">Settings</button>
        <button class="dd-btn quiet" data-nav data-action="quit">Leave match</button>
      </div>
    </div>
  </section>

  <!-- Final -->
  <section class="dd-screen dd-modal dd-results" data-screen="results" hidden aria-label="Result">
    <div class="dd-sheet dd-result-sheet">
      <span hidden data-ref="resultEyebrow"></span>
      <div class="dd-result-top">
        <h2 class="dd-result-title" data-ref="resultTitle">Victory</h2>
        <div class="dd-grade" data-ref="resultGrade"><small>Grade</small><b>A</b></div>
      </div>
      <p class="dd-result-score" data-ref="resultMethod"></p>
      <p class="dd-muted" data-ref="resultDetail"></p>
      <div class="dd-unlock" data-ref="unlock" hidden></div>
      <div class="dd-statgrid" data-ref="compare"></div>
      <div class="dd-buttons row">
        <button class="dd-cta" data-nav data-action="next" data-ref="nextBtn">Face the next rival</button>
        <button class="dd-btn" data-nav data-action="rematch">Rematch</button>
        <button class="dd-btn quiet" data-nav data-action="quit">Main menu</button>
      </div>
    </div>
  </section>

  <!-- Settings -->
  <section class="dd-screen dd-modal" data-screen="settings" hidden aria-label="Settings">
    <div class="dd-sheet">
      <div class="dd-sheet-head"><h2>Settings</h2><button class="dd-close" data-nav data-action="close" aria-label="Close">Close</button></div>
      <label class="dd-row"><span>Volume</span><input type="range" min="0" max="1" step="0.05" data-setting="volume"></label>
      <label class="dd-row"><span>Sound effects</span><input type="checkbox" data-setting="sound"></label>
      <label class="dd-row"><span>Music</span><input type="checkbox" data-setting="music"></label>
      <label class="dd-row"><span>High quality <small>Bloom, shadows and full resolution</small></span><input type="checkbox" data-setting="quality"></label>
      <label class="dd-row"><span>Camera shake</span><input type="checkbox" data-setting="cameraShake"></label>
      <label class="dd-row"><span>Reduced motion <small>Turns off shake and flashes</small></span><input type="checkbox" data-setting="reducedMotion"></label>
      <label class="dd-row"><span>Control hints</span><input type="checkbox" data-setting="hints"></label>
      <label class="dd-row"><span>Touch controls</span><input type="checkbox" data-setting="touchControls"></label>
      <div class="dd-buttons row">
        <button class="dd-cta" data-nav data-action="close">Done</button>
        <button class="dd-btn quiet" data-nav data-action="reset-career">Reset career</button>
      </div>
    </div>
  </section>

  <!-- Credits -->
  <section class="dd-screen dd-modal" data-screen="credits" hidden aria-label="Credits">
    <div class="dd-sheet dd-sheet-wide">
      <div class="dd-sheet-head"><h2>Credits</h2><button class="dd-close" data-nav data-action="close" aria-label="Close">Close</button></div>
      <pre class="dd-credits" data-ref="creditsText">Loading credits…</pre>
      <div class="dd-links"><a href="https://quaternius.com" target="_blank" rel="noopener">Quaternius</a><a href="https://opengameart.org" target="_blank" rel="noopener">OpenGameArt</a><a href="${publicPath('CREDITS.md')}" target="_blank" rel="noopener">Full credits file</a></div>
    </div>
  </section>

  <!-- Touch -->
  <div class="dd-touch" data-ref="touch" hidden>
    <div class="dd-touch-pad">
      <button data-control="up" aria-label="Forward">▲</button><button data-control="left" aria-label="Left">◀</button>
      <button data-control="down" aria-label="Back">▼</button><button data-control="right" aria-label="Right">▶</button>
    </div>
    <div class="dd-touch-buttons">
      <button data-control="special" class="t-special">Fireball</button>
      <button data-control="duck" class="t-duck">Duck</button>
      <button data-control="dodge" class="t-dodge">Roll</button>
      <button data-control="sprint" class="t-sprint">Sprint</button>
      <button data-control="catch" class="t-catch">Catch</button>
      <button data-control="throw" class="t-throw">Throw</button>
    </div>
  </div>

  <div class="dd-toast" data-ref="toast" role="status"></div>
`;
