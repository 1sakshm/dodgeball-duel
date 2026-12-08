import { publicPath } from '../paths';

const key = (label: string) => `<kbd>${label}</kbd>`;
const hearts = (side: string) => `<div class="dd-hearts" data-ref="${side}Hearts">${'<i class="dd-heart"></i>'.repeat(3)}</div>`;

export const UI_MARKUP = `
  <div class="dd-viewport" data-ref="viewport"></div>
  <div class="dd-letterbox" data-ref="letterbox" aria-hidden="true"><i></i><i></i></div>
  <div class="dd-flash" data-ref="flash" aria-hidden="true"></div>
  <div class="dd-danger" data-ref="danger" aria-hidden="true"></div>

  <section class="dd-hud" data-ref="hud" aria-label="Match status" hidden>
    <div class="dd-hud-side dd-hud-player">
      <div class="dd-hud-name"><span class="dd-corner-chip blue">HOME</span><strong>YOU</strong></div>
      ${hearts('player')}
      <div class="dd-special" data-ref="playerSpecialWrap"><i data-ref="playerSpecial"></i></div>
      <span class="dd-side-label" data-ref="playerSpecialLabel">SPECIAL</span>
    </div>
    <div class="dd-hud-center">
      <div class="dd-rounds" data-ref="rounds"></div>
      <strong class="dd-clock" data-ref="timer">1:00</strong>
      <small class="dd-phase" data-ref="phase">ROUND 1</small>
    </div>
    <div class="dd-hud-side dd-hud-opponent">
      <div class="dd-hud-name"><strong data-ref="opponentName">ROOKIE</strong><span class="dd-corner-chip red">AWAY</span></div>
      ${hearts('opponent')}
      <div class="dd-special" data-ref="opponentSpecialWrap"><i data-ref="opponentSpecial"></i></div>
      <span class="dd-side-label">SPECIAL</span>
    </div>
  </section>

  <div class="dd-action" data-ref="action" hidden>
    <div class="dd-charge" data-ref="charge"><i data-ref="chargeFill"></i></div>
    <div class="dd-ballchip" data-ref="ballchip"><b></b><span data-ref="ballText">GRAB A BALL</span></div>
    <div class="dd-stamina" data-ref="staminaWrap"><i data-ref="stamina"></i></div>
  </div>

  <div class="dd-callouts" data-ref="callouts" aria-live="polite"></div>
  <div class="dd-announce" data-ref="announce" aria-live="assertive"></div>
  <div class="dd-hints" data-ref="hints" hidden>
    <span>${key('WASD')} MOVE</span><span>${key('SHIFT')} SPRINT</span><span>${key('J')} HOLD + RELEASE TO THROW</span><span>${key('K')} CATCH</span>
    <span>${key('SPACE')} DODGE</span><span>${key('C')} DUCK</span><span>${key('F')} SPECIAL</span><span>${key('ESC')} PAUSE</span>
  </div>
  <button class="dd-icon-btn dd-pause-btn" data-action="pause" aria-label="Pause" hidden><span></span><span></span></button>

  <div class="dd-vs" data-ref="vs" hidden>
    <div class="dd-vs-side blue"><small>HOME</small><strong>YOU</strong><span data-ref="vsPlayer">0-0</span></div>
    <div class="dd-vs-mark">VS</div>
    <div class="dd-vs-side red"><small data-ref="vsTeam">AWAY</small><strong data-ref="vsName">ROOKIE</strong><span data-ref="vsRecord"></span></div>
    <p class="dd-vs-meta" data-ref="vsMeta"></p>
  </div>

  <!-- Title -->
  <main class="dd-screen dd-title" data-screen="title">
    <header class="dd-topline"><span>CITY LEAGUE · GAME NIGHT</span><span data-ref="titleRecord">RECORD 0-0</span></header>
    <div class="dd-title-body">
      <div class="dd-logo">
        <span class="dd-logo-eyebrow">ONE COURT · THREE BALLS · NO MERCY</span>
        <h1><span>DODGEBALL</span><span>DUEL</span></h1>
        <p>Catch it, dodge it, duck it, throw it back harder. Five rivals between you and the City League title.</p>
      </div>
      <nav class="dd-main-menu" aria-label="Main menu">
        <button data-nav data-action="career" class="dd-menu-item"><b>01</b><span>CAREER</span><small data-ref="careerSub">Beat five rivals to win the league</small></button>
        <button data-nav data-action="quick" class="dd-menu-item"><b>02</b><span>QUICK MATCH</span><small>Any unlocked rival</small></button>
        <button data-nav data-action="practice" class="dd-menu-item"><b>03</b><span>PRACTICE</span><small>Coach feeds you throws — learn to catch</small></button>
        <button data-nav data-action="howto" class="dd-menu-item"><b>04</b><span>HOW TO PLAY</span><small>Controls and rules</small></button>
        <button data-nav data-action="settings" class="dd-menu-item"><b>05</b><span>SETTINGS</span><small>Audio, video, controls</small></button>
        <button data-nav data-action="credits" class="dd-menu-item"><b>06</b><span>CREDITS</span><small>Open-licensed assets</small></button>
      </nav>
    </div>
    <footer class="dd-footer"><span>${key('↑')}${key('↓')} NAVIGATE</span><span>${key('ENTER')} SELECT</span><span>${key('ESC')} BACK</span><span class="dd-pad-note">GAMEPAD SUPPORTED</span></footer>
  </main>

  <!-- Opponent select -->
  <main class="dd-screen dd-select" data-screen="select" hidden>
    <header class="dd-topline"><button class="dd-back" data-action="back">← BACK</button><span data-ref="selectMode">CAREER</span></header>
    <div class="dd-select-body">
      <div class="dd-ladder" data-ref="ladder" role="listbox" aria-label="Rivals"></div>
      <article class="dd-dossier" data-ref="dossier">
        <span class="dd-eyebrow" data-ref="dossierRank">RIVAL</span>
        <h2 data-ref="dossierNick">ROOKIE</h2>
        <p class="dd-dossier-name" data-ref="dossierName"></p>
        <p class="dd-dossier-style" data-ref="dossierStyle"></p>
        <p class="dd-dossier-bio" data-ref="dossierBio"></p>
        <div class="dd-tape" data-ref="tape"></div>
        <div class="dd-advice"><span>COACH'S NOTES</span><p data-ref="dossierTip"></p></div>
        <div class="dd-fight-options" data-ref="options">
          <span>ROUND LENGTH</span>
          <div class="dd-seg" role="radiogroup" aria-label="Round length"><button data-round-length="45">0:45</button><button data-round-length="60">1:00</button><button data-round-length="90">1:30</button></div>
          <span>BEST OF 3</span>
        </div>
        <button class="dd-btn dd-btn-primary dd-fight-btn" data-nav data-action="fight"><span>PLAY</span>${key('ENTER')}</button>
      </article>
    </div>
  </main>

  <!-- How to play -->
  <section class="dd-screen dd-modal" data-screen="howto" hidden aria-label="How to play">
    <div class="dd-card dd-card-wide">
      <div class="dd-card-head"><div><span class="dd-eyebrow">COACH'S CLIPBOARD</span><h2>HOW TO PLAY</h2></div><button class="dd-icon-btn" data-nav data-action="close" aria-label="Close">×</button></div>
      <div class="dd-howto-grid">
        <section>
          <h3>Controls</h3>
          <table class="dd-keys">
            <tr><td>Move</td><td>${key('W')}${key('A')}${key('S')}${key('D')} / arrows</td><td>Left stick</td></tr>
            <tr><td>Sprint</td><td>hold ${key('SHIFT')}</td><td>LB</td></tr>
            <tr><td>Throw</td><td>hold &amp; release ${key('J')} / left mouse</td><td>RT</td></tr>
            <tr><td>Curve it</td><td>hold ${key('A')} or ${key('D')} as you release</td><td>stick</td></tr>
            <tr><td>Catch / block</td><td>${key('K')} / right mouse</td><td>A / RB</td></tr>
            <tr><td>Dodge roll</td><td>${key('SPACE')} (+ direction)</td><td>B</td></tr>
            <tr><td>Duck</td><td>hold ${key('C')} / ${key('CTRL')}</td><td>LT</td></tr>
            <tr><td>Special throw</td><td>${key('F')} (meter full)</td><td>Y</td></tr>
            <tr><td>Pause</td><td>${key('ESC')} / ${key('P')}</td><td>Start</td></tr>
          </table>
        </section>
        <section>
          <h3>The rules</h3>
          <ul class="dd-moves">
            <li><b>Opening rush</b> Three balls sit on the centre line. Sprint for them at the whistle.</li>
            <li><b>Stay home</b> You can't cross the centre line. Loose balls on your side are yours.</li>
            <li><b>Hearts</b> Each player has three. Get hit, lose one. Lose them all and the round is gone.</li>
            <li><b>Caught out</b> If your throw is caught, <em>you</em> lose a heart.</li>
            <li><b>Dead balls</b> A ball that touches the floor or a wall is harmless until picked up.</li>
            <li><b>Shot clock</b> Hold a ball for 7 seconds and you throw it whether you like it or not.</li>
            <li><b>Match</b> Best of three rounds. Level at the buzzer? Sudden death.</li>
          </ul>
        </section>
        <section>
          <h3>Defence</h3>
          <ul class="dd-moves">
            <li><b>Catch</b> Press catch as the ball arrives. The ring at your feet shrinks — <em>catch when it flashes white</em> for a PERFECT catch.</li>
            <li><b>Block</b> Holding a ball? Catch turns into a block that knocks throws away.</li>
            <li><b>Dodge roll</b> Brief invincibility. Roll late through a throw for a near-miss bonus.</li>
            <li><b>Duck</b> Chest-high throws sail over you. Smart rivals will aim low.</li>
          </ul>
        </section>
        <section>
          <h3>Offence</h3>
          <ul class="dd-moves">
            <li><b>Charge</b> Hold throw longer for a faster ball. Quick taps are easier to catch.</li>
            <li><b>Curve</b> Hold left or right as you release to bend the throw. Curveballs are much harder to catch.</li>
            <li><b>Timing</b> Throw while they are recovering from a throw, a roll or a hit.</li>
          </ul>
        </section>
        <section>
          <h3>Special</h3>
          <ul class="dd-moves">
            <li><b>Fill the meter</b> Hits, catches, perfect catches, blocks and near misses.</li>
            <li><b>Fireball</b> ${key('F')} with a ball in hand: a blazing throw that deals two hearts and can only be caught perfectly.</li>
          </ul>
        </section>
        <section>
          <h3>Tips</h3>
          <ul class="dd-moves">
            <li>Win the opening rush — two balls beat one.</li>
            <li>Read each rival's notes. The Wall catches straight throws; Ghost rolls out of slow ones.</li>
            <li>Practice mode is the best place to learn perfect catches.</li>
          </ul>
        </section>
      </div>
    </div>
  </section>

  <!-- Pause -->
  <section class="dd-screen dd-pause" data-screen="pause" hidden aria-label="Paused">
    <div class="dd-card dd-card-narrow">
      <span class="dd-eyebrow">TIMEOUT</span><h2>PAUSED</h2>
      <p class="dd-muted" data-ref="pauseInfo"></p>
      <div class="dd-stack">
        <button class="dd-btn dd-btn-primary" data-nav data-action="resume">RESUME ${key('ESC')}</button>
        <button class="dd-btn" data-nav data-action="rematch" data-ref="pauseRestart">RESTART MATCH</button>
        <button class="dd-btn" data-nav data-action="howto">HOW TO PLAY</button>
        <button class="dd-btn" data-nav data-action="settings">SETTINGS</button>
        <button class="dd-btn dd-btn-ghost" data-nav data-action="quit">QUIT TO MENU</button>
      </div>
    </div>
  </section>

  <!-- Results -->
  <section class="dd-screen dd-results" data-screen="results" hidden aria-label="Result">
    <div class="dd-results-wrap">
      <div class="dd-results-head">
        <div>
          <span class="dd-eyebrow" data-ref="resultEyebrow">FINAL</span>
          <h2 data-ref="resultTitle">VICTORY</h2>
          <p class="dd-result-method" data-ref="resultMethod"></p>
          <p class="dd-muted" data-ref="resultDetail"></p>
        </div>
        <div class="dd-grade" data-ref="resultGrade"><small>PERFORMANCE</small><b>A</b></div>
      </div>
      <div class="dd-unlock" data-ref="unlock" hidden></div>
      <div class="dd-results-body"><div class="dd-compare" data-ref="compare"></div></div>
      <div class="dd-results-actions">
        <button class="dd-btn dd-btn-primary" data-nav data-action="next" data-ref="nextBtn">NEXT RIVAL</button>
        <button class="dd-btn" data-nav data-action="rematch">REMATCH</button>
        <button class="dd-btn dd-btn-ghost" data-nav data-action="quit">MAIN MENU</button>
      </div>
    </div>
  </section>

  <!-- Settings -->
  <section class="dd-screen dd-modal" data-screen="settings" hidden aria-label="Settings">
    <div class="dd-card dd-settings">
      <div class="dd-card-head"><div><span class="dd-eyebrow">LOCKER ROOM</span><h2>SETTINGS</h2></div><button class="dd-icon-btn" data-nav data-action="close" aria-label="Close">×</button></div>
      <label class="dd-setting"><span>MASTER VOLUME</span><input type="range" min="0" max="1" step="0.05" data-setting="volume"></label>
      <label class="dd-setting"><span>SOUND<small>Whistles, throws, crowd</small></span><input type="checkbox" data-setting="sound"></label>
      <label class="dd-setting"><span>MUSIC</span><input type="checkbox" data-setting="music"></label>
      <label class="dd-setting"><span>HIGH QUALITY<small>Bloom, shadows, full resolution</small></span><input type="checkbox" data-setting="quality"></label>
      <label class="dd-setting"><span>CAMERA SHAKE</span><input type="checkbox" data-setting="cameraShake"></label>
      <label class="dd-setting"><span>REDUCED MOTION<small>No shake or flashes</small></span><input type="checkbox" data-setting="reducedMotion"></label>
      <label class="dd-setting"><span>CONTROL HINTS</span><input type="checkbox" data-setting="hints"></label>
      <label class="dd-setting"><span>TOUCH CONTROLS</span><input type="checkbox" data-setting="touchControls"></label>
      <div class="dd-stack dd-stack-row">
        <button class="dd-btn dd-btn-primary" data-nav data-action="close">DONE</button>
        <button class="dd-btn dd-btn-ghost" data-nav data-action="reset-career">RESET CAREER</button>
      </div>
    </div>
  </section>

  <!-- Credits -->
  <section class="dd-screen dd-modal" data-screen="credits" hidden aria-label="Credits">
    <div class="dd-card dd-card-wide">
      <div class="dd-card-head"><div><span class="dd-eyebrow">OPEN &amp; LICENSED</span><h2>CREDITS</h2></div><button class="dd-icon-btn" data-nav data-action="close" aria-label="Close">×</button></div>
      <pre class="dd-credits" data-ref="creditsText">Loading…</pre>
      <div class="dd-links"><a href="https://quaternius.com" target="_blank" rel="noopener">QUATERNIUS</a><a href="https://opengameart.org" target="_blank" rel="noopener">OPENGAMEART</a><a href="${publicPath('CREDITS.md')}" target="_blank" rel="noopener">CREDITS.md</a></div>
    </div>
  </section>

  <!-- Touch -->
  <div class="dd-touch" data-ref="touch" hidden>
    <div class="dd-touch-move">
      <button data-control="up" aria-label="Forward">▲</button><button data-control="left" aria-label="Left">◀</button>
      <button data-control="down" aria-label="Back">▼</button><button data-control="right" aria-label="Right">▶</button>
    </div>
    <div class="dd-touch-def"><button data-control="duck">DUCK</button><button data-control="dodge">DODGE</button><button data-control="special">SPECIAL</button></div>
    <div class="dd-touch-atk"><button data-control="catch">CATCH</button><button data-control="throw" class="dd-touch-throw">THROW</button><button data-control="sprint">SPRINT</button></div>
  </div>

  <div class="dd-toast" data-ref="toast" role="status"></div>
`;
