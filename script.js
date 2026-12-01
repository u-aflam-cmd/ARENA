 "use strict";

const storage_key = "arenaTournaments";

const elements = {
    grid: document.getElementById("tournamentGrid"),
    total: document.getElementById("totalTournaments"),
    active: document.getElementById("activeTournaments"),
    teams: document.getElementById("totalTeams"),
    completed: document.getElementById("completedTournaments"),
    search: document.getElementById("searchInput"),
    formatFilter: document.getElementById("formatFilter"),
    statusFilter: document.getElementById("statusFilter"),
    createDialog: document.getElementById("createDialog"),
    createForm: document.getElementById("createForm"),
    name: document.getElementById("tournamentName"),
    sport: document.getElementById("tournamentSport"),
    format: document.getElementById("tournamentFormat"),
    teamCount: document.getElementById("teamCount"),
    date: document.getElementById("tournamentDate"),
    formError: document.getElementById("formError"),
    detailsDialog: document.getElementById("detailsDialog"),
    detailsName: document.getElementById("detailsName"),
    detailsContent: document.getElementById("detailsContent"),
    toast: document.getElementById("toast")
};

let tournaments = loadTournaments();
let selectedTournamentId = null;
let toastTimeout = null;

// STORAGE

function loadTournaments() {
    try {
        const saved = localStorage.getItem(storage_key);
        if (!saved) return [];
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return [];

        return parsed.filter(item =>
            item && typeof item.id === "string" &&
            typeof item.name === "string" &&
            ["league", "knockout"].includes(item.format) &&
            ["upcoming", "active", "completed"].includes(item.status) &&
            Number.isInteger(item.teamCount) && item.teamCount >= 2 &&
            item.teamCount <= 64
        ).map(item => {
            const teams = (Array.isArray(item.teams) ? item.teams : [])
                .filter(t => t && typeof t.id === "string" && typeof t.name === "string")
                .map(t => ({ id: t.id, name: t.name.trim() }))
                .filter(t => t.name).slice(0, item.teamCount);
            return { ...item, teams };
        });
    } catch (error) {
        console.error("Could not load ARENA data:", error);
        return [];
    }
}

function saveTournaments() {
    try {
        localStorage.setItem(storage_key, JSON.stringify(tournaments));
        return true;
    } catch (error) {
        console.error("Could not save ARENA data:", error);
        showToast("Could not save data. Check browser storage.");
        return false;
    }
}

// HELPERS

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
}

function formatLabel(format) {
    return format === "league" ? "League" : "Knockout";
}

function statusLabel(status) {
    return ({ upcoming: "Upcoming", active: "In progress", completed: "Completed" })[status] || "Upcoming";
}

function sportIcon(sport) {
    return ({
        Football: "⚽", Basketball: "🏀", Volleyball: "🏐",
        Esports: "🎮", Chess: "♟️", Other: "🏆"
    })[sport] || "🏆";
}

