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

// ==================================================
// STORAGE AND DATA MIGRATION
// ==================================================

function loadTournaments() {
    try {
        const saved = localStorage.getItem(storage_key);

        if (!saved) return [];

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter(item =>
                item &&
                typeof item.id === "string" &&
                typeof item.name === "string" &&
                ["league", "knockout"].includes(item.format) &&
                ["upcoming", "active", "completed"].includes(item.status) &&
                Number.isInteger(item.teamCount) &&
                item.teamCount >= 2 &&
                item.teamCount <= 64
            )
            .map(item => {
                const existingTeams = Array.isArray(item.teams)
                    ? item.teams
                    : [];

                const teams = existingTeams
                    .filter(team =>
                        team &&
                        typeof team.id === "string" &&
                        typeof team.name === "string"
                    )
                    .map(team => ({
                        id: team.id,
                        name: team.name.trim()
                    }))
                    .filter(team => team.name.length > 0)
                    .slice(0, item.teamCount);

                return {
                    ...item,
                    teams
                };
            });
    } catch (error) {
        console.error("Could not load ARENA data:", error);
        return [];
    }
}

function saveTournaments() {
    try {
        localStorage.setItem(
            storage_key,
            JSON.stringify(tournaments)
        );

        return true;
    } catch (error) {
        console.error("Could not save ARENA data:", error);
        showToast("Could not save data. Check browser storage.");
        return false;
    }
}

// ==================================================
// GENERAL HELPERS
// ==================================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatLabel(format) {
    return format === "league" ? "League" : "Knockout";
}

function statusLabel(status) {
    const labels = {
        upcoming: "Upcoming",
        active: "In progress",
        completed: "Completed"
    };

    return labels[status] || "Upcoming";
}

function sportIcon(sport) {
    const icons = {
        Football: "⚽",
        Basketball: "🏀",
        Volleyball: "🏐",
        Esports: "🎮",
        Other: "🏆"
    };

    return icons[sport] || "🏆";
}

function formatDate(dateString) {
    if (!dateString) return "Date not set";

    const parts = dateString.split("-").map(Number);

    if (parts.length !== 3) return "Date not set";

    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return "Date not set";
    }

    return date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function isValidDate(dateString) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return false;
    }

    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
    );
}

