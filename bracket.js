"use strict";

const STORAGE_KEY = "arenaTournaments";

const params = new URLSearchParams(window.location.search);
const tournamentId = params.get("tournament");

const nameElement = document.getElementById("tournamentName");
const infoElement = document.getElementById("tournamentInfo");
const bracketElement = document.getElementById("bracket");
const messageElement = document.getElementById("pageMessage");
const progressElement = document.getElementById("progressLabel");
const championBanner = document.getElementById("championBanner");
const championName = document.getElementById("championName");

let tournaments = loadTournaments();
let tournament = tournaments.find(item => item.id === tournamentId);

document.getElementById("footerYear").textContent =
    new Date().getFullYear();

function loadTournaments() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const parsed = saved ? JSON.parse(saved) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error("Could not load tournament data:", error);
        return [];
    }
}

function saveTournaments() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tournaments));
        return true;
    } catch (error) {
        console.error("Could not save tournament data:", error);
        showMessage("Could not save changes. Check your browser storage.");
        return false;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function showMessage(message, isError = true) {
    messageElement.textContent = message;
    messageElement.style.color = isError ? "#ffbdc4" : "#48d597";
}

function getTeam(teamId) {
    return tournament.teams.find(team => team.id === teamId);
}

function teamName(teamId) {
    if (!teamId) return "TBD";

    const team = getTeam(teamId);
    return team ? team.name : "Unknown team";
}

function isValidScore(score) {
    return Number.isSafeInteger(score) && score >= 0;
}

function syncKnockout() {
    const rounds = tournament.knockout.rounds;

    tournament.knockout.championId = null;

    rounds.forEach((round, roundIndex) => {
        round.matches.forEach((match, matchIndex) => {
            const hasA = Boolean(match.teamAId);
            const hasB = Boolean(match.teamBId);

            // A first-round match with only one team is a bye.
            if (roundIndex === 0 && hasA !== hasB) {
                const advancingTeamId = hasA
                    ? match.teamAId
                    : match.teamBId;

                match.winnerId = advancingTeamId;
                match.scoreA = null;
                match.scoreB = null;
                match.status = "bye";

                advanceWinner(roundIndex, matchIndex, advancingTeamId);
                return;
            }

            // Both teams must be known before a match can be played.
            if (!hasA || !hasB) {
                match.winnerId = null;
                match.status = "waiting";
                match.scoreA = null;
                match.scoreB = null;
                return;
            }

            const validScores =
                isValidScore(match.scoreA) &&
                isValidScore(match.scoreB);

            if (!validScores || match.scoreA === match.scoreB) {
                match.winnerId = null;
                match.status = "pending";
                return;
            }

            const winnerId = match.scoreA > match.scoreB
                ? match.teamAId
                : match.teamBId;

            match.winnerId = winnerId;
            match.status = "completed";

            if (roundIndex === rounds.length - 1) {
                tournament.knockout.championId = winnerId;
            } else {
                advanceWinner(roundIndex, matchIndex, winnerId);
            }
        });
    });
}

function advanceWinner(roundIndex, matchIndex, winnerId) {
    const rounds = tournament.knockout.rounds;

    if (roundIndex >= rounds.length - 1) {
        tournament.knockout.championId = winnerId;
        return;
    }

    const nextRound = rounds[roundIndex + 1];
    const nextMatchIndex = Math.floor(matchIndex / 2);
    const nextMatch = nextRound.matches[nextMatchIndex];

    if (!nextMatch) return;

    const previousA = nextMatch.teamAId;
    const previousB = nextMatch.teamBId;

    if (matchIndex % 2 === 0) {
        nextMatch.teamAId = winnerId;
    } else {
        nextMatch.teamBId = winnerId;
    }

    // A changed participant invalidates the next match's result.
    if (
        previousA !== nextMatch.teamAId ||
        previousB !== nextMatch.teamBId
    ) {
        nextMatch.scoreA = null;
        nextMatch.scoreB = null;
        nextMatch.winnerId = null;
        nextMatch.status = "pending";
    }
}

function renderMatch(match, roundIndex, matchIndex) {
    const isCompleted = match.status === "completed";
    const isBye = match.status === "bye";
    const isWaiting = match.status === "waiting";

    const winnerA = isCompleted && match.winnerId === match.teamAId;
    const winnerB = isCompleted && match.winnerId === match.teamBId;

    const canEnterScore =
        Boolean(match.teamAId && match.teamBId) &&
        !isBye &&
        !isWaiting;

    let statusText = "Pending";

    if (isCompleted) statusText = "Completed";
    if (isBye) statusText = "Bye";
    if (isWaiting) statusText = "Waiting";

    return `
        <article class="match-card ${isCompleted ? "completed" : ""}">
            <div class="match-topline">
                <span>Match ${matchIndex + 1}</span>
                <span class="match-status">${statusText}</span>
            </div>

            <div class="team-row ${winnerA ? "winner" : ""}">
                <span class="team-name">${escapeHTML(teamName(match.teamAId))}</span>
                <span class="team-score">
                    ${match.scoreA ?? (isBye && match.teamAId ? "BYE" : "–")}
                </span>
            </div>

            <div class="team-row ${winnerB ? "winner" : ""}">
                <span class="team-name">${escapeHTML(teamName(match.teamBId))}</span>
                <span class="team-score">
                    ${match.scoreB ?? (isBye && match.teamBId ? "BYE" : "–")}
                </span>
            </div>

            ${isBye ? `
                <p class="match-note">Advances automatically</p>
            ` : isWaiting ? `
                <p class="match-note">Waiting for the previous round</p>
            ` : canEnterScore ? `
                <form class="score-form"
                    data-match-id="${escapeHTML(match.id)}">

                    <div class="score-field">
                        <label>Score A</label>
                        <input name="scoreA" type="number" min="0"
                            step="1" value="${match.scoreA ?? ""}"
                            required>
                    </div>

                    <div class="score-field">
                        <label>Score B</label>
                        <input name="scoreB" type="number" min="0"
                            step="1" value="${match.scoreB ?? ""}"
                            required>
                    </div>

                    <button class="save-score" type="submit">
                        Save score
                    </button>
                </form>
            ` : `
                <p class="match-note">Waiting for teams</p>
            `}
        </article>
    `;
}

function renderBracket() {
    if (!tournament || !tournament.knockout) return;

    const rounds = tournament.knockout.rounds || [];

    if (rounds.length === 0) {
        showMessage("This tournament has no bracket rounds.");
        return;
    }

    const allMatches = rounds.flatMap(round => round.matches);

    const completedCount = allMatches.filter(match =>
        match.status === "completed" || match.status === "bye"
    ).length;

    nameElement.textContent = tournament.name;
    infoElement.textContent =
        `${tournament.sport} · ${tournament.teams.length} registered teams`;

    progressElement.textContent =
        `${completedCount} / ${allMatches.length} matches decided`;

    const championId = tournament.knockout.championId;
    const finalRound = rounds[rounds.length - 1];
    const finalMatch = finalRound.matches[0];

    const confirmedChampion =
        finalMatch &&
        finalMatch.status === "completed" &&
        championId;

    if (confirmedChampion) {
        championBanner.hidden = false;
        championName.textContent = teamName(championId);
    } else {
        championBanner.hidden = true;
        championName.textContent = "";
    }

    bracketElement.innerHTML = rounds.map((round, roundIndex) => `
        <section class="bracket-round">
            <h3 class="round-title">${escapeHTML(round.name)}</h3>

            <div class="round-matches">
                ${round.matches.map((match, matchIndex) =>
                    renderMatch(match, roundIndex, matchIndex)
                ).join("")}
            </div>
        </section>
    `).join("");
}

function handleScoreSubmit(event) {
    const form = event.target.closest(".score-form");
    if (!form) return;

    event.preventDefault();

    const matchId = form.dataset.matchId;
    const rawA = form.elements.scoreA.value.trim();
    const rawB = form.elements.scoreB.value.trim();

    if (rawA === "" || rawB === "") {
        showMessage("Enter both scores.");
        return;
    }

    const scoreA = Number(rawA);
    const scoreB = Number(rawB);

    if (!isValidScore(scoreA) || !isValidScore(scoreB)) {
        showMessage("Scores must be non-negative whole numbers.");
        return;
    }

    if (scoreA === scoreB) {
        showMessage(
            "Knockout matches cannot end in a draw. Enter the deciding score."
        );
        return;
    }

    const match = tournament.knockout.rounds
        .flatMap(round => round.matches)
        .find(item => item.id === matchId);

    if (!match || !match.teamAId || !match.teamBId) {
        showMessage("This match is not ready for scoring.");
        return;
    }

    const previousData = JSON.stringify(tournament);
    const previousStatus = tournament.status;

    match.scoreA = scoreA;
    match.scoreB = scoreB;

    syncKnockout();

    const final = tournament.knockout.rounds.at(-1).matches[0];

    tournament.status =
        final && final.status === "completed"
            ? "completed"
            : "active";

    if (!saveTournaments()) {
        const restored = JSON.parse(previousData);
        Object.assign(tournament, restored);
        tournament.status = previousStatus;
        return;
    }

    renderBracket();
    showMessage("Score saved. The bracket has been updated.", false);
}

if (!tournament) {
    nameElement.textContent = "Tournament not found";
    infoElement.textContent = "Return to the dashboard and open a tournament.";
    bracketElement.innerHTML = `
        <p class="muted">
            This tournament could not be found in your browser's saved data.
        </p>
    `;
} else if (tournament.format !== "knockout" || !tournament.knockout) {
    nameElement.textContent = tournament.name;
    infoElement.textContent = "A knockout bracket has not been generated.";
    bracketElement.innerHTML = `
        <p class="muted">
            Return to the tournament overview and generate the bracket first.
        </p>
    `;
} else {
    syncKnockout();

    if (saveTournaments()) {
        renderBracket();
    }
}

bracketElement.addEventListener("submit", handleScoreSubmit);
