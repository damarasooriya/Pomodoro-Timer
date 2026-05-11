/* ============================================================
   ANALYTICS.JS — Analytics panel rendering
   ============================================================ */

const Analytics = (() => {

  // ── Render analytics panel content ───────────────────────
  function render(container) {
    const data    = Storage.getAnalytics();
    const history = Storage.getHistory();
    const tasks   = Storage.getTasks();

    const completedTasks = tasks.filter(t => t.completed).length;
    const today          = new Date().toISOString().slice(0, 10);
    const todayData      = data.dailyData?.[today] || { sessions: 0, minutes: 0 };

    container.innerHTML = '';

    // ── Stat cards ────────────────────────────────────────
    const grid = el('div', 'stat-grid');

    grid.appendChild(statCard('Today', todayData.sessions, 'sessions'));
    grid.appendChild(statCard('Focus Time', formatMinutes(todayData.minutes), ''));
    grid.appendChild(statCard('All Time', data.totalFocusSessions, 'sessions'));
    grid.appendChild(statCard('Tasks Done', completedTasks, 'completed'));

    container.appendChild(grid);

    // ── Streak ───────────────────────────────────────────
    const streakRow = el('div', 'streak-row');
    streakRow.innerHTML = `
      <span class="streak-fire">${data.currentStreak > 0 ? '🔥' : '⬜'}</span>
      <div class="streak-info">
        <div class="streak-count">${data.currentStreak}</div>
        <div class="streak-sublabel">day streak · best: ${data.bestStreak}</div>
      </div>
    `;
    container.appendChild(streakRow);

    // ── Weekly bar chart ──────────────────────────────────
    const chartSection = el('div', 'chart-section');
    const chartLabel = el('div', 'chart-label');
    chartLabel.textContent = 'Last 7 Days';
    chartSection.appendChild(chartLabel);

    const barChart = el('div', 'bar-chart');
    const days = getLast7Days();
    const maxSessions = Math.max(1, ...days.map(d => (data.dailyData?.[d.key]?.sessions || 0)));

    days.forEach((d, i) => {
      const sessions = data.dailyData?.[d.key]?.sessions || 0;
      const heightPct = (sessions / maxSessions) * 100;

      const col = el('div', 'bar-col');
      const bar = el('div', 'bar-fill bar-animate');
      bar.style.setProperty('--bar-delay', `${i * 60}ms`);
      bar.style.height = heightPct + '%';
      bar.title = `${d.label}: ${sessions} session${sessions !== 1 ? 's' : ''}`;

      const dayLbl = el('div', 'bar-day-label');
      dayLbl.textContent = d.label;

      col.appendChild(bar);
      col.appendChild(dayLbl);
      barChart.appendChild(col);
    });

    chartSection.appendChild(barChart);
    container.appendChild(chartSection);

    // ── Productivity score ────────────────────────────────
    const score = calcProductivityScore(data, todayData);
    const scoreSection = el('div', 'chart-section');
    scoreSection.innerHTML = `
      <div class="chart-label">Productivity Score</div>
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="flex:1; height:6px; background:var(--color-surface-2); border-radius:3px; overflow:hidden;">
          <div style="height:100%; width:${score}%; background:var(--color-accent); border-radius:3px; transition:width 1s cubic-bezier(0.34,1.56,0.64,1);"></div>
        </div>
        <span style="font-family:var(--font-mono); font-size:13px; color:var(--color-text-secondary); min-width:32px;">${score}</span>
      </div>
      <div style="font-size:10px; color:var(--color-text-tertiary); margin-top:6px;">${scoreLabel(score)}</div>
    `;
    container.appendChild(scoreSection);

    // ── Session history ───────────────────────────────────
    if (history.length > 0) {
      const histSection = el('div', 'chart-section');
      const histLabel = el('div', 'chart-label');
      histLabel.textContent = 'Recent Sessions';
      histSection.appendChild(histLabel);

      history.slice(0, 10).forEach(entry => {
        const item = el('div', 'history-item');
        const dot  = el('div', 'history-type-dot');
        dot.style.background = entry.type === 'focus'
          ? 'var(--color-accent)'
          : 'var(--color-text-tertiary)';

        const time = el('div', 'history-time');
        time.textContent = formatRelativeTime(entry.completedAt);

        const dur = el('div', 'history-duration');
        dur.textContent = `${entry.duration}m`;

        item.appendChild(dot);
        item.appendChild(time);
        item.appendChild(dur);
        histSection.appendChild(item);
      });

      container.appendChild(histSection);
    }
  }

  // ── Helpers ───────────────────────────────────────────────

  function statCard(label, value, sub) {
    const card = el('div', 'stat-card count-up');
    card.innerHTML = `
      <div class="stat-card-label">${label}</div>
      <div class="stat-card-value">${value}</div>
      ${sub ? `<div class="stat-card-sub">${sub}</div>` : ''}
    `;
    return card;
  }

  function getLast7Days() {
    const days = [];
    const labels = ['Su','Mo','Tu','We','Th','Fr','Sa'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      days.push({
        key:   d.toISOString().slice(0, 10),
        label: labels[d.getDay()],
      });
    }
    return days;
  }

  function formatMinutes(mins) {
    if (!mins) return '0m';
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins/60)}h ${mins%60}m`;
  }

  function calcProductivityScore(data, todayData) {
    // Simple score: based on today sessions + streak + total
    const sessionScore = Math.min(40, todayData.sessions * 8);
    const streakScore  = Math.min(30, data.currentStreak * 5);
    const totalScore   = Math.min(30, Math.floor(data.totalFocusSessions / 5));
    return Math.min(100, sessionScore + streakScore + totalScore);
  }

  function scoreLabel(score) {
    if (score >= 80) return 'Outstanding — deep work champion 🏆';
    if (score >= 60) return 'Great — consistent and focused';
    if (score >= 40) return 'Good — building solid habits';
    if (score >= 20) return 'Getting started — keep going';
    return 'Start your first session to build your score';
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return '';
    const diff = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1)   return 'just now';
    if (mins < 60)  return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24)   return `${hrs}h ago`;
    return `${Math.floor(hrs/24)}d ago`;
  }

  function el(tag, className) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
  }

  return { render };

})();