function formatDate(dateString) {
    if (!dateString) return "Date not set";
    const parts = dateString.split("-").map(Number);
    if (parts.length !== 3) return "Date not set";
    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
        return "Date not set";
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function isValidDate(dateString) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return false;
    const [y, m, d] = dateString.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function")
        return window.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function showToast(message) {
    clearTimeout(toastTimeout);
    elements.toast.textContent = message;
    elements.toast.classList.add("visible");
    toastTimeout = setTimeout(() => elements.toast.classList.remove("visible"), 3000);
}

function getTournament(id) {
    return tournaments.find(t => t.id === id);
}

function getTeam(tournament, id) {
    return tournament.teams.find(t => t.id === id);
}

function getTeamName(tournament, id) {
    const team = getTeam(tournament, id);
    return team ? team.name : "Waiting for winner";
}

function competitionExists(tournament) {
    return Boolean(tournament.knockout || tournament.league);
}

function isChess(tournament) {
    return tournament.sport === "Chess";
}

// DASHBOARD

function updateStatistics() {
    elements.total.textContent = tournaments.length;
    elements.active.textContent = tournaments.filter(t => t.status === "active").length;
    elements.teams.textContent = tournaments.reduce((sum, t) => sum + t.teams.length, 0);
    elements.completed.textContent = tournaments.filter(t => t.status === "completed").length;
}

function renderTournaments() {
    const term = elements.search.value.trim().toLowerCase();
    const format = elements.formatFilter.value;
    const status = elements.statusFilter.value;

    const filtered = tournaments.filter(t => {
        const matchesSearch = t.name.toLowerCase().includes(term) ||
            String(t.sport).toLowerCase().includes(term) ||
            t.teams.some(team => team.name.toLowerCase().includes(term));
        return matchesSearch && (format === "all" || t.format === format) &&
            (status === "all" || t.status === status);
    });

    if (!filtered.length) {
        const has = tournaments.length > 0;
        elements.grid.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🏆</div>
                <h3>${has ? "No tournaments found" : "Your arena awaits"}</h3>
                <p>${has ? "Try changing your search or filters." :
                    "Create your first tournament and start building your championship."}</p>
                ${has ? "" : `<button class="button button-primary" type="button" data-open-create>+ Create your first tournament</button>`}
            </div>`;
        updateStatistics();
        return;
    }

    elements.grid.innerHTML = filtered.map(t => `
        <article class="tournament-card">
            <div class="card-top">
                <div class="sport-icon" aria-hidden="true">${sportIcon(t.sport)}</div>
                <span class="status-badge status-${t.status}">${statusLabel(t.status)}</span>
            </div>
            <h3 class="card-title">${escapeHTML(t.name)}</h3>
            <div class="card-sport">${escapeHTML(t.sport)}</div>
            <div class="card-meta">
                <span class="format-badge">${formatLabel(t.format)}</span>
                <span class="card-team-count">${t.teams.length}/${t.teamCount} ${isChess(t) ? "players" : "teams"} registered</span>
            </div>
            <div class="card-bottom">
                <span class="card-date">${formatDate(t.date)}</span>
                <div class="card-actions">
                    <button class="text-button" type="button" data-view="${escapeHTML(t.id)}">Manage tournament →</button>
                </div>
            </div>
        </article>`).join("");
    updateStatistics();
}

// CREATE

function openCreateDialog() {
    elements.formError.textContent = "";
    elements.createDialog.showModal();
}

function closeCreateDialog() {
    elements.createDialog.close();
}

function createTournament(event) {
    event.preventDefault();
    elements.formError.textContent = "";

    const name = elements.name.value.trim();
    const sport = elements.sport.value;
    const format = elements.format.value;
    const teamCount = Number(elements.teamCount.value);
    const date = elements.date.value;

    if (!name) {
        elements.formError.textContent = "Please enter a tournament name.";
        elements.name.focus();
        return;
    }
    if (!["Football", "Basketball", "Volleyball", "Esports", "Chess", "Other"].includes(sport)) {
        elements.formError.textContent = "Please choose a valid sport.";
        return;
    }
    if (!["league", "knockout"].includes(format)) {
        elements.formError.textContent = "Please choose a valid tournament format.";
        return;
    }
    if (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > 64) {
        elements.formError.textContent = "Choose between 2 and 64 players/teams.";
        elements.teamCount.focus();
        return;
    }
    if (date && !isValidDate(date)) {
        elements.formError.textContent = "Please enter a valid start date.";
        elements.date.focus();
        return;
    }

    const tournament = {
        id: createId(), name, sport, format, teamCount, date,
        status: "upcoming", teams: [], createdAt: new Date().toISOString()
    };
    tournaments.unshift(tournament);
    if (!saveTournaments()) {
        tournaments.shift();
        return;
    }
    elements.createForm.reset();
    elements.teamCount.value = "4";
    closeCreateDialog();
    elements.search.value = "";
    elements.formatFilter.value = "all";
    elements.statusFilter.value = "all";
    renderTournaments();
    showToast("Tournament created successfully!");
}

// DETAILS AND ROSTER

function openTournamentDetails(id) {
    const tournament = getTournament(id);
    if (!tournament) {
        showToast("Tournament not found.");
        return;
    }
    selectedTournamentId = id;
    renderTournamentDetails();
    elements.detailsDialog.showModal();
}

function renderTournamentDetails() {
    const tournament = getTournament(selectedTournamentId);
    if (!tournament) return;
    elements.detailsName.textContent = tournament.name;

    const locked = competitionExists(tournament);
    const rosterLabel = isChess(tournament) ? "players" : "teams";
    const rosterHTML = tournament.teams.length ? tournament.teams.map((team, index) => `
        <div class="detail-row">
            <span>${index + 1}. ${escapeHTML(team.name)}</span>
            <div class="card-actions">
                <button class="text-button" type="button" data-edit-team="${escapeHTML(team.id)}" ${locked ? "disabled" : ""}>Edit</button>
                <button class="text-button" type="button" data-remove-team="${escapeHTML(team.id)}" ${locked ? "disabled" : ""}>Remove</button>
            </div>
        </div>`).join("") : `
        <div class="empty-state">
            <div class="empty-icon">${isChess(tournament) ? "♟️" : "👥"}</div>
            <h3>No ${rosterLabel} registered yet</h3>
            <p>Add the first ${isChess(tournament) ? "player" : "team"} below to get started.</p>
        </div>`;

    const capacity = tournament.teams.length >= tournament.teamCount;

    elements.detailsContent.innerHTML = `
        <div class="detail-row"><span>Sport</span><strong>${escapeHTML(tournament.sport)}</strong></div>
        <div class="detail-row"><span>Format</span><strong>${formatLabel(tournament.format)}</strong></div>
        <div class="detail-row"><span>Registered ${rosterLabel}</span><strong>${tournament.teams.length} / ${tournament.teamCount}</strong></div>
        <div class="detail-row"><span>Start date</span><strong>${formatDate(tournament.date)}</strong></div>
        <div class="detail-row">
            <label for="detailsStatus">Tournament status</label>
            <select class="form-input" id="detailsStatus">
                <option value="upcoming" ${tournament.status === "upcoming" ? "selected" : ""}>Upcoming</option>
                <option value="active" ${tournament.status === "active" ? "selected" : ""}>In progress</option>
                <option value="completed" ${tournament.status === "completed" ? "selected" : ""}>Completed</option>
            </select>
        </div>
        <button class="button button-primary" id="saveStatus" type="button">Save status</button>

        <section class="team-management" style="margin-top:24px;">
            <div class="modal-header"><div>
                <p class="eyebrow">${isChess(tournament) ? "PLAYER ROSTER" : "TEAM ROSTER"}</p>
                <h3>Manage ${rosterLabel}</h3>
                <p class="section-description">Register up to ${tournament.teamCount} ${rosterLabel}.</p>
            </div></div>
            ${locked ? `<p class="field-hint">Roster is locked while the competition schedule exists. Reset the schedule before changing ${rosterLabel}.</p>` : `
                <form id="addTeamForm">
                    <label class="field-label" for="newTeamName">${isChess(tournament) ? "Player name" : "Team name"}</label>
                    <input class="form-input" id="newTeamName" name="teamName" type="text" maxlength="50"
                        placeholder="${isChess(tournament) ? "e.g. Magnus" : "e.g. 8-3 FC"}" ${capacity ? "disabled" : ""} required>
                    <button class="button button-primary" type="submit" style="margin-top:10px;" ${capacity ? "disabled" : ""}>
                        + Add ${isChess(tournament) ? "player" : "team"}
                    </button>
                    <p class="field-hint" id="teamFormMessage" role="status">${capacity ? "Tournament capacity reached." : `${tournament.teamCount - tournament.teams.length} places remaining.`}</p>
                </form>`}
            <div class="team-list" style="display:grid;gap:9px;margin-top:18px;">${rosterHTML}</div>
        </section>
        ${renderCompetitionHTML(tournament)}
    `;
}

function addTeam(event) {
    event.preventDefault();
    const tournament = getTournament(selectedTournamentId);
    const input = document.getElementById("newTeamName");
    const message = document.getElementById("teamFormMessage");
    if (!tournament || !input || !message) return;
    if (competitionExists(tournament)) {
        showToast("Reset the competition before changing the roster.");
        return;
    }
    const name = input.value.trim();
    if (!name) {
        message.textContent = "Enter a name.";
        input.focus();
        return;
    }
    if (name.length > 50) {
        message.textContent = "Names must be 50 characters or fewer.";
        return;
    }
    if (tournament.teams.length >= tournament.teamCount) {
        message.textContent = "Tournament capacity reached.";
        return;
    }
    if (tournament.teams.some(t => t.name.toLowerCase() === name.toLowerCase())) {
        message.textContent = "A roster entry with this name already exists.";
        input.focus();
        return;
    }
    const team = { id: createId(), name };
    tournament.teams.push(team);
    if (!saveTournaments()) {
        tournament.teams.pop();
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast(`${name} added.`);
}

function editTeam(teamId) {
    const tournament = getTournament(selectedTournamentId);
    if (!tournament || competitionExists(tournament)) {
        showToast("Reset the competition before changing the roster.");
        return;
    }
    const team = tournament.teams.find(t => t.id === teamId);
    if (!team) return;
    const newName = window.prompt("Enter the new name:", team.name);
    if (newName === null) return;
    const trimmed = newName.trim();
    if (!trimmed) {
        showToast("Name cannot be empty.");
        return;
    }
    if (trimmed.length > 50) {
        showToast("Names must be 50 characters or fewer.");
        return;
    }
    if (tournament.teams.some(t => t.id !== teamId && t.name.toLowerCase() === trimmed.toLowerCase())) {
        showToast("A roster entry with this name already exists.");
        return;
    }
    const old = team.name;
    team.name = trimmed;
    if (!saveTournaments()) {
        team.name = old;
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast("Name updated.");
}

function removeTeam(teamId) {
    const tournament = getTournament(selectedTournamentId);
    if (!tournament || competitionExists(tournament)) {
        showToast("Reset the competition before changing the roster.");
        return;
    }
    const index = tournament.teams.findIndex(t => t.id === teamId);
    if (index < 0) return;
    const team = tournament.teams[index];
    if (!window.confirm(`Remove "${team.name}" from this tournament?`)) return;
    tournament.teams.splice(index, 1);
    if (!saveTournaments()) {
        tournament.teams.splice(index, 0, team);
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast(`${team.name} removed.`);
}

// COMPETITION MENU

function renderCompetitionHTML(tournament) {
    const tid = encodeURIComponent(tournament.id);
    if (tournament.format === "knockout" && tournament.knockout) {
        return `<section class="competition-overview">
            <p class="eyebrow">KNOCKOUT COMPETITION</p><h3>Your tournament bracket</h3>
            <p class="section-description">Open the dedicated bracket page to manage matches and follow players/teams through each round.</p>
            <a class="button button-primary" href="bracket.html?tournament=${tid}">View Knockout Bracket →</a>
            <button class="button button-secondary" type="button" data-reset-competition>Reset bracket</button>
        </section>`;
    }
    if (tournament.format === "league" && tournament.league) {
        const done = tournament.league.matches.filter(m => m.result !== undefined || (Number.isInteger(m.scoreA) && Number.isInteger(m.scoreB))).length;
        return `<section class="competition-overview">
            <p class="eyebrow">LEAGUE COMPETITION</p><h3>Your league is ready</h3>
            <p class="section-description">Manage fixtures, enter results, and view automatically updated standings.</p>
            <div class="competition-summary"><div><strong>${tournament.league.matches.length}</strong><span>Total matches</span></div><div><strong>${done}</strong><span>Results recorded</span></div></div>
            <a class="button button-primary" href="league.html?tournament=${tid}">Open League System →</a>
            <button class="button button-secondary" type="button" data-reset-competition>Reset league</button>
        </section>`;
    }
    const enough = tournament.teams.length >= 2;
    return `<section class="competition-overview">
        <p class="eyebrow">COMPETITION ENGINE</p><h3>${formatLabel(tournament.format)} setup</h3>
        <p class="section-description">${tournament.format === "knockout" ? "Generate a bracket where winners advance to the next round." : "Generate round-robin fixtures where every participant plays every other participant once."}</p>
        <p class="field-hint">${enough ? `${tournament.teams.length} ${isChess(tournament) ? "players" : "teams"} are registered and ready.` : `Register at least 2 ${isChess(tournament) ? "players" : "teams"} before generating the competition.`}</p>
        <button class="button button-primary" type="button" data-generate-competition ${enough ? "" : "disabled"}>Generate ${tournament.format === "knockout" ? "bracket" : "league fixtures"}</button>
    </section>`;
}

// KNOCKOUT

function nextPowerOfTwo(n) {
    let r = 1;
    while (r < n) r *= 2;
    return r;
}

function getRoundName(count, index) {
    return ({ 1: "Final", 2: "Semi-finals", 4: "Quarter-finals", 8: "Round of 16", 16: "Round of 32", 32: "Round of 64" })[count] || `Round ${index + 1}`;
}

function createEmptyMatch(a = null, b = null) {
    return { id: createId(), teamAId: a, teamBId: b, scoreA: null, scoreB: null, winnerId: null, status: "pending" };
}

function generateKnockout(tournament) {
    const ids = tournament.teams.map(t => t.id);
    const size = nextPowerOfTwo(ids.length);
    while (ids.length < size) ids.push(null);
    const rounds = [];
    let count = size / 2, index = 0;
    while (count >= 1) {
        const matches = [];
        if (index === 0) {
            for (let i = 0; i < ids.length; i += 2) matches.push(createEmptyMatch(ids[i], ids[i + 1]));
        } else {
            for (let i = 0; i < count; i++) matches.push(createEmptyMatch());
        }
        rounds.push({ name: getRoundName(count, index), matches });
        if (count === 1) break;
        count /= 2;
        index++;
    }
    tournament.knockout = { rounds, generatedAt: new Date().toISOString() };
    syncKnockout(tournament);
}

function syncKnockout(tournament) {
    if (!tournament.knockout || !Array.isArray(tournament.knockout.rounds)) return;
    const rounds = tournament.knockout.rounds;
    rounds.forEach((round, ri) => round.matches.forEach((match, mi) => {
        if (!match.teamAId || !match.teamBId) {
            match.winnerId = null;
            match.status = "waiting";
            return;
        }
        const valid = Number.isInteger(match.scoreA) && Number.isInteger(match.scoreB) && match.scoreA >= 0 && match.scoreB >= 0;
        if (!valid) {
            match.winnerId = null;
            match.status = "pending";
            return;
        }

        // Chess knockout results may be tied; tiebreakWinnerId is selected separately.
        if (isChess(tournament) && match.scoreA === match.scoreB) {
            if (match.tiebreakWinnerId === match.teamAId || match.tiebreakWinnerId === match.teamBId) {
                match.winnerId = match.tiebreakWinnerId;
                match.status = "completed";
            } else {
                match.winnerId = null;
                match.status = "tiebreak";
                return;
            }
        } else if (match.scoreA === match.scoreB) {
            match.winnerId = null;
            match.status = "pending";
            return;
        } else {
            match.winnerId = match.scoreA > match.scoreB ? match.teamAId : match.teamBId;
            match.status = "completed";
            match.tiebreakWinnerId = null;
        }

        if (ri < rounds.length - 1) {
            const next = rounds[ri + 1].matches[Math.floor(mi / 2)];
            if (next) {
                const oldA = next.teamAId, oldB = next.teamBId;
                if (mi % 2 === 0) next.teamAId = match.winnerId;
                else next.teamBId = match.winnerId;
                if (oldA !== next.teamAId || oldB !== next.teamBId) {
                    next.scoreA = null; next.scoreB = null; next.winnerId = null;
                    next.tiebreakWinnerId = null; next.status = "pending";
                }
            }
        } else {
            tournament.knockout.championId = match.winnerId;
        }
    }));
}

function renderKnockout(tournament) {
    const rounds = tournament.knockout.rounds;
    const final = rounds[rounds.length - 1].matches[0];
    const champion = final && final.winnerId ? getTeamName(tournament, final.winnerId) : null;

    const roundsHTML = rounds.map((round, ri) => `
        <section style="margin-top:22px;"><h4>${escapeHTML(round.name)}</h4>
            <div style="display:grid;gap:12px;">
            ${round.matches.map((match, mi) => `
                <article style="padding:14px;border:1px solid #304566;border-radius:12px;">
                    <p class="field-hint">Match ${mi + 1}</p>
                    <div style="display:flex;justify-content:space-between;gap:12px;margin:8px 0;"><strong>${escapeHTML(getTeamName(tournament, match.teamAId))}</strong><strong>${match.scoreA ?? "–"}</strong></div>
                    <div style="display:flex;justify-content:space-between;gap:12px;margin:8px 0;"><strong>${escapeHTML(getTeamName(tournament, match.teamBId))}</strong><strong>${match.scoreB ?? "–"}</strong></div>
                    ${match.status === "waiting" ? `<p class="field-hint">Waiting for the previous round.</p>` :
                    match.teamAId && match.teamBId ? `
                        <form data-save-match="${escapeHTML(match.id)}" data-engine="knockout" style="display:flex;align-items:end;gap:8px;flex-wrap:wrap;margin-top:12px;">
                            <div style="flex:1;min-width:70px;"><label class="field-label">${isChess(tournament) ? "Points A" : "Score A"}</label><input class="form-input" name="scoreA" type="number" min="0" step="${isChess(tournament) ? "0.5" : "1"}" value="${match.scoreA ?? ""}" required></div>
                            <div style="flex:1;min-width:70px;"><label class="field-label">${isChess(tournament) ? "Points B" : "Score B"}</label><input class="form-input" name="scoreB" type="number" min="0" step="${isChess(tournament) ? "0.5" : "1"}" value="${match.scoreB ?? ""}" required></div>
                            <button class="button button-primary" type="submit">Save ${isChess(tournament) ? "result" : "score"}</button>
                        </form>
                        ${match.status === "tiebreak" ? `<div class="field-hint" style="margin-top:10px;">Draw recorded. Select who advances:<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;"><button class="button button-secondary" type="button" data-tiebreak="${escapeHTML(match.id)}" data-winner="${escapeHTML(match.teamAId)}">${escapeHTML(getTeamName(tournament, match.teamAId))}</button><button class="button button-secondary" type="button" data-tiebreak="${escapeHTML(match.id)}" data-winner="${escapeHTML(match.teamBId)}">${escapeHTML(getTeamName(tournament, match.teamBId))}</button></div></div>` :
                        match.winnerId ? `<p class="field-hint">Winner: ${escapeHTML(getTeamName(tournament, match.winnerId))}</p>` :
                        `<p class="field-hint">${isChess(tournament) ? "Equal points require selecting a tiebreak winner." : "A knockout match cannot end in a draw."}</p>`}
                    ` : `<p class="field-hint">Waiting for qualified participants.</p>`}
                </article>`).join("")}
            </div>
        </section>`).join("");

    return `<section style="margin-top:30px;"><p class="eyebrow">KNOCKOUT BRACKET</p><h3>Competition bracket</h3>
        ${champion ? `<div style="margin-top:14px;padding:18px;border:1px solid #d8b45a;border-radius:12px;"><p class="eyebrow">CHAMPION</p><h3>🏆 ${escapeHTML(champion)}</h3></div>` : `<p class="section-description">Record results to advance winners.</p>`}
        ${roundsHTML}<button class="button" type="button" data-reset-competition style="margin-top:22px;">Reset bracket</button></section>`;
}

// LEAGUE

function generateLeague(tournament) {
    const ring = tournament.teams.map(t => t.id);
    if (ring.length % 2) ring.push(null);
    const n = ring.length, rounds = n - 1, matches = [], byes = [];
    for (let r = 1; r <= rounds; r++) {
        for (let i = 0; i < n / 2; i++) {
            let a = ring[i], b = ring[n - 1 - i];
            if (!a || !b) {
                const bye = a || b;
                if (bye) byes.push({ round: r, teamId: bye });
                continue;
            }
            if (r % 2 === 0) [a, b] = [b, a];
            matches.push({ id: createId(), round: r, teamAId: a, teamBId: b, scoreA: null, scoreB: null });
        }
        const last = ring.pop();
        ring.splice(1, 0, last);
    }
    tournament.league = { matches, byes, generatedAt: new Date().toISOString() };
}

function getLeagueStandings(tournament) {
    const chess = isChess(tournament);
    const table = tournament.teams.map(t => ({
        teamId: t.id, name: t.name, played: 0, wins: 0, draws: 0, losses: 0,
        goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0
    }));
    const byId = new Map(table.map(t => [t.teamId, t]));

    tournament.league.matches.forEach(m => {
        if (!Number.isFinite(m.scoreA) || !Number.isFinite(m.scoreB)) return;
        const a = byId.get(m.teamAId), b = byId.get(m.teamBId);
        if (!a || !b) return;
        a.played++; b.played++;
        a.goalsFor += m.scoreA; a.goalsAgainst += m.scoreB;
        b.goalsFor += m.scoreB; b.goalsAgainst += m.scoreA;

        if (m.scoreA > m.scoreB) {
            a.wins++; b.losses++; a.points += chess ? 1 : 3;
        } else if (m.scoreB > m.scoreA) {
            b.wins++; a.losses++; b.points += chess ? 1 : 3;
        } else {
            a.draws++; b.draws++;
            a.points += chess ? 0.5 : 1;
            b.points += chess ? 0.5 : 1;
        }
    });
    table.forEach(t => t.goalDifference = t.goalsFor - t.goalsAgainst);
    table.sort((a, b) => b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor || a.name.localeCompare(b.name));
    return table;
}

function renderLeague(tournament) {
    const league = tournament.league;
    const standings = getLeagueStandings(tournament);
    const chess = isChess(tournament);
    const completed = league.matches.filter(m => Number.isFinite(m.scoreA) && Number.isFinite(m.scoreB)).length;
    const allComplete = completed === league.matches.length;

    const standingsHTML = standings.map((t, i) => `
        <tr><td style="padding:8px;">${i + 1}</td><td style="padding:8px;">${escapeHTML(t.name)}</td><td style="padding:8px;">${t.played}</td><td style="padding:8px;">${t.wins}</td><td style="padding:8px;">${t.draws}</td><td style="padding:8px;">${t.losses}</td><td style="padding:8px;">${t.goalDifference}</td><td style="padding:8px;"><strong>${t.points}</strong></td></tr>`).join("");

    const roundNumbers = [...new Set(league.matches.map(m => m.round))].sort((a, b) => a - b);
    const roundsHTML = roundNumbers.map(r => {
        const matches = league.matches.filter(m => m.round === r);
        const bye = league.byes.find(b => b.round === r);
        return `<details style="margin-top:12px;padding:12px;border:1px solid #304566;border-radius:10px;" ${r === 1 ? "open" : ""}>
            <summary style="cursor:pointer;font-weight:700;">Round ${r}</summary>
            ${bye ? `<p class="field-hint">Bye: ${escapeHTML(getTeamName(tournament, bye.teamId))}</p>` : ""}
            <div style="display:grid;gap:12px;margin-top:12px;">
            ${matches.map((m, i) => `<article style="padding:12px;border:1px solid #304566;border-radius:10px;">
                <p class="field-hint">Match ${i + 1}</p>
                <div style="display:flex;justify-content:space-between;gap:12px;margin:8px 0;"><strong>${escapeHTML(getTeamName(tournament, m.teamAId))}</strong><strong>${m.scoreA ?? "–"}</strong></div>
                <div style="display:flex;justify-content:space-between;gap:12px;margin:8px 0;"><strong>${escapeHTML(getTeamName(tournament, m.teamBId))}</strong><strong>${m.scoreB ?? "–"}</strong></div>
                <form data-save-match="${escapeHTML(m.id)}" data-engine="league" style="display:flex;align-items:end;gap:8px;flex-wrap:wrap;margin-top:12px;">
                    <div style="flex:1;min-width:70px;"><label class="field-label">${chess ? "Points A" : "Score A"}</label><input class="form-input" name="scoreA" type="number" min="0" step="${chess ? "0.5" : "1"}" value="${m.scoreA ?? ""}" required></div>
                    <div style="flex:1;min-width:70px;"><label class="field-label">${chess ? "Points B" : "Score B"}</label><input class="form-input" name="scoreB" type="number" min="0" step="${chess ? "0.5" : "1"}" value="${m.scoreB ?? ""}" required></div>
                    <button class="button button-primary" type="submit">Save ${chess ? "result" : "score"}</button>
                </form>
            </article>`).join("")}
            </div></details>`;
    }).join("");

    return `<section style="margin-top:30px;"><p class="eyebrow">LEAGUE ENGINE</p><h3>${chess ? "Chess standings" : "League standings"}</h3>
        <p class="section-description">${completed} of ${league.matches.length} matches completed. ${chess ? "Win = 1 point; draw = 0.5 point each; loss = 0." : "A win earns 3 points; a draw earns 1 point per team."}</p>
        ${allComplete ? `<p class="field-hint">All fixtures have results. The table shows final standings.</p>` : ""}
        <div style="overflow-x:auto;margin-top:14px;"><table style="width:100%;border-collapse:collapse;text-align:left;">
            <thead><tr><th style="padding:8px;">#</th><th style="padding:8px;">${chess ? "Player" : "Team"}</th><th style="padding:8px;">P</th><th style="padding:8px;">W</th><th style="padding:8px;">D</th><th style="padding:8px;">L</th><th style="padding:8px;">GD</th><th style="padding:8px;">Pts</th></tr></thead><tbody>${standingsHTML}</tbody></table></div>
        <h3 style="margin-top:26px;">Fixtures and results</h3>${roundsHTML}
        <button class="button" type="button" data-reset-competition style="margin-top:22px;">Reset league</button></section>`;
}

// GENERATE / RESET

function generateCompetition() {
    const tournament = getTournament(selectedTournamentId);
    if (!tournament) return;
    if (competitionExists(tournament)) {
        showToast("A competition schedule already exists.");
        return;
    }
    if (tournament.teams.length < 2) {
        showToast(`Register at least 2 ${isChess(tournament) ? "players" : "teams"} first.`);
        return;
    }
    const previous = JSON.stringify(tournament);
    if (tournament.format === "knockout") generateKnockout(tournament);
    else generateLeague(tournament);
    tournament.status = "active";
    if (!saveTournaments()) {
        Object.assign(tournament, JSON.parse(previous));
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast(tournament.format === "knockout" ? "Knockout bracket generated!" : "League fixtures generated!");
}

function resetCompetition() {
    const t = getTournament(selectedTournamentId);
    if (!t || !competitionExists(t)) return;
    if (!window.confirm("Reset this competition? All fixtures and recorded results will be deleted. Registered players/teams will be kept.")) return;
    const previous = JSON.stringify(t);
    delete t.knockout; delete t.league;
    t.status = "upcoming";
    if (!saveTournaments()) {
        Object.assign(t, JSON.parse(previous));
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast("Competition reset. You can now change the roster.");
}

// RESULTS

function saveMatchResult(event, form) {
    event.preventDefault();
    const tournament = getTournament(selectedTournamentId);
    if (!tournament) return;
    const engine = form.dataset.engine;
    if (!["knockout", "league"].includes(engine) || !tournament[engine]) {
        showToast("Competition not found.");
        return;
    }
    const matchId = form.dataset.saveMatch;
    const list = engine === "knockout" ? tournament.knockout.rounds.flatMap(r => r.matches) : tournament.league.matches;
    const match = list.find(m => m.id === matchId);
    if (!match) {
        showToast("Match not found.");
        return;
    }
    if (!match.teamAId || !match.teamBId) {
        showToast("Both participants must be decided before entering a result.");
        return;
    }
    const rawA = form.elements.scoreA.value.trim(), rawB = form.elements.scoreB.value.trim();
    if (rawA === "" || rawB === "") {
        showToast("Enter both results.");
        return;
    }
    const a = Number(rawA), b = Number(rawB), chess = isChess(tournament);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 ||
        (!chess && (!Number.isSafeInteger(a) || !Number.isSafeInteger(b))) ||
        (chess && (!Number.isInteger(a * 2) || !Number.isInteger(b * 2) || a > 1 || b > 1))) {
        showToast(chess ? "Chess match results must be 0, 0.5, or 1." : "Scores must be non-negative whole numbers.");
        return;
    }
    if (chess && Math.abs(a + b - 1) > 0.00001) {
        showToast("Chess results must total 1 point (1–0, 0–1, or 0.5–0.5).");
        return;
    }
    if (engine === "knockout" && a === b && !chess) {
        showToast("Knockout matches cannot end in a draw.");
        return;
    }

    const oldData = JSON.stringify(tournament[engine]), oldStatus = tournament.status;
    match.scoreA = a; match.scoreB = b;
    if (engine === "knockout") {
        match.tiebreakWinnerId = null;
        syncKnockout(tournament);
        const final = tournament.knockout.rounds.at(-1).matches[0];
        tournament.status = final && final.winnerId ? "completed" : "active";
    } else {
        const done = tournament.league.matches.every(m => Number.isFinite(m.scoreA) && Number.isFinite(m.scoreB));
        tournament.status = done ? "completed" : "active";
    }
    if (!saveTournaments()) {
        tournament[engine] = JSON.parse(oldData);
        tournament.status = oldStatus;
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast(engine === "knockout" ? "Result saved and bracket updated!" : "Result saved and standings updated!");
}

function setKnockoutTiebreak(matchId, winnerId) {
    const t = getTournament(selectedTournamentId);
    if (!t || !t.knockout || !isChess(t)) return;
    const match = t.knockout.rounds.flatMap(r => r.matches).find(m => m.id === matchId);
    if (!match || ![match.teamAId, match.teamBId].includes(winnerId)) return;
    const previous = JSON.stringify(t.knockout), status = t.status;
    match.tiebreakWinnerId = winnerId;
    syncKnockout(t);
    const final = t.knockout.rounds.at(-1).matches[0];
    t.status = final && final.winnerId ? "completed" : "active";
    if (!saveTournaments()) {
        t.knockout = JSON.parse(previous);
        t.status = status;
        return;
    }
    renderTournamentDetails();
    renderTournaments();
    showToast("Tiebreak winner selected and bracket updated.");
}

// STATUS / DELETE

function updateTournamentStatus() {
    const t = getTournament(selectedTournamentId), select = document.getElementById("detailsStatus");
    if (!t || !select) return;
    const next = select.value;
    if (!["upcoming", "active", "completed"].includes(next)) {
        showToast("Please choose a valid status.");
        return;
    }
    const old = t.status;
    t.status = next;
    if (!saveTournaments()) {
        t.status = old;
        return;
    }
    renderTournaments();
    renderTournamentDetails();
    showToast("Tournament status updated.");
}

function deleteSelectedTournament() {
    const t = getTournament(selectedTournamentId);
    if (!t) return;
    if (!window.confirm(`Delete "${t.name}" and all its roster, fixtures, and results? This cannot be undone.`)) return;
    const old = tournaments;
    tournaments = tournaments.filter(item => item.id !== selectedTournamentId);
    if (!saveTournaments()) {
        tournaments = old;
        return;
    }
    selectedTournamentId = null;
    elements.detailsDialog.close();
    renderTournaments();
    showToast("Tournament deleted.");
}

// EVENT LISTENERS

document.querySelectorAll("[data-open-create], [data-create-link]").forEach(el => {
    el.addEventListener("click", event => {
        event.preventDefault();
        openCreateDialog();
    });
});
document.getElementById("closeDialog").addEventListener("click", closeCreateDialog);
document.getElementById("cancelDialog").addEventListener("click", closeCreateDialog);
elements.createDialog.addEventListener("click", e => { if (e.target === elements.createDialog) closeCreateDialog(); });
elements.createForm.addEventListener("submit", createTournament);
elements.search.addEventListener("input", renderTournaments);
elements.formatFilter.addEventListener("change", renderTournaments);
elements.statusFilter.addEventListener("change", renderTournaments);

elements.grid.addEventListener("click", e => {
    const button = e.target.closest("[data-view], [data-open-create]");
    if (!button) return;
    if (button.hasAttribute("data-view")) openTournamentDetails(button.dataset.view);
    else openCreateDialog();
});

document.getElementById("closeDetails").addEventListener("click", () => elements.detailsDialog.close());
document.getElementById("closeDetailsBottom").addEventListener("click", () => elements.detailsDialog.close());
elements.detailsDialog.addEventListener("click", e => { if (e.target === elements.detailsDialog) elements.detailsDialog.close(); });
document.getElementById("deleteTournament").addEventListener("click", deleteSelectedTournament);

elements.detailsContent.addEventListener("submit", e => {
    if (e.target.id === "addTeamForm") addTeam(e);
    else if (e.target.matches("form[data-save-match]")) saveMatchResult(e, e.target);
});

elements.detailsContent.addEventListener("click", e => {
    if (e.target.closest("#saveStatus")) return updateTournamentStatus();
    if (e.target.closest("[data-generate-competition]")) return generateCompetition();
    if (e.target.closest("[data-reset-competition]")) return resetCompetition();
    const edit = e.target.closest("[data-edit-team]");
    if (edit) return editTeam(edit.dataset.editTeam);
    const remove = e.target.closest("[data-remove-team]");
    if (remove) return removeTeam(remove.dataset.removeTeam);
    const tie = e.target.closest("[data-tiebreak]");
    if (tie) return setKnockoutTiebreak(tie.dataset.tiebreak, tie.dataset.winner);
});

document.querySelectorAll(".navigation .nav-link").forEach(link => {
    link.addEventListener("click", () => {
        if (link.hasAttribute("data-create-link")) return;
        document.querySelectorAll(".navigation .nav-link").forEach(item => item.classList.remove("active"));
        link.classList.add("active");
    });
});

document.getElementById("footerYear").textContent = new Date().getFullYear();
renderTournaments();

const requestedTournamentId = new URLSearchParams(window.location.search).get("tournament");
if (requestedTournamentId && getTournament(requestedTournamentId)) openTournamentDetails(requestedTournamentId);
