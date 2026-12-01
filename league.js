"use strict";

const STORAGE_KEY = "arenaTournaments";
const params = new URLSearchParams(window.location.search);
const tournamentId = params.get("tournament");

const titleElement = document.getElementById("leagueTitle");
const descriptionElement = document.getElementById("leagueDescription");
const teamCountElement = document.getElementById("leagueTeamCount");
const playedElement = document.getElementById("leagueMatchesPlayed");
const remainingElement = document.getElementById("leagueMatchesRemaining");
const standingsBody = document.getElementById("standingsBody");
const fixturesContainer = document.getElementById("fixturesContainer");
const messageElement = document.getElementById("leagueMessage");
const championSection = document.getElementById("leagueChampion");
const championName = document.getElementById("championName");

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function readTournaments() {
    try {
        const data = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || "[]"
        );

        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("Could not read ARENA data:", error);
        return [];
    }
}

let tournaments = readTournaments();
const tournament = tournaments.find(item => item.id === tournamentId);

function isChess() {
    return tournament && tournament.sport === "Chess";
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tournaments));
        return true;
    } catch (error) {
        console.error("Could not save league data:", error);
        showMessage("Could not save your changes. Check browser storage.");
        return false;
    }
}

function showMessage(message) {
    messageElement.textContent = message;
}

function teamName(id) {
    const team = tournament.teams.find(item => item.id === id);
    return team ? team.name : "Unknown team";
}

