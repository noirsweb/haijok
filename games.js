// Three small games: cat chess, paw tic-tac-toe and memory match
(() => {
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Chess (you are white)
if (window.Chess) {
  const glyph = {p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'}, worth = {p:1,n:3,b:3.2,r:5,q:9,k:0};
  let game = new Chess(), from = null, timer = 0;
  const score = () => game.board().flat().reduce((s, p, i) => p ? s + (p.color === 'b' ? 1 : -1) * (worth[p.type] + (p.type !== 'k' ? (3.5 - Math.abs(3.5 - i % 8)) * .03 : 0)) : s, 0);
  const search = (depth, a, b) => {
    if (game.in_checkmate()) return game.turn() === 'b' ? -100 - depth : 100 + depth;
    if (game.in_draw() || game.in_stalemate()) return 0;
    if (!depth) return score();
    const max = game.turn() === 'b';
    let best = max ? -999 : 999;
    for (const m of game.moves()) {
      game.move(m); const v = search(depth - 1, a, b); game.undo();
      if (max) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); b = Math.min(b, v); }
      if (a >= b) break;
    }
    return best;
  };
  const reply = () => {
    let best = null, top = -999;
    for (const m of shuffle(game.moves())) { game.move(m); const v = search(1, -999, 999); game.undo(); if (v > top) { top = v; best = m; } }
    if (best) game.move(best);
    draw();
  };
  const draw = () => {
    const targets = from ? game.moves({square: from, verbose: true}).map(m => m.to) : [];
    $('board').replaceChildren(...game.board().flatMap((row, y) => row.map((p, x) => {
      const sq = 'abcdefgh'[x] + (8 - y);
      const b = el('button', 'sq' + ((x + y) % 2 ? ' dark' : '') + (sq === from ? ' sel' : '') + (targets.includes(sq) ? ' to' : ''), p ? glyph[p.type] + '\uFE0E' : '');
      if (p) b.classList.add(p.color === 'w' ? 'white' : 'black');
      b.setAttribute('aria-label', sq + (p ? ' ' + (p.color === 'w' ? 'white ' : 'black ') + p.type : ''));
      b.onclick = () => {
        if (game.turn() !== 'w' || game.game_over()) return;
        if (from && targets.includes(sq)) { game.move({from, to: sq, promotion: 'q'}); from = null; draw(); timer = setTimeout(reply, 250); return; }
        from = p && p.color === 'w' ? sq : null; draw();
      };
      return b;
    })));
    $('chessmsg').textContent = game.in_checkmate() ? (game.turn() === 'b' ? 'You win! 🎉' : 'Neko wins! 😹') : game.game_over() ? "It's a draw 🤝" : game.turn() === 'b' ? 'Neko is thinking… 🐱' : game.in_check() ? 'Check! Save your king 👑' : 'Your turn (white) 🐾';
  };
  $('chessnew').onclick = () => { clearTimeout(timer); game = new Chess(); from = null; draw(); };
  draw();
} else $('chessmsg').textContent = 'Chess could not load. Refresh to try again.';

// Tic-tac-toe
const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let cells, done, wait = 0;
const won = m => lines.some(l => l.every(i => cells[i] === m));
const drawT = msg => {
  $('ttt').replaceChildren(...cells.map((v, i) => { const b = el('button', 'tile', v); b.setAttribute('aria-label', 'square ' + (i + 1) + ' ' + v); b.onclick = () => play(i); return b; }));
  $('tttmsg').textContent = msg;
};
const end = m => { if (won(m)) { done = true; drawT(m === '🐾' ? 'You win! 🎉' : 'Neko wins! 😹'); } else if (cells.every(Boolean)) { done = true; drawT("It's a draw 🤝"); } return done; };
const play = i => {
  if (done || wait || cells[i]) return;
  cells[i] = '🐾'; if (end('🐾')) return; drawT('Neko is thinking…');
  wait = setTimeout(() => {
    wait = 0;
    const free = shuffle(cells.map((v, j) => v ? -1 : j).filter(j => j >= 0));
    const finds = m => free.find(j => { cells[j] = m; const w = won(m); cells[j] = ''; return w; });
    // Neko sometimes misses a block, so it can be beaten
    const pick = finds('🐟') ?? (Math.random() < .75 ? finds('🐾') : undefined) ?? (free.includes(4) && Math.random() < .6 ? 4 : free[0]);
    cells[pick] = '🐟'; if (!end('🐟')) drawT('Your turn 🐾');
  }, 300);
};
const newT = () => { clearTimeout(wait); wait = 0; cells = Array(9).fill(''); done = false; drawT('Your turn 🐾'); };
$('tttnew').onclick = newT; newT();

// Memory match
let open = [], moves = 0, found = 0, flip = 0;
const newM = () => {
  clearTimeout(flip); flip = 0; open = []; moves = found = 0;
  $('mem').replaceChildren(...shuffle(['🐱','🌸','🍡','🍣','🎐','🍙'].flatMap(x => [x, x])).map(face => {
    const b = el('button', 'tile', '❔'); b.setAttribute('aria-label', 'hidden card');
    b.onclick = () => {
      if (flip || b.textContent !== '❔') return;
      b.textContent = face; b.setAttribute('aria-label', face); open.push([b, face]);
      if (open.length < 2) return;
      moves++;
      if (open[0][1] === face) { found++; open.forEach(o => o[0].classList.add('got')); open = []; }
      else flip = setTimeout(() => { open.forEach(o => { o[0].textContent = '❔'; o[0].setAttribute('aria-label', 'hidden card'); }); open = []; flip = 0; }, 700);
      $('memmsg').textContent = found === 6 ? 'All matched in ' + moves + ' moves! 🎉' : 'Moves: ' + moves;
    };
    return b;
  }));
  $('memmsg').textContent = 'Find all the pairs 🌸';
};
$('memnew').onclick = newM; newM();
})();