function createId() {
    if (
        window.crypto &&
        typeof window.crypto.randomUUID === "function"
    ) {
        return window.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function showToast(message) {
    clearTimeout(toastTimeout);

    elements.toast.textContent = message;
    elements.toast.classList.add("visible");

    toastTimeout = setTimeout(() => {
        elements.toast.classList.remove("visible");
    }, 3000);
}

function getTournament(id) {
    return tournaments.find(tournament => tournament.id === id);
}

function getTeam(tournament, teamId) {
    return tournament.teams.find(team => team.id === teamId);
}

function getTeamName(tournament, teamId) {
    const team = getTeam(tournament, teamId);
    return team ? team.name : "Waiting for winner";
}

function competitionExists(tournament) {
    return Boolean(tournament.knockout || tournament.league);
}

// ==================================================
// DASHBOARD STATISTICS
// ==================================================

function updateStatistics() {
    elements.total.textContent = tournaments.length;

    elements.active.textContent = tournaments.filter(
        tournament => tournament.status === "active"
    ).length;

    elements.teams.textContent = tournaments.reduce(
        (sum, tournament) => sum + tournament.teams.length,
        0
    );

    elements.completed.textContent = tournaments.filter(
        tournament => tournament.status === "completed"
    ).length;
}

// ==================================================
// TOURNAMENT LIST, SEARCH AND FILTERS
// ==================================================

function renderTournaments() {
    const searchTerm = elements.search.value.trim().toLowerCase();
    const selectedFormat = elements.formatFilter.value;
    const selectedStatus = elements.statusFilter.value;

    const filtered = tournaments.filter(tournament => {
        const matchesSearch =
            tournament.name.toLowerCase().includes(searchTerm) ||
            String(tournament.sport).toLowerCase().includes(searchTerm) ||
            tournament.teams.some(team =>
                team.name.toLowerCase().includes(searchTerm)
            );

        const matchesFormat =
            selectedFormat === "all" ||
            tournament.format === selectedFormat;

        const matchesStatus =
            selectedStatus === "all" ||
            tournament.status === selectedStatus;

        return matchesSearch && matchesFormat && matchesStatus;
    });

    if (filtered.length === 0) {
        const hasTournaments = tournaments.length > 0;

        const message = hasTournaments
            ? "Try changing your search or filters."
            : "Create your first tournament and start building your championship.";

        elements.grid.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🏆</div>
                <h3>${hasTournaments ? "No tournaments found" : "Your arena awaits"}</h3>
                <p>${message}</p>
                ${hasTournaments ? "" : `
                    <button class="button button-primary"
                        type="button" data-open-create>
                        + Create your first tournament
                    </button>
                `}
            </div>
        `;

        updateStatistics();
        return;
    }

    elements.grid.innerHTML = filtered.map(tournament => `
        <article class="tournament-card">
            <div class="card-top">
                <div class="sport-icon" aria-hidden="true">
                    ${sportIcon(tournament.sport)}
                </div>
                <span class="status-badge status-${tournament.status}">
                    ${statusLabel(tournament.status)}
                </span>
            </div>

            <h3 class="card-title">${escapeHTML(tournament.name)}</h3>
            <div class="card-sport">${escapeHTML(tournament.sport)}</div>

            <div class="card-meta">
                <span class="format-badge">
                    ${formatLabel(tournament.format)}
                </span>
                <span class="card-team-count">
                    ${tournament.teams.length}/${tournament.teamCount} teams registered
                </span>
            </div>

            <div class="card-bottom">
                <span class="card-date">${formatDate(tournament.date)}</span>
                <div class="card-actions">
                    <button class="text-button" type="button"
                        data-view="${escapeHTML(tournament.id)}">
                        Manage tournament →
                    </button>
                </div>
            </div>
        </article>
    `).join("");

    updateStatistics();
}

// ==================================================
// CREATE TOURNAMENT
// ==================================================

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

    if (!["Football", "Basketball", "Volleyball", "Esports", "Other"].includes(sport)) {
        elements.formError.textContent = "Please choose a valid sport.";
        return;
    }

    if (!["league", "knockout"].includes(format)) {
        elements.formError.textContent = "Please choose a valid tournament format.";
        return;
    }

    if (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > 64) {
        elements.formError.textContent = "Choose between 2 and 64 teams.";
        elements.teamCount.focus();
        return;
    }

    if (date && !isValidDate(date)) {
        elements.formError.textContent = "Please enter a valid start date.";
        elements.date.focus();
        return;
    }

    const tournament = {
        id: createId(),
        name,
        sport,
        format,
        teamCount,
        date,
        status: "upcoming",
        teams: [],
        createdAt: new Date().toISOString()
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

// ==================================================
// TOURNAMENT DETAILS
// ==================================================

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

    const teamsHTML = tournament.teams.length
        ? tournament.teams.map((team, index) => `
            <div class="detail-row">
                <span>${index + 1}. ${escapeHTML(team.name)}</span>
                <div class="card-actions">
                    <button class="text-button" type="button"
                        data-edit-team="${escapeHTML(team.id)}"
                        ${locked ? "disabled" : ""}>
                        Edit
                    </button>
                    <button class="text-button" type="button"
                        data-remove-team="${escapeHTML(team.id)}"
                        ${locked ? "disabled" : ""}>
                        Remove
                    </button>
                </div>
            </div>
        `).join("")
        : `
            <div class="empty-state">
                <div class="empty-icon">👥</div>
                <h3>No teams registered yet</h3>
                <p>Add your first team below to get started.</p>
            </div>
        `;

    const atCapacity = tournament.teams.length >= tournament.teamCount;

    elements.detailsContent.innerHTML = `
        <div class="detail-row">
            <span>Sport</span>
            <strong>${escapeHTML(tournament.sport)}</strong>
        </div>

        <div class="detail-row">
            <span>Format</span>
            <strong>${formatLabel(tournament.format)}</strong>
        </div>

        <div class="detail-row">
            <span>Registered teams</span>
            <strong>${tournament.teams.length} / ${tournament.teamCount}</strong>
        </div>

        <div class="detail-row">
            <span>Start date</span>
            <strong>${formatDate(tournament.date)}</strong>
        </div>

        <div class="detail-row">
            <label for="detailsStatus">Tournament status</label>
            <select class="form-input" id="detailsStatus">
                <option value="upcoming" ${tournament.status === "upcoming" ? "selected" : ""}>Upcoming</option>
                <option value="active" ${tournament.status === "active" ? "selected" : ""}>In progress</option>
                <option value="completed" ${tournament.status === "completed" ? "selected" : ""}>Completed</option>
            </select>
        </div>

        <button class="button button-primary" id="saveStatus" type="button">
            Save status
        </button>

        <section class="team-management" style="margin-top: 24px;">
            <div class="modal-header">
                <div>
                    <p class="eyebrow">TEAM ROSTER</p>
                    <h3>Manage teams</h3>
                    <p class="section-description">
                        Register up to ${tournament.teamCount} teams.
                    </p>
                </div>
            </div>

            ${locked ? `
                <p class="field-hint">
                    Teams are locked while the competition schedule exists.
                    Reset the schedule before changing teams.
                </p>
            ` : `
                <form id="addTeamForm">
                    <label class="field-label" for="newTeamName">Team name</label>
                    <input class="form-input" id="newTeamName"
                        name="teamName" type="text" maxlength="50"
                        placeholder="e.g. 8-3 FC"
                        ${atCapacity ? "disabled" : ""}
                        required>

                    <button class="button button-primary" type="submit"
                        style="margin-top: 10px;"
                        ${atCapacity ? "disabled" : ""}>
                        + Add team
                    </button>

                    <p class="field-hint" id="teamFormMessage" role="status">
                        ${atCapacity
                            ? "Tournament capacity reached."
                            : `${tournament.teamCount - tournament.teams.length} team places remaining.`}
                    </p>
                </form>
            `}

            <div class="team-list" style="display: grid; gap: 9px; margin-top: 18px;">
                ${teamsHTML}
            </div>
        </section>

        ${renderCompetitionHTML(tournament)}
    `;
}

// ==================================================
// TEAM MANAGEMENT
// ==================================================

function addTeam(event) {
    event.preventDefault();

    const tournament = getTournament(selectedTournamentId);
    const input = document.getElementById("newTeamName");
    const message = document.getElementById("teamFormMessage");

    if (!tournament || !input || !message) return;

    if (competitionExists(tournament)) {
        showToast("Reset the competition before changing teams.");
        return;
    }

    const name = input.value.trim();

    if (!name) {
        message.textContent = "Enter a team name.";
        input.focus();
        return;
    }

    if (name.length > 50) {
        message.textContent = "Team names must be 50 characters or fewer.";
        return;
    }

    if (tournament.teams.length >= tournament.teamCount) {
        message.textContent = "Tournament capacity reached.";
        return;
    }

    const duplicate = tournament.teams.some(
        team => team.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
        message.textContent = "A team with this name is already registered.";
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
    showToast(`${name} added to the tournament.`);
}

function editTeam(teamId) {
    const tournament = getTournament(selectedTournamentId);

    if (!tournament) return;

    if (competitionExists(tournament)) {
        showToast("Reset the competition before changing teams.");
        return;
    }

    const team = tournament.teams.find(item => item.id === teamId);
    if (!team) return;

    const newName = window.prompt("Enter the new team name:", team.name);

    if (newName === null) return;

    const trimmedName = newName.trim();

    if (!trimmedName) {
        showToast("Team name cannot be empty.");
        return;
    }

    if (trimmedName.length > 50) {
        showToast("Team names must be 50 characters or fewer.");
        return;
    }

    const duplicate = tournament.teams.some(item =>
        item.id !== teamId &&
        item.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (duplicate) {
        showToast("A team with this name already exists.");
        return;
    }

    const previousName = team.name;
    team.name = trimmedName;

    if (!saveTournaments()) {
        team.name = previousName;
        return;
    }

    renderTournamentDetails();
    renderTournaments();
    showToast("Team name updated.");
}

function removeTeam(teamId) {
    const tournament = getTournament(selectedTournamentId);

    if (!tournament) return;

    if (competitionExists(tournament)) {
        showToast("Reset the competition before changing teams.");
        return;
    }

    const index = tournament.teams.findIndex(item => item.id === teamId);

    if (index === -1) return;

    const team = tournament.teams[index];

    if (!window.confirm(`Remove "${team.name}" from this tournament?`)) {
        return;
    }

    tournament.teams.splice(index, 1);

    if (!saveTournaments()) {
        tournament.teams.splice(index, 0, team);
        return;
    }

    renderTournamentDetails();
    renderTournaments();
    showToast(`${team.name} removed.`);
}

// ==================================================
// COMPETITION MENU
// ==================================================



function renderCompetitionHTML(tournament) {
    const tournamentId = encodeURIComponent(tournament.id);

    if (tournament.format === "knockout" && tournament.knockout) {
        return `
            <section class="competition-overview">
                <p class="eyebrow">KNOCKOUT COMPETITION</p>
                <h3>Your tournament bracket</h3>
                <p class="section-description">
                    Open the dedicated bracket page to manage matches
                    and follow teams through each round.
                </p>

                <a class="button button-primary"
                   href="bracket.html?tournament=${tournamentId}">
                    View Knockout Bracket →
                </a>

                <button class="button button-secondary"
                    type="button" data-reset-competition>
                    Reset bracket
                </button>
            </section>
        `;
    }

    if (tournament.format === "league" && tournament.league) {
        const completed = tournament.league.matches.filter(match =>
            Number.isInteger(match.scoreA) &&
            Number.isInteger(match.scoreB)
        ).length;

        return `
            <section class="competition-overview">
                <p class="eyebrow">LEAGUE COMPETITION</p>
                <h3>Your league is ready</h3>
                <p class="section-description">
                    Manage fixtures, enter match results, and view
                    automatically updated league standings.
                </p>

                <div class="competition-summary">
                    <div>
                        <strong>${tournament.league.matches.length}</strong>
                        <span>Total matches</span>
                    </div>
                    <div>
                        <strong>${completed}</strong>
                        <span>Results recorded</span>
                    </div>
                </div>

                <a class="button button-primary"
                   href="league.html?tournament=${tournamentId}">
                    Open League System →
                </a>

                <button class="button button-secondary"
                    type="button" data-reset-competition>
                    Reset league
                </button>
            </section>
        `;
    }

    const enoughTeams = tournament.teams.length >= 2;

    return `
        <section class="competition-overview">
            <p class="eyebrow">COMPETITION ENGINE</p>
            <h3>${formatLabel(tournament.format)} setup</h3>
            <p class="section-description">
                ${tournament.format === "knockout"
                    ? "Generate a bracket where winners advance to the next round."
                    : "Generate round-robin fixtures where every team plays every other team once."}
            </p>

            <p class="field-hint">
                ${enoughTeams
                    ? `${tournament.teams.length} teams are registered and ready.`
                    : "Register at least 2 teams before generating the competition."}
            </p>

            <button class="button button-primary"
                type="button" data-generate-competition
                ${enoughTeams ? "" : "disabled"}>
                Generate ${tournament.format === "knockout"
                    ? "bracket"
                    : "league fixtures"}
            </button>
        </section>
    `;
}



// ==================================================
// KNOCKOUT ENGINE
// ==================================================

function nextPowerOfTwo(number) {
    let result = 1;

    while (result < number) {
        result *= 2;
    }

    return result;
}

function getRoundName(matchCount, roundIndex) {
    const names = {
        1: "Final",
        2: "Semi-finals",
        4: "Quarter-finals",
        8: "Round of 16",
        16: "Round of 32",
        32: "Round of 64"
    };

    return names[matchCount] || `Round ${roundIndex + 1}`;
}

function createEmptyMatch(teamAId = null, teamBId = null) {
    return {
        id: createId(),
        teamAId,
        teamBId,
        scoreA: null,
        scoreB: null,
        winnerId: null,
        status: "pending"
    };
}

function generateKnockout(tournament) {
    const teamIds = tournament.teams.map(team => team.id);
    const bracketSize = nextPowerOfTwo(teamIds.length);

    while (teamIds.length < bracketSize) {
        teamIds.push(null);
    }

    const rounds = [];
    let matchCount = bracketSize / 2;
    let roundIndex = 0;

    while (matchCount >= 1) {
        const matches = [];

        if (roundIndex === 0) {
            for (let i = 0; i < teamIds.length; i += 2) {
                matches.push(createEmptyMatch(teamIds[i], teamIds[i + 1]));
            }
        } else {
            for (let i = 0; i < matchCount; i++) {
                matches.push(createEmptyMatch());
            }
        }

        rounds.push({
            name: getRoundName(matchCount, roundIndex),
            matches
        });

        if (matchCount === 1) break;

        matchCount /= 2;
        roundIndex++;
    }

    tournament.knockout = {
        rounds,
        generatedAt: new Date().toISOString()
    };

    syncKnockout(tournament);
}

function syncKnockout(tournament) {
    if (!tournament.knockout || !Array.isArray(tournament.knockout.rounds)) {
        return;
    }

    const rounds = tournament.knockout.rounds;

    rounds.forEach((round, roundIndex) => {
        round.matches.forEach((match, matchIndex) => {
            // Skip matches that don't have both teams yet
            if (!match.teamAId || !match.teamBId) {
                match.winnerId = null;
                match.status = "waiting";
                return;
            }

            // The final match doesn't feed into another round
            const validScores =
                Number.isInteger(match.scoreA) &&
                Number.isInteger(match.scoreB) &&
                match.scoreA >= 0 &&
                match.scoreB >= 0;

            // No valid result has been recorded
            if (!validScores) {
                match.winnerId = null;
                match.status = "pending";
                return;
            }

            // Knockout matches cannot end in a tie
            if (match.scoreA === match.scoreB) {
                match.winnerId = null;
                match.status = "pending";
                return;
            }

            // Determine the winner
            match.winnerId =
                match.scoreA > match.scoreB
                    ? match.teamAId
                    : match.teamBId;

            match.status = "completed";

            // Advance the winner to the next round
            if (roundIndex < rounds.length - 1) {
                const nextRound = rounds[roundIndex + 1];
                const nextMatchIndex = Math.floor(matchIndex / 2);
                const nextMatch = nextRound.matches[nextMatchIndex];

                if (nextMatch) {
                    const previousTeamA = nextMatch.teamAId;
                    const previousTeamB = nextMatch.teamBId;

                    if (matchIndex % 2 === 0) {
                        nextMatch.teamAId = match.winnerId;
                    } else {
                        nextMatch.teamBId = match.winnerId;
                    }

                    // Clear the next match's result if its participants changed
                    if (
                        previousTeamA !== nextMatch.teamAId ||
                        previousTeamB !== nextMatch.teamBId
                    ) {
                        nextMatch.scoreA = null;
                        nextMatch.scoreB = null;
                        nextMatch.winnerId = null;
                        nextMatch.status = "pending";
                    }
                }
            } else {
                // The last round determines the champion
                tournament.knockout.championId = match.winnerId;
            }
        });
    });
}

function renderKnockout(tournament) {
    const rounds = tournament.knockout.rounds;
    const finalMatch = rounds[rounds.length - 1].matches[0];

    const champion = finalMatch && finalMatch.winnerId
        ? getTeamName(tournament, finalMatch.winnerId)
        : null;

    const roundsHTML = rounds.map((round, roundIndex) => `
        <section style="margin-top: 22px;">
            <h4>${escapeHTML(round.name)}</h4>

            <div style="display: grid; gap: 12px;">
                ${round.matches.map((match, matchIndex) => `
                    <article style="padding: 14px; border: 1px solid #304566; border-radius: 12px;">
                        <p class="field-hint">
                            Match ${matchIndex + 1}
                        </p>

                        <div style="display: flex; justify-content: space-between; gap: 12px; margin: 8px 0;">
                            <strong>${escapeHTML(getTeamName(tournament, match.teamAId))}</strong>
                            <strong>${match.scoreA ?? "–"}</strong>
                        </div>

                        <div style="display: flex; justify-content: space-between; gap: 12px; margin: 8px 0;">
                            <strong>${escapeHTML(getTeamName(tournament, match.teamBId))}</strong>
                            <strong>${match.scoreB ?? "–"}</strong>
                        </div>

                        ${match.status === "bye" ? `
                            <p class="field-hint">BYE — advances automatically</p>
                        ` : match.status === "waiting" ? `
                            <p class="field-hint">Waiting for the previous round.</p>
                        ` : match.teamAId && match.teamBId ? `
                            <form data-save-match="${escapeHTML(match.id)}"
                                data-engine="knockout"
                                style="display: flex; align-items: end; gap: 8px; flex-wrap: wrap; margin-top: 12px;">

                                <div style="flex: 1; min-width: 70px;">
                                    <label class="field-label">Score A</label>
                                    <input class="form-input" name="scoreA"
                                        type="number" min="0" step="1"
                                        value="${match.scoreA ?? ""}" required>
                                </div>

                                <div style="flex: 1; min-width: 70px;">
                                    <label class="field-label">Score B</label>
                                    <input class="form-input" name="scoreB"
                                        type="number" min="0" step="1"
                                        value="${match.scoreB ?? ""}" required>
                                </div>

                                <button class="button button-primary" type="submit">
                                    Save score
                                </button>
                            </form>

                            ${match.status === "complete" ? `
                                <p class="field-hint">
                                    Winner: ${escapeHTML(getTeamName(tournament, match.winnerId))}
                                </p>
                            ` : `
                                <p class="field-hint">
                                    A knockout match cannot end in a draw.
                                </p>
                            `}
                        ` : `
                            <p class="field-hint">Waiting for qualified teams.</p>
                        `}
                    </article>
                `).join("")}
            </div>
        </section>
    `).join("");

    return `
        <section style="margin-top: 30px;">
            <p class="eyebrow">KNOCKOUT BRACKET</p>
            <h3>Competition bracket</h3>

            ${champion ? `
                <div style="margin-top: 14px; padding: 18px; border: 1px solid #d8b45a; border-radius: 12px;">
                    <p class="eyebrow">CHAMPION</p>
                    <h3>🏆 ${escapeHTML(champion)}</h3>
                </div>
            ` : `
                <p class="section-description">
                    Record each match result to advance its winner.
                </p>
            `}

            ${roundsHTML}

            <button class="button" type="button"
                data-reset-competition style="margin-top: 22px;">
                Reset bracket
            </button>
        </section>
    `;
}

// ==================================================
// LEAGUE ENGINE
// ==================================================

function generateLeague(tournament) {
    const rotatingTeams = tournament.teams.map(team => team.id);

    if (rotatingTeams.length % 2 !== 0) {
        rotatingTeams.push(null);
    }

    const numberOfTeams = rotatingTeams.length;
    const numberOfRounds = numberOfTeams - 1;
    const matches = [];
    const byes = [];

    for (let round = 1; round <= numberOfRounds; round++) {
        for (let i = 0; i < numberOfTeams / 2; i++) {
            let teamAId = rotatingTeams[i];
            let teamBId = rotatingTeams[numberOfTeams - 1 - i];

            if (!teamAId || !teamBId) {
                const byeTeamId = teamAId || teamBId;

                if (byeTeamId) {
                    byes.push({
                        round,
                        teamId: byeTeamId
                    });
                }

                continue;
            }

            // Alternate home and away orientation.
            if (round % 2 === 0) {
                [teamAId, teamBId] = [teamBId, teamAId];
            }

            matches.push({
                id: createId(),
                round,
                teamAId,
                teamBId,
                scoreA: null,
                scoreB: null
            });
        }

        // Keep the first team fixed and rotate the others.
        const lastTeam = rotatingTeams.pop();
        rotatingTeams.splice(1, 0, lastTeam);
    }

    tournament.league = {
        matches,
        byes,
        generatedAt: new Date().toISOString()
    };
}

function getLeagueStandings(tournament) {
    const table = tournament.teams.map(team => ({
        teamId: team.id,
        name: team.name,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0
    }));

    const byId = new Map(table.map(team => [team.teamId, team]));

    tournament.league.matches.forEach(match => {
        if (
            !Number.isInteger(match.scoreA) ||
            !Number.isInteger(match.scoreB)
        ) {
            return;
        }

        const teamA = byId.get(match.teamAId);
        const teamB = byId.get(match.teamBId);

        if (!teamA || !teamB) return;

        teamA.played++;
        teamB.played++;

        teamA.goalsFor += match.scoreA;
        teamA.goalsAgainst += match.scoreB;

        teamB.goalsFor += match.scoreB;
        teamB.goalsAgainst += match.scoreA;

        if (match.scoreA > match.scoreB) {
            teamA.wins++;
            teamA.points += 3;
            teamB.losses++;
        } else if (match.scoreB > match.scoreA) {
            teamB.wins++;
            teamB.points += 3;
            teamA.losses++;
        } else {
            teamA.draws++;
            teamB.draws++;
            teamA.points++;
            teamB.points++;
        }
    });

    table.forEach(team => {
        team.goalDifference = team.goalsFor - team.goalsAgainst;
    });

    table.sort((a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name)
    );

    return table;
}

function renderLeague(tournament) {
    const league = tournament.league;
    const standings = getLeagueStandings(tournament);

    const completedMatches = league.matches.filter(match =>
        Number.isInteger(match.scoreA) &&
        Number.isInteger(match.scoreB)
    ).length;

    const allComplete = completedMatches === league.matches.length;

    const standingsHTML = standings.map((team, index) => `
        <tr>
            <td style="padding: 8px;">${index + 1}</td>
            <td style="padding: 8px;">${escapeHTML(team.name)}</td>
            <td style="padding: 8px;">${team.played}</td>
            <td style="padding: 8px;">${team.wins}</td>
            <td style="padding: 8px;">${team.draws}</td>
            <td style="padding: 8px;">${team.losses}</td>
            <td style="padding: 8px;">${team.goalDifference}</td>
            <td style="padding: 8px;"><strong>${team.points}</strong></td>
        </tr>
    `).join("");

    const roundNumbers = [...new Set(
        league.matches.map(match => match.round)
    )].sort((a, b) => a - b);

    const roundsHTML = roundNumbers.map(roundNumber => {
        const roundMatches = league.matches.filter(
            match => match.round === roundNumber
        );

        const bye = league.byes.find(item => item.round === roundNumber);

        return `
            <details style="margin-top: 12px; padding: 12px; border: 1px solid #304566; border-radius: 10px;"
                ${roundNumber === 1 ? "open" : ""}>
                <summary style="cursor: pointer; font-weight: 700;">
                    Round ${roundNumber}
                </summary>

                ${bye ? `
                    <p class="field-hint">
                        Bye: ${escapeHTML(getTeamName(tournament, bye.teamId))}
                    </p>
                ` : ""}

                <div style="display: grid; gap: 12px; margin-top: 12px;">
                    ${roundMatches.map((match, index) => `
                        <article style="padding: 12px; border: 1px solid #304566; border-radius: 10px;">
                            <p class="field-hint">Match ${index + 1}</p>

                            <div style="display: flex; justify-content: space-between; gap: 12px; margin: 8px 0;">
                                <strong>${escapeHTML(getTeamName(tournament, match.teamAId))}</strong>
                                <strong>${match.scoreA ?? "–"}</strong>
                            </div>

                            <div style="display: flex; justify-content: space-between; gap: 12px; margin: 8px 0;">
                                <strong>${escapeHTML(getTeamName(tournament, match.teamBId))}</strong>
                                <strong>${match.scoreB ?? "–"}</strong>
                            </div>

                            <form data-save-match="${escapeHTML(match.id)}"
                                data-engine="league"
                                style="display: flex; align-items: end; gap: 8px; flex-wrap: wrap; margin-top: 12px;">

                                <div style="flex: 1; min-width: 70px;">
                                    <label class="field-label">Score A</label>
                                    <input class="form-input" name="scoreA"
                                        type="number" min="0" step="1"
                                        value="${match.scoreA ?? ""}" required>
                                </div>

                                <div style="flex: 1; min-width: 70px;">
                                    <label class="field-label">Score B</label>
                                    <input class="form-input" name="scoreB"
                                        type="number" min="0" step="1"
                                        value="${match.scoreB ?? ""}" required>
                                </div>

                                <button class="button button-primary" type="submit">
                                    Save result
                                </button>
                            </form>
                        </article>
                    `).join("")}
                </div>
            </details>
        `;
    }).join("");

    return `
        <section style="margin-top: 30px;">
            <p class="eyebrow">LEAGUE ENGINE</p>
            <h3>League standings</h3>

            <p class="section-description">
                ${completedMatches} of ${league.matches.length} matches completed.
                A win earns 3 points; a draw earns 1 point per team.
            </p>

            ${allComplete ? `
                <p class="field-hint">
                    All fixtures have results. The table shows the final standings.
                </p>
            ` : ""}

            <div style="overflow-x: auto; margin-top: 14px;">
                <table style="width: 100%; border-collapse: collapse; text-align: left;">
                    <thead>
                        <tr>
                            <th style="padding: 8px;">#</th>
                            <th style="padding: 8px;">Team</th>
                            <th style="padding: 8px;">P</th>
                            <th style="padding: 8px;">W</th>
                            <th style="padding: 8px;">D</th>
                            <th style="padding: 8px;">L</th>
                            <th style="padding: 8px;">GD</th>
                            <th style="padding: 8px;">Pts</th>
                        </tr>
                    </thead>
                    <tbody>${standingsHTML}</tbody>
                </table>
            </div>

            <h3 style="margin-top: 26px;">Fixtures and results</h3>
            ${roundsHTML}

            <button class="button" type="button"
                data-reset-competition style="margin-top: 22px;">
                Reset league
            </button>
        </section>
    `;
}

// ==================================================
// GENERATE OR RESET A COMPETITION
// ==================================================

function generateCompetition() {
    const tournament = getTournament(selectedTournamentId);

    if (!tournament) return;

    if (competitionExists(tournament)) {
        showToast("A competition schedule already exists.");
        return;
    }

    if (tournament.teams.length < 2) {
        showToast("Register at least 2 teams first.");
        return;
    }

    const previousTournament = JSON.stringify(tournament);

    if (tournament.format === "knockout") {
        generateKnockout(tournament);
    } else {
        generateLeague(tournament);
    }

    tournament.status = "active";

    if (!saveTournaments()) {
        Object.assign(tournament, JSON.parse(previousTournament));
        return;
    }

    renderTournamentDetails();
    renderTournaments();

    showToast(
        tournament.format === "knockout"
            ? "Knockout bracket generated!"
            : "League fixtures generated!"
    );
}

function resetCompetition() {
    const tournament = getTournament(selectedTournamentId);

    if (!tournament || !competitionExists(tournament)) return;

    const confirmed = window.confirm(
        "Reset this competition? All fixtures and recorded scores will be deleted. Registered teams will be kept."
    );

    if (!confirmed) return;

    const previousTournament = JSON.stringify(tournament);

    delete tournament.knockout;
    delete tournament.league;
    tournament.status = "upcoming";

    if (!saveTournaments()) {
        Object.assign(tournament, JSON.parse(previousTournament));
        return;
    }

    renderTournamentDetails();
    renderTournaments();
    showToast("Competition reset. You can now change the teams.");
}

// ==================================================
// SAVE MATCH SCORES
// ==================================================

function saveMatchResult(event, form) {
    event.preventDefault();

    const tournament = getTournament(selectedTournamentId);

    if (!tournament) return;

    const engine = form.dataset.engine;

    if (
        (engine !== "knockout" && engine !== "league") ||
        !tournament[engine]
    ) {
        showToast("Competition not found.");
        return;
    }

    const matchId = form.dataset.saveMatch;
    const matchList = engine === "knockout"
        ? tournament.knockout.rounds.flatMap(round => round.matches)
        : tournament.league.matches;

    const match = matchList.find(item => item.id === matchId);

    if (!match) {
        showToast("Match not found.");
        return;
    }

    if (!match.teamAId || !match.teamBId) {
        showToast("Both teams must be decided before entering a score.");
        return;
    }

    const rawA = form.elements.scoreA.value.trim();
    const rawB = form.elements.scoreB.value.trim();

    if (rawA === "" || rawB === "") {
        showToast("Enter both scores.");
        return;
    }

    const scoreA = Number(rawA);
    const scoreB = Number(rawB);

    if (
        !Number.isSafeInteger(scoreA) ||
        !Number.isSafeInteger(scoreB) ||
        scoreA < 0 ||
        scoreB < 0
    ) {
        showToast("Scores must be non-negative whole numbers.");
        return;
    }

    if (engine === "knockout" && scoreA === scoreB) {
        showToast("Knockout matches cannot end in a draw. Enter the deciding score.");
        return;
    }

    const previousEngineData = JSON.stringify(tournament[engine]);
    const previousStatus = tournament.status;

    match.scoreA = scoreA;
    match.scoreB = scoreB;

    if (engine === "knockout") {
        syncKnockout(tournament);

        const rounds = tournament.knockout.rounds;
        const finalMatch = rounds[rounds.length - 1].matches[0];

        tournament.status =
            finalMatch && finalMatch.winnerId
                ? "completed"
                : "active";
    } else {
        const allComplete = tournament.league.matches.every(item =>
            Number.isInteger(item.scoreA) &&
            Number.isInteger(item.scoreB)
        );

        tournament.status = allComplete ? "completed" : "active";
    }

    if (!saveTournaments()) {
        tournament[engine] = JSON.parse(previousEngineData);
        tournament.status = previousStatus;
        return;
    }

    renderTournamentDetails();
    renderTournaments();

    showToast(
        engine === "knockout"
            ? "Score saved and bracket updated!"
            : "Result saved and standings updated!"
    );
}

// ==================================================
// UPDATE TOURNAMENT STATUS
// ==================================================

function updateTournamentStatus() {
    const tournament = getTournament(selectedTournamentId);
    const statusSelect = document.getElementById("detailsStatus");

    if (!tournament || !statusSelect) return;

    const newStatus = statusSelect.value;

    if (!["upcoming", "active", "completed"].includes(newStatus)) {
        showToast("Please choose a valid status.");
        return;
    }

    const previousStatus = tournament.status;
    tournament.status = newStatus;

    if (!saveTournaments()) {
        tournament.status = previousStatus;
        return;
    }

    renderTournaments();
    renderTournamentDetails();
    showToast("Tournament status updated.");
}

// ==================================================
// DELETE TOURNAMENT
// ==================================================

function deleteSelectedTournament() {
    const tournament = getTournament(selectedTournamentId);

    if (!tournament) return;

    const confirmed = window.confirm(
        `Delete "${tournament.name}" and all its teams, fixtures, and results? This cannot be undone.`
    );

    if (!confirmed) return;

    const previousTournaments = tournaments;

    tournaments = tournaments.filter(
        item => item.id !== selectedTournamentId
    );

    if (!saveTournaments()) {
        tournaments = previousTournaments;
        return;
    }

    selectedTournamentId = null;
    elements.detailsDialog.close();

    renderTournaments();
    showToast("Tournament deleted.");
}

// ==================================================
// EVENT LISTENERS
// ==================================================

// Open the create dialog.
document.querySelectorAll("[data-open-create], [data-create-link]")
    .forEach(element => {
        element.addEventListener("click", event => {
            event.preventDefault();
            openCreateDialog();
        });
    });

document.getElementById("closeDialog")
    .addEventListener("click", closeCreateDialog);

document.getElementById("cancelDialog")
    .addEventListener("click", closeCreateDialog);

elements.createDialog.addEventListener("click", event => {
    if (event.target === elements.createDialog) {
        closeCreateDialog();
    }
});

elements.createForm.addEventListener("submit", createTournament);

// Search and filters.
elements.search.addEventListener("input", renderTournaments);
elements.formatFilter.addEventListener("change", renderTournaments);
elements.statusFilter.addEventListener("change", renderTournaments);

// Tournament cards.
elements.grid.addEventListener("click", event => {
    const button = event.target.closest("[data-view], [data-open-create]");

    if (!button) return;

    if (button.hasAttribute("data-view")) {
        openTournamentDetails(button.dataset.view);
    } else {
        openCreateDialog();
    }
});

// Close details.
document.getElementById("closeDetails")
    .addEventListener("click", () => elements.detailsDialog.close());

document.getElementById("closeDetailsBottom")
    .addEventListener("click", () => elements.detailsDialog.close());

elements.detailsDialog.addEventListener("click", event => {
    if (event.target === elements.detailsDialog) {
        elements.detailsDialog.close();
    }
});

// Delete tournament.
document.getElementById("deleteTournament")
    .addEventListener("click", deleteSelectedTournament);

// Dynamic forms inside the details dialog.
elements.detailsContent.addEventListener("submit", event => {
    if (event.target.id === "addTeamForm") {
        addTeam(event);
        return;
    }

    if (event.target.matches("form[data-save-match]")) {
        saveMatchResult(event, event.target);
    }
});

// Dynamic buttons inside the details dialog.
elements.detailsContent.addEventListener("click", event => {
    if (event.target.closest("#saveStatus")) {
        updateTournamentStatus();
        return;
    }

    if (event.target.closest("[data-generate-competition]")) {
        generateCompetition();
        return;
    }

    if (event.target.closest("[data-reset-competition]")) {
        resetCompetition();
        return;
    }

    const editButton = event.target.closest("[data-edit-team]");

    if (editButton) {
        editTeam(editButton.dataset.editTeam);
        return;
    }

    const removeButton = event.target.closest("[data-remove-team]");

    if (removeButton) {
        removeTeam(removeButton.dataset.removeTeam);
    }

    const bracketLink = event.target.closest(
    'a[href^="bracket.html?tournament="]'
);

if (bracketLink) {
    return; // Let the browser navigate to the bracket page.
}
});

// Navigation active state.
document.querySelectorAll(".navigation .nav-link").forEach(link => {
    link.addEventListener("click", () => {
        if (link.hasAttribute("data-create-link")) return;

        document.querySelectorAll(".navigation .nav-link")
            .forEach(item => item.classList.remove("active"));

        link.classList.add("active");
    });
});

// Footer year.
document.getElementById("footerYear").textContent =
    new Date().getFullYear();

// Initial dashboard render.
renderTournaments();

// Reopen the tournament when returning from its competition page.
const requestedTournamentId =
    new URLSearchParams(window.location.search).get("tournament");

if (requestedTournamentId && getTournament(requestedTournamentId)) {
    openTournamentDetails(requestedTournamentId);
}