function getStandings() {
    const chess = isChess();

    const table = tournament.teams.map(team => ({
        id: team.id,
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

    const byId = new Map(table.map(team => [team.id, team]));

    tournament.league.matches.forEach(match => {
        if (
            !Number.isFinite(match.scoreA) ||
            !Number.isFinite(match.scoreB)
        ) {
            return;
        }

        const a = byId.get(match.teamAId);
        const b = byId.get(match.teamBId);

        if (!a || !b) return;

        a.played++;
        b.played++;

        a.goalsFor += match.scoreA;
        a.goalsAgainst += match.scoreB;

        b.goalsFor += match.scoreB;
        b.goalsAgainst += match.scoreA;

        if (match.scoreA > match.scoreB) {
            a.wins++;
            b.losses++;
            a.points += chess ? 1 : 3;
        } else if (match.scoreB > match.scoreA) {
            b.wins++;
            a.losses++;
            b.points += chess ? 1 : 3;
        } else {
            a.draws++;
            b.draws++;

            a.points += chess ? 0.5 : 1;
            b.points += chess ? 0.5 : 1;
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

function renderStandings() {
    const standings = getStandings();
    const chess = isChess();

    standingsBody.innerHTML = standings.map((team, index) => `
        <tr>
            <td>${index + 1}</td>
            <td class="standings-team">${escapeHTML(team.name)}</td>
            <td>${team.played}</td>
            <td>${team.wins}</td>
            <td>${team.draws}</td>
            <td>${team.losses}</td>
            <td>${chess ? team.goalsFor : team.goalsFor}</td>
            <td>${chess ? team.goalsAgainst : team.goalsAgainst}</td>
            <td>${team.goalDifference > 0 ? "+" : ""}${team.goalDifference}</td>
            <td><strong>${team.points}</strong></td>
        </tr>
    `).join("");

    return standings;
}

function renderFixtures() {
    const league = tournament.league;
    const chess = isChess();

    const rounds = [...new Set(league.matches.map(match => match.round))]
        .sort((a, b) => a - b);

    fixturesContainer.innerHTML = rounds.map(round => {
        const matches = league.matches.filter(match => match.round === round);
        const bye = (league.byes || []).find(item => item.round === round);

        return `
            <details class="fixture-round" ${round === 1 ? "open" : ""}>
                <summary>
                    <span>Round ${round}</span>
                    <span class="round-match-count">
                        ${matches.length} ${matches.length === 1 ? "match" : "matches"}
                    </span>
                </summary>

                ${bye ? `
                    <p class="bye-notice">
                        Bye this round: ${escapeHTML(teamName(bye.teamId))}
                    </p>
                ` : ""}

                <div class="fixture-list">
                    ${matches.map((match, index) => {
                        const hasResult =
                            Number.isFinite(match.scoreA) &&
                            Number.isFinite(match.scoreB);

                        return `
                            <article class="fixture-card">
                                <div class="fixture-card-heading">
                                    <span>Match ${index + 1}</span>
                                    <span class="fixture-status ${hasResult ? "is-played" : ""}">
                                        ${hasResult ? "Result recorded" : "Upcoming"}
                                    </span>
                                </div>

                                <form class="fixture-form"
                                    data-match-id="${escapeHTML(match.id)}">

                                    <div class="fixture-team">
                                        <span>${escapeHTML(teamName(match.teamAId))}</span>
                                        <input
                                            name="scoreA"
                                            aria-label="${escapeHTML(teamName(match.teamAId))} ${chess ? "points" : "score"}"
                                            type="number"
                                            min="0"
                                            step="${chess ? "0.5" : "1"}"
                                            value="${hasResult ? match.scoreA : ""}"
                                            required>
                                    </div>

                                    <div class="fixture-team">
                                        <span>${escapeHTML(teamName(match.teamBId))}</span>
                                        <input
                                            name="scoreB"
                                            aria-label="${escapeHTML(teamName(match.teamBId))} ${chess ? "points" : "score"}"
                                            type="number"
                                            min="0"
                                            step="${chess ? "0.5" : "1"}"
                                            value="${hasResult ? match.scoreB : ""}"
                                            required>
                                    </div>

                                    <button class="button button-primary" type="submit">
                                        Save ${chess ? "result" : "score"}
                                    </button>
                                </form>
                            </article>
                        `;
                    }).join("")}
                </div>
            </details>
        `;
    }).join("");

    if (rounds.length === 0) {
        fixturesContainer.innerHTML = `
            <p class="empty-state">
                No fixtures were found for this league.
            </p>
        `;
    }
}

function updateLeagueStatus() {
    const chess = isChess();

    const allComplete = tournament.league.matches.every(match =>
        Number.isFinite(match.scoreA) &&
        Number.isFinite(match.scoreB) &&
        match.scoreA >= 0 &&
        match.scoreB >= 0 &&
        (!chess || Math.abs(match.scoreA + match.scoreB - 1) < 0.00001)
    );

    tournament.status = allComplete ? "completed" : "active";

    const standings = getStandings();
    const champion = standings[0];

    championSection.hidden = !allComplete || !champion;

    if (allComplete && champion) {
        championName.textContent = champion.name;
    }
}

function renderPage() {
    const chess = isChess();

    titleElement.textContent = tournament.name;

    descriptionElement.textContent =
        `${tournament.sport} · League competition`;

    document.getElementById("backToTournament").href =
        `index.html?tournament=${encodeURIComponent(tournament.id)}#tournaments`;

    document.getElementById("leagueYear").textContent =
        new Date().getFullYear();

    teamCountElement.textContent = tournament.teams.length;

    const matches = tournament.league.matches;

    const played = matches.filter(match =>
        Number.isFinite(match.scoreA) &&
        Number.isFinite(match.scoreB) &&
        (!chess || Math.abs(match.scoreA + match.scoreB - 1) < 0.00001)
    ).length;

    playedElement.textContent = played;
    remainingElement.textContent = matches.length - played;

    renderStandings();
    renderFixtures();
    updateLeagueStatus();
}

fixturesContainer.addEventListener("submit", event => {
    const form = event.target.closest(".fixture-form");
    if (!form) return;

    event.preventDefault();

    const match = tournament.league.matches.find(
        item => item.id === form.dataset.matchId
    );

    if (!match) {
        showMessage("Match not found.");
        return;
    }

    const rawA = form.elements.scoreA.value.trim();
    const rawB = form.elements.scoreB.value.trim();

    if (rawA === "" || rawB === "") {
        showMessage("Enter both results.");
        return;
    }

    const scoreA = Number(rawA);
    const scoreB = Number(rawB);
    const chess = isChess();

    if (
        !Number.isFinite(scoreA) ||
        !Number.isFinite(scoreB) ||
        scoreA < 0 ||
        scoreB < 0 ||
        (!chess && (
            !Number.isSafeInteger(scoreA) ||
            !Number.isSafeInteger(scoreB)
        )) ||
        (chess && (
            !Number.isInteger(scoreA * 2) ||
            !Number.isInteger(scoreB * 2) ||
            scoreA > 1 ||
            scoreB > 1
        ))
    ) {
        showMessage(
            chess
                ? "Chess results must be 0, 0.5, or 1."
                : "Scores must be non-negative whole numbers."
        );
        return;
    }

    if (chess && Math.abs(scoreA + scoreB - 1) > 0.00001) {
        showMessage(
            "Chess results must total 1 point: 1–0, 0–1, or 0.5–0.5."
        );
        return;
    }

    const previousA = match.scoreA;
    const previousB = match.scoreB;
    const previousStatus = tournament.status;

    match.scoreA = scoreA;
    match.scoreB = scoreB;

    const allComplete = tournament.league.matches.every(item =>
        Number.isFinite(item.scoreA) &&
        Number.isFinite(item.scoreB) &&
        item.scoreA >= 0 &&
        item.scoreB >= 0 &&
        (!chess || Math.abs(item.scoreA + item.scoreB - 1) < 0.00001)
    );

    tournament.status = allComplete ? "completed" : "active";

    if (!saveData()) {
        match.scoreA = previousA;
        match.scoreB = previousB;
        tournament.status = previousStatus;
        return;
    }

    renderPage();

    showMessage(
        chess
            ? "Chess result saved. Standings updated!"
            : "Result saved. League standings updated!"
    );
});

if (
    !tournament ||
    tournament.format !== "league" ||
    !tournament.league ||
    !Array.isArray(tournament.league.matches)
) {
    document.querySelector(".league-page").innerHTML = `
        <header class="league-topbar">
            <a class="brand" href="index.html">
                <span class="brand-icon">A</span>
                <span>ARENA<span class="brand-dot">.</span></span>
            </a>
        </header>
        <section class="league-hero">
            <h1>League not found</h1>
            <p class="section-description">
                This league may not have been generated yet, or the tournament
                may have been deleted.
            </p>
            <a class="button button-primary" href="index.html">
                Return to Dashboard
            </a>
        </section>
    `;
} else {
    renderPage();
}
